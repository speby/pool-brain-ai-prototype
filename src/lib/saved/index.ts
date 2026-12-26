import type { ServiceRecord } from "../schema";
import { HOMEOWNER_MESSAGE, NOTE_1, NOTE_2 } from "../scripted";
import { similarity } from "../text";

/** Saved results for the scripted inputs only, used when a live call fails. Always labeled in the UI. */
const MATCH = 0.85;

const empty: ServiceRecord = {
  work_completed: [], work_not_completed: [], equipment_issues: [], parts_needed: [],
  water_observations: [], property_notes: [], follow_ups: [], needs_clarification: [],
};

export const SAVED_NOTES: { transcript: string; record: ServiceRecord }[] = [
  {
    transcript: NOTE_1,
    record: {
      ...empty,
      work_completed: [{ description: "Cleaned the filter", source_quote: "Filter was dirty so I cleaned it" }],
      equipment_issues: [
        { equipment: "Pump", symptom: "getting loud", suspected_cause: "Bearings", recurring: "yes", source_quote: "Pump's getting loud again, probably the bearings" },
      ],
      water_observations: [{ description: "Water is a little cloudy", source_quote: "Water's a little cloudy" }],
      property_notes: [{ description: "Gate latch is broken", source_quote: "Gate latch is broken" }],
      follow_ups: [
        { action: "Recheck the cloudy water", suggested_date: "Thursday", needs_confirmation: true, source_quote: "Water's a little cloudy, should check it Thursday" },
      ],
    },
  },
  {
    transcript: NOTE_2,
    record: {
      ...empty,
      parts_needed: [{ part: "Skimmer basket", source_quote: "Skimmer basket's cracked, needs a new one" }],
      work_not_completed: [
        { item: "Back pump not reached", reason: "Customer's dog was out", source_quote: "Customer's dog was out so I couldn't get to the back pump" },
      ],
    },
  },
];

export const findSavedNote = (transcript: string) =>
  SAVED_NOTES.map((s) => ({ s, score: similarity(s.transcript, transcript) })).filter((x) => x.score >= MATCH).sort((a, b) => b.score - a.score)[0]?.s ?? null;

export const isScriptedMessage = (body: string) => similarity(HOMEOWNER_MESSAGE, body) >= MATCH;
