import { fmtDate, resolveSpokenDate } from "./clock";
import { ServiceRecordSchema, type Check, type ReviewItem, type ServiceRecord } from "./schema";
import { contains, words } from "./text";

const NUM = String.raw`(?:\d+(?:[.,]\d+)?|zero|half|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand)`;
const CHEM = String.raw`(?:ph|free chlorine|total chlorine|combined chlorine|chlorine|alkalinity|calcium(?: hardness)?|hardness|cyanuric(?: acid)?|cya|stabilizer|salt|salinity|phosphates?|bromine|tds)`;
const PRODUCT = String.raw`(?:chlorine|shock|acid|muriatic|bleach|soda ash|bicarb|baking soda|algaecide|stabilizer|conditioner|cyanuric|salt|clarifier|flocculant|floc|tabs?|tablets?|chemicals?)`;
const UNIT = String.raw`(?:gallons?|quarts?|pints?|cups?|ounces?|oz|pounds?|lbs?|scoops?|bags?|bottles?|jugs?|tabs?|tablets?)`;
const READING = [
  new RegExp(String.raw`\b${CHEM}\b(?:\s+(?:level|reading|is|was|at|of|about|around|reads?|tested|came|in|up|down|to|the))*\s+${NUM}(?:\s+(?:point\s+)?${NUM})*(?:\s*(?:ppm|parts per million))?\b`, "gi"),
  new RegExp(String.raw`\b${NUM}(?:\s+(?:point\s+)?${NUM})*\s*(?:ppm|parts per million)\b`, "gi"),
];
const DOSE = [
  new RegExp(String.raw`\b${NUM}(?:\s+(?:and|a|point|${NUM}))*\s+${UNIT}\s+(?:of\s+)?(?:\w+\s+){0,2}?${PRODUCT}\b`, "gi"),
  new RegExp(String.raw`\ba\s+(?:couple\s+(?:of\s+)?|few\s+)?${UNIT}\s+of\s+(?:\w+\s+){0,2}?${PRODUCT}\b`, "gi"),
];

/** Spoken chemical readings and doses. This version never records them. */
export function findChemistry(text: string): string[] {
  const hits = [...READING, ...DOSE].flatMap((re) => [...text.matchAll(re)].map((m) => m[0].trim()));
  return hits.filter((h, i) => hits.findIndex((o) => o.toLowerCase().includes(h.toLowerCase())) === i);
}

/** Digits in an item that were never spoken. */
const inventedNumbers = (text: string, transcript: string) =>
  (text.match(/\d+(?:\.\d+)?/g) ?? []).filter((n) => !words(transcript).some((w) => w.replace(/%$/, "") === n));

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/\.$/, "");
/** "Getting loud" -> "getting loud", but leaves codes like "E4 error" alone. */
const uncap = (s: string) => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);

function flatten(r: ServiceRecord): Omit<ReviewItem, "id" | "flags" | "edited" | "resolved">[] {
  return [
    ...r.work_completed.map((x) => ({ kind: "work_completed" as const, text: x.description, source_quote: x.source_quote })),
    ...r.work_not_completed.map((x) => ({ kind: "work_not_completed" as const, text: x.item, reason: x.reason, source_quote: x.source_quote })),
    ...r.equipment_issues.map((x) => ({
      kind: "equipment_issues" as const,
      text: contains(x.symptom, x.equipment) ? x.symptom : `${x.equipment}: ${uncap(x.symptom)}`,
      suspected_cause: x.suspected_cause,
      recurring: x.recurring,
      source_quote: x.source_quote,
    })),
    ...r.parts_needed.map((x) => ({ kind: "parts_needed" as const, text: x.part, source_quote: x.source_quote })),
    ...r.water_observations.map((x) => ({ kind: "water_observations" as const, text: x.description, source_quote: x.source_quote })),
    ...r.property_notes.map((x) => ({ kind: "property_notes" as const, text: x.description, source_quote: x.source_quote })),
    ...r.follow_ups.map((x) => ({
      kind: "follow_ups" as const,
      text: x.action,
      spoken_date: x.suggested_date,
      date: resolveSpokenDate(x.suggested_date),
      source_quote: x.source_quote,
    })),
    ...r.needs_clarification.map((x) => ({ kind: "needs_clarification" as const, text: x.question, source_quote: x.source_quote })),
  ];
}

const itemText = (i: Pick<ReviewItem, "text" | "reason" | "suspected_cause" | "answer">) =>
  [i.text, i.reason, i.suspected_cause, i.answer].filter(Boolean).join(". ");

export type Checked = { items: ReviewItem[]; checks: Check[]; readings: string[]; withheld: string[]; uncovered: string[] };

/** Turns model output into reviewable items. Everything here is plain code, not another model call. */
export function applyGuardrails(input: ServiceRecord, transcript: string): Checked {
  const record = ServiceRecordSchema.parse(input);
  const readings = findChemistry(transcript);
  const withheld: string[] = [];
  const items: ReviewItem[] = [];

  flatten(record).forEach((raw, n) => {
    if (findChemistry(itemText(raw)).length) {
      withheld.push(raw.text);
      return;
    }
    const flags: string[] = [];
    if (!contains(transcript, raw.source_quote)) flags.push("The quoted words aren't in the transcript.");
    const bad = inventedNumbers(itemText(raw), transcript);
    if (bad.length) flags.push(`"${bad.join(", ")}" was never said.`);
    if (raw.spoken_date && !contains(transcript, raw.spoken_date)) flags.push(`"${raw.spoken_date}" was never said.`);
    items.push({ ...raw, text: cap(raw.text), id: `i${n + 1}`, flags, edited: false, resolved: false });
  });

  const quoted = items.map((i) => words(i.source_quote).join(" "));
  const uncovered = (transcript.match(/[^.!?]+[.!?]*/g) ?? [])
    .map((s) => s.trim())
    .filter((s) => {
      const w = words(s).join(" ");
      return words(s).length > 2 && !quoted.some((q) => q && (w.includes(q) || q.includes(w)));
    });

  const flagged = items.filter((i) => i.flags.length).length;
  const dated = items.filter((i) => i.kind === "follow_ups" && i.spoken_date);
  const unclear = items.filter((i) => i.kind === "needs_clarification").length;
  const checks: Check[] = [
    { id: "schema", label: "Output matches the schema", status: "pass", detail: "Validated in code." },
    {
      id: "quotes",
      label: "Every item traces to the transcript",
      status: flagged ? "flag" : "pass",
      detail: flagged ? `${flagged} of ${items.length} items flagged for the technician.` : `${items.length} of ${items.length} quotes found word for word.`,
    },
    {
      id: "chemistry",
      label: "No readings or dosing in the record",
      status: readings.length || withheld.length ? "flag" : "pass",
      detail: readings.length || withheld.length
        ? `Heard ${[...readings, ...(readings.length ? [] : withheld)].map((r) => `"${r}"`).join(", ")}. Kept in the transcript for manual entry.`
        : "None spoken.",
    },
    {
      id: "dates",
      label: "Dates are worked out by code and confirmed by a person",
      status: dated.length ? "info" : "pass",
      detail: dated.length ? dated.map((i) => `"${i.spoken_date}" is ${i.date ? fmtDate(i.date) : "unclear, so left blank"}`).join("; ") : "No dates spoken.",
    },
    {
      id: "unclear",
      label: "Unclear parts are asked about, not guessed",
      status: unclear ? "flag" : "pass",
      detail: unclear ? `${unclear} question${unclear > 1 ? "s" : ""} for the technician.` : "Nothing unclear.",
    },
    {
      id: "coverage",
      label: "Nothing said was dropped",
      status: uncovered.length ? "info" : "pass",
      detail: uncovered.length ? `Not in the record: ${uncovered.map((u) => `"${u}"`).join(" ")}` : "Every sentence is used.",
    },
  ];
  return { items, checks, readings, withheld, uncovered };
}

/** What still blocks confirmation. The server enforces this too, not just the button. */
export function blockers(items: ReviewItem[]): { id: string; reason: string }[] {
  return items.flatMap((i) => {
    if (findChemistry(itemText(i)).length) return [{ id: i.id, reason: "Remove the chemical reading or dose. Enter it by hand instead." }];
    if (i.resolved) return [];
    if (i.kind === "needs_clarification") return [{ id: i.id, reason: "Answer this or leave it open for the office." }];
    if (i.flags.length) return [{ id: i.id, reason: "Check this item, then keep or remove it." }];
    if (i.kind === "follow_ups") return [{ id: i.id, reason: "Confirm the follow-up." }];
    return [];
  });
}
