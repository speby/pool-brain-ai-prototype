import type Anthropic from "@anthropic-ai/sdk";
import { fmtDate, OFFICE_TODAY } from "../clock";
import type { Db, Proposal } from "../types";

const customerOnly = {
  type: "object" as const,
  properties: { customer_id: { type: "string", description: "The customer ID from the message." } },
  required: ["customer_id"],
  additionalProperties: false,
};

export const TOOLS: Anthropic.Tool[] = [
  { name: "get_customer", description: "Look up the customer who wrote in: name, address, service plan and equipment.", strict: true, input_schema: customerOnly },
  { name: "get_service_history", description: "Get this customer's confirmed service visits, newest first, with each technician's note word for word.", strict: true, input_schema: customerOnly },
  {
    name: "get_available_visits",
    description: "List open visit slots, optionally only those before a date.",
    strict: true,
    input_schema: {
      type: "object",
      properties: { before_date: { type: ["string", "null"], description: "YYYY-MM-DD. Only slots before this day. Null for all." } },
      required: ["before_date"],
      additionalProperties: false,
    },
  },
  {
    name: "propose_visit",
    description: "Suggest one open slot to the office. This does not book anything. A person approves it.",
    strict: true,
    input_schema: {
      type: "object",
      properties: {
        customer_id: { type: "string" },
        slot_id: { type: "string", description: "A slot ID returned by get_available_visits." },
        reason: { type: "string", description: "One short sentence for the office." },
      },
      required: ["customer_id", "slot_id", "reason"],
      additionalProperties: false,
    },
  },
];

export type ToolContext = { db: Db; customerId: string; proposal: Proposal | null };

/** Runs one tool against local data. Nothing here writes to the database, so the agent cannot act. */
export function runTool(ctx: ToolContext, name: string, input: unknown): { ok: boolean; output: unknown } {
  const args = (input ?? {}) as Record<string, unknown>;
  const fail = (error: string) => ({ ok: false, output: { error } });
  if ("customer_id" in args && args.customer_id !== ctx.customerId) return fail("Only the customer who sent this message can be looked up.");

  switch (name) {
    case "get_customer": {
      const c = ctx.db.customers.find((x) => x.id === ctx.customerId);
      return c ? { ok: true, output: { id: c.id, name: c.name, address: c.address, type: c.body, plan: c.plan, equipment: c.equipment } } : fail("Not found.");
    }
    case "get_service_history":
      return {
        ok: true,
        output: ctx.db.visits
          .filter((v) => v.customerId === ctx.customerId)
          .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
          .map((v) => ({ record_id: v.id, date: v.date, day: fmtDate(v.date), technician: v.technician, technician_note: v.transcript })),
      };
    case "get_available_visits": {
      const before = typeof args.before_date === "string" ? args.before_date : null;
      return {
        ok: true,
        output: ctx.db.slots
          .filter((s) => s.date >= OFFICE_TODAY && (!before || s.date < before) && !ctx.db.bookings.some((b) => b.slotId === s.id))
          .map((s) => ({ slot_id: s.id, date: s.date, day: fmtDate(s.date), window: s.window, technician: s.technician })),
      };
    }
    case "propose_visit": {
      const slot = ctx.db.slots.find((s) => s.id === args.slot_id);
      if (!slot || ctx.db.bookings.some((b) => b.slotId === slot.id)) return fail("That slot isn't open. Choose one from get_available_visits.");
      ctx.proposal = { slotId: slot.id, reason: String(args.reason ?? "") };
      return { ok: true, output: { status: "suggested", note: "Waiting for office approval. Nothing is booked." } };
    }
    default:
      return fail(`Unknown tool ${name}.`);
  }
}
