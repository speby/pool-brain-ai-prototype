/** The demo runs on a fixed calendar so "Thursday" and "Saturday" always mean the same thing. */
export const TECH_TODAY = "2026-12-28"; // Monday: the technician's route
export const OFFICE_TODAY = "2026-12-29"; // Tuesday: the homeowner writes in

const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

const parse = (iso: string) => new Date(`${iso}T12:00:00Z`);
export const addDays = (iso: string, n: number) => {
  const d = parse(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** "Thursday" -> the next Thursday after today. Returns null for anything we can't resolve safely. */
export function resolveSpokenDate(spoken: string | null | undefined, today = TECH_TODAY): string | null {
  if (!spoken) return null;
  const s = spoken.toLowerCase();
  if (/\btomorrow\b/.test(s)) return addDays(today, 1);
  if (/\btoday\b/.test(s)) return today;
  if (/\bnext\b|\bafter\b|\bor\b/.test(s)) return null; // ambiguous: ask instead of guessing
  const hits = DAYS.filter((d) => new RegExp(`\\b${d}\\b`).test(s));
  if (hits.length !== 1) return null;
  const delta = (DAYS.indexOf(hits[0]) - parse(today).getUTCDay() + 7) % 7 || 7;
  return addDays(today, delta);
}

export const fmtDate = (iso: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric" }) =>
  new Intl.DateTimeFormat("en-US", { ...opts, timeZone: "UTC" }).format(parse(iso));
