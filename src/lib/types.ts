import type { AgentReply } from "./agent/schema";
import type { Check, ReviewItem, ServiceRecord, Source } from "./schema";

export type Customer = { id: string; name: string; address: string; city: string; body: "Pool" | "Spa" | "Fountain"; plan: string; equipment: string; access: string; since: string };
export type Stop = { id: string; customerId: string; time: string; type: "Route" | "Job"; done: boolean };
export type Visit = { id: string; customerId: string; date: string; technician: string; summary: string[]; transcript: string; items?: ReviewItem[]; noteId?: string };
export type Slot = { id: string; date: string; window: string; technician: string };
export type Message = { id: string; customerId: string; receivedAt: string; channel: string; body: string; status: "new" | "replied" };

export type LlmMeta = { provider: string; model: string; inputTokens?: number; outputTokens?: number };

/** A processed note. "review" notes are drafts and never appear in service history. */
export type Note = {
  id: string;
  stopId: string;
  customerId: string;
  status: "review" | "confirmed";
  input: "voice" | "typed" | "sample";
  capturedOffline: boolean;
  createdAt: number;
  transcript: string;
  /** What was actually captured, when a saved result replaced it. */
  heard?: string;
  source: Source;
  sourceReason?: string;
  raw: ServiceRecord;
  items: ReviewItem[];
  checks: Check[];
  readings: string[];
  timings: { transcribeMs?: number; structureMs: number };
  llm: LlmMeta;
  visitId?: string;
};

export type ToolCall = { name: string; input: unknown; output: unknown; ok: boolean; ms: number };
export type Proposal = { slotId: string; reason: string };
export type AgentRun = {
  id: string;
  messageId: string;
  customerId: string;
  status: "pending" | "approved" | "dismissed";
  createdAt: number;
  source: Source;
  sourceReason?: string;
  reply: AgentReply;
  finalReply?: string;
  proposal: Proposal | null;
  toolCalls: ToolCall[];
  checks: Check[];
  ms: number;
  llm: LlmMeta;
};
export type Booking = { id: string; customerId: string; slotId: string; runId: string };

export type Db = {
  /** Changes on reset, so a slow request can't write into a fresh demo. */
  epoch: string;
  customers: Customer[]; stops: Stop[]; visits: Visit[]; slots: Slot[];
  messages: Message[]; notes: Note[]; runs: AgentRun[]; bookings: Booking[];
};
