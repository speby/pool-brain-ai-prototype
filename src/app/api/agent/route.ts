import { randomUUID } from "node:crypto";
import { runAgent } from "@/lib/agent/run";
import { bad, errorResponse } from "@/lib/http";
import { readDb, updateIfCurrent } from "@/lib/store";

export async function POST(req: Request) {
  const { messageId } = (await req.json().catch(() => ({}))) as { messageId?: string };
  const db = readDb();
  const msg = db.messages.find((m) => m.id === messageId);
  if (!msg) return bad("Unknown message.");
  try {
    const run = { ...(await runAgent(db, msg)), id: randomUUID(), createdAt: Date.now() };
    return Response.json(
      updateIfCurrent(db.epoch, (d) => {
        d.runs = d.runs.filter((r) => r.messageId !== msg.id || r.status !== "pending");
        d.runs.push(run);
        return run;
      }),
    );
  } catch (e) {
    return errorResponse(e);
  }
}
