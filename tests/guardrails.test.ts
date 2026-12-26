import { describe, expect, it } from "vitest";
import { resolveSpokenDate } from "@/lib/clock";
import { applyGuardrails, blockers, findChemistry } from "@/lib/guardrails";
import { NOTE_1, NOTE_2 } from "@/lib/scripted";
import { contains, similarity } from "@/lib/text";
import { emptyRecord } from "./helpers";

const status = (r: ReturnType<typeof applyGuardrails>, id: string) => r.checks.find((c) => c.id === id)?.status;

describe("source quotes", () => {
  it("ignores case, punctuation and smart quotes", () => {
    expect(contains(NOTE_1, "pump’s getting LOUD again probably the bearings")).toBe(true);
  });
  it("rejects paraphrases, joined fragments, partial words and empty quotes", () => {
    expect(contains(NOTE_1, "the pump is loud")).toBe(false);
    expect(contains(NOTE_1, "Filter was dirty. Gate latch is broken")).toBe(false);
    expect(contains(NOTE_1, "ilter was dirt")).toBe(false);
    expect(contains(NOTE_1, " . ")).toBe(false);
  });
  it("flags an invented item and blocks saving until a person checks it", () => {
    const r = applyGuardrails({ ...emptyRecord, parts_needed: [{ part: "New pump", source_quote: "needs a new pump" }] }, NOTE_1);
    expect(r.items[0].flags).toHaveLength(1);
    expect(status(r, "quotes")).toBe("flag");
    expect(blockers(r.items)).toHaveLength(1);
    expect(blockers([{ ...r.items[0], resolved: true }])).toHaveLength(0);
  });
  it("flags a number that was never said", () => {
    const r = applyGuardrails({ ...emptyRecord, parts_needed: [{ part: "3 skimmer baskets", source_quote: "Skimmer basket's cracked" }] }, NOTE_2);
    expect(r.items[0].flags[0]).toContain("3");
  });
  it("reports sentences the record left out", () => {
    const r = applyGuardrails({ ...emptyRecord, property_notes: [{ description: "Gate latch broken", source_quote: "Gate latch is broken" }] }, NOTE_1);
    expect(r.uncovered).toContain("Filter was dirty so I cleaned it.");
  });
});

describe("chemistry", () => {
  it.each([
    "pH is 7.2", "chlorine was at three", "free chlorine 2.5", "alkalinity's good but salt reads 3200 ppm", "pH seven point two",
    "added two gallons of chlorine", "put in 3 pounds of shock", "threw in a couple of scoops of stabilizer", "added a gallon of muriatic acid",
  ])("catches %s", (t) => expect(findChemistry(t).length).toBeGreaterThan(0));

  it.each([NOTE_1, NOTE_2, "Replaced two baskets and 1 gasket", "Chlorine smell by the equipment pad", "Emptied 2 bags of leaves", "Salt cell looks worn"])(
    "leaves %s alone",
    (t) => expect(findChemistry(t)).toEqual([]),
  );

  it("withholds the item but keeps the words for manual entry", () => {
    const t = "Brushed the walls. pH is 7.2.";
    const r = applyGuardrails(
      { ...emptyRecord, work_completed: [{ description: "Brushed walls", source_quote: "Brushed the walls" }], water_observations: [{ description: "pH is 7.2", source_quote: "pH is 7.2" }] },
      t,
    );
    expect(r.items.map((i) => i.text)).toEqual(["Brushed walls"]);
    expect(r.readings).toEqual(["pH is 7.2"]);
    expect(status(r, "chemistry")).toBe("flag");
  });
  it("can't be typed back in during an edit", () => {
    const r = applyGuardrails({ ...emptyRecord, property_notes: [{ description: "Gate latch broken", source_quote: "Gate latch is broken" }] }, NOTE_1);
    expect(blockers([{ ...r.items[0], text: "Chlorine is 3", edited: true, resolved: true }])).toHaveLength(1);
  });
});

describe("dates", () => {
  it("resolves plain days from the demo clock", () => {
    expect(resolveSpokenDate("Thursday")).toBe("2026-12-31");
    expect(resolveSpokenDate("Monday")).toBe("2027-01-04");
    expect(resolveSpokenDate("tomorrow")).toBe("2026-12-29");
  });
  it("leaves unclear days blank", () => {
    for (const s of [null, "soon", "next Thursday", "Tuesday or Thursday"]) expect(resolveSpokenDate(s)).toBeNull();
  });
  it("flags a day that was never said", () => {
    const r = applyGuardrails({ ...emptyRecord, follow_ups: [{ action: "Replace basket", suggested_date: "Friday", needs_confirmation: false, source_quote: "needs a new one" }] }, NOTE_2);
    expect(r.items[0].flags[0]).toContain("Friday");
  });
});

it("matches near copies of a script, not other notes", () => {
  expect(similarity(NOTE_1, NOTE_1.replace("Water's", "Water is").replace("Pump's", "Pumps"))).toBeGreaterThan(0.85);
  expect(similarity(NOTE_1, NOTE_2)).toBeLessThan(0.5);
  expect(similarity(NOTE_1, "Filter was dirty so I cleaned it.")).toBeLessThan(0.85);
});
