import { describe, expect, it } from "vitest";
import { checkReply } from "@/lib/agent/checks";
import { runAgent } from "@/lib/agent/run";
import { confirmNote } from "@/lib/confirm";
import { LlmError } from "@/lib/llm";
import { SAVED_NOTES } from "@/lib/saved";
import { SAVED_REPLY, SAVED_TOOL_CALLS } from "@/lib/saved/agent";
import { NOTE_1 } from "@/lib/scripted";
import { seed } from "@/lib/seed";
import { buildNote } from "@/lib/structure";
import { fakeLlm } from "./helpers";

function withNote1() {
  const db = seed();
  const note = buildNote(
    { id: "note-0001", stopId: "s2", customerId: "c-nolan", input: "sample", capturedOffline: false, createdAt: 0, transcript: NOTE_1 },
    { record: SAVED_NOTES[0].record, transcript: NOTE_1, source: "live", ms: 0, llm: { provider: "", model: "" } },
  );
  db.notes.push(note);
  confirmNote(db, note.id, note.items.map((i) => ({ ...i, resolved: true })));
  return db;
}
const statuses = (c: { id: string; status: string }[]) => Object.fromEntries(c.map((x) => [x.id, x.status]));

describe("office agent", () => {
  it("runs the tool loop and only suggests", async () => {
    const db = withNote1();
    const before = JSON.stringify(db);
    const run = await runAgent(db, db.messages[0], fakeLlm({ tools: SAVED_TOOL_CALLS.slice(0, 2) }, { tools: [SAVED_TOOL_CALLS[2]] }, { tools: [SAVED_TOOL_CALLS[3]] }, { json: SAVED_REPLY }));
    expect(run.source).toBe("live");
    expect(run.toolCalls.map((c) => c.name)).toEqual(["get_customer", "get_service_history", "get_available_visits", "propose_visit"]);
    expect(run.proposal?.slotId).toBe("slot-thu-am");
    expect(run.checks.every((c) => c.status === "pass")).toBe(true);
    expect(JSON.stringify(db)).toBe(before);
  });
  it("can't look up another customer or suggest a made-up slot", async () => {
    const db = withNote1();
    const run = await runAgent(db, db.messages[0], fakeLlm(
      { tools: [{ name: "get_service_history", input: { customer_id: "c-tran" } }, { name: "propose_visit", input: { customer_id: "c-nolan", slot_id: "slot-friday", reason: "" } }] },
      { json: SAVED_REPLY },
    ));
    expect(run.toolCalls.every((c) => !c.ok)).toBe(true);
    expect(run.proposal).toBeNull();
  });
  it("uses the saved result when the live call fails", async () => {
    const db = withNote1();
    const run = await runAgent(db, db.messages[0], fakeLlm(new LlmError("timeout")));
    expect(run).toMatchObject({ source: "saved", sourceReason: "The AI took too long" });
    expect(run.checks.every((c) => c.status === "pass")).toBe(true);
  });
  it("won't use the saved result if Note 1 isn't in the history", async () => {
    const db = seed();
    await expect(runAgent(db, db.messages[0], fakeLlm(new LlmError("network")))).rejects.toThrow("Can't reach");
  });
});

describe("reply checks", () => {
  const db = withNote1();
  const check = (patch: object) => statuses(checkReply({ ...SAVED_REPLY, ...patch }, null, db, "c-nolan"));
  it("flags a citation that isn't in the record", () => {
    expect(check({ findings: [{ statement: "", record_id: "V-1111", quote: "algae on the steps" }] }).citations).toBe("flag");
    expect(check({ findings: [{ statement: "", record_id: "V-1090", quote: "Jets all working" }] }).citations).toBe("flag");
  });
  it("flags certainty, promises and chemical advice", () => {
    expect(check({ reply_draft: "It turned green because the filter was dirty." }).certainty).toBe("flag");
    expect(check({ reply_draft: "Your visit is booked for Thursday." }).promise).toBe("flag");
    expect(check({ reply_draft: "Add some shock tonight." }).chemistry).toBe("flag");
  });
});
