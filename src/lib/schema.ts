import { z } from "zod";

const quote = z.string().describe("Exact, contiguous words copied from the transcript that support this item.");

/** What the model returns. Every item has a source_quote, which code checks against the transcript. */
export const ServiceRecordSchema = z.object({
  work_completed: z.array(z.object({ description: z.string(), source_quote: quote })),
  work_not_completed: z.array(
    z.object({ item: z.string(), reason: z.string().nullable().describe("Null if no reason was given."), source_quote: quote }),
  ),
  equipment_issues: z.array(
    z.object({
      equipment: z.string(),
      symptom: z.string(),
      suspected_cause: z.string().nullable().describe("Only a cause the technician said out loud. Otherwise null."),
      recurring: z.enum(["yes", "no", "unknown"]),
      source_quote: quote,
    }),
  ),
  parts_needed: z.array(z.object({ part: z.string(), source_quote: quote })),
  water_observations: z.array(z.object({ description: z.string(), source_quote: quote })),
  property_notes: z.array(z.object({ description: z.string(), source_quote: quote })),
  follow_ups: z.array(
    z.object({
      action: z.string(),
      suggested_date: z.string().nullable().describe('The day exactly as spoken, such as "Thursday". Null if none.'),
      needs_confirmation: z.boolean(),
      source_quote: quote,
    }),
  ),
  needs_clarification: z.array(z.object({ question: z.string(), source_quote: quote })),
});
export type ServiceRecord = z.infer<typeof ServiceRecordSchema>;

export const KINDS = [
  "work_completed",
  "work_not_completed",
  "equipment_issues",
  "parts_needed",
  "water_observations",
  "property_notes",
  "follow_ups",
  "needs_clarification",
] as const;
export type Kind = (typeof KINDS)[number];

/** One reviewable line. The technician edits these, and confirmed ones become service history. */
export const ReviewItemSchema = z.object({
  id: z.string(),
  kind: z.enum(KINDS),
  text: z.string().trim().min(1).max(400),
  reason: z.string().max(400).nullable().optional(),
  suspected_cause: z.string().max(400).nullable().optional(),
  recurring: z.enum(["yes", "no", "unknown"]).optional(),
  spoken_date: z.string().max(100).nullable().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  source_quote: z.string().max(2000),
  /** Problems found by the guardrails. The technician has to resolve each one. */
  flags: z.array(z.string()),
  edited: z.boolean(),
  /** The technician explicitly checked this flagged or date-bearing item. */
  resolved: z.boolean(),
  answer: z.string().max(400).nullable().optional(),
});
export type ReviewItem = z.infer<typeof ReviewItemSchema>;

export type Check = { id: string; label: string; status: "pass" | "flag" | "info"; detail: string };
export type Source = "live" | "saved";
