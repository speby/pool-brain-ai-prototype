import { z } from "zod";
import { bad } from "@/lib/http";
import { update } from "@/lib/store";

const Body = z.object({
  action: z.enum(["approve", "dismiss"]),
  reply: z.string().trim().min(1).max(2000).optional(),
  slotId: z.string().nullable().optional(),
});

/** The only place a reply is marked sent or a visit is booked. A person's click calls it. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return bad("The reply is empty.");
  const { action, reply, slotId } = body.data;
  return update((db) => {
    const run = db.runs.find((r) => r.id === id);
    if (!run) return bad("That suggestion no longer exists.", 404);
    if (run.status !== "pending") return Response.json(run);
    if (action === "dismiss") {
      run.status = "dismissed";
      return Response.json(run);
    }
    if (!reply) return bad("The reply is empty.");
    if (slotId) {
      if (!db.slots.some((s) => s.id === slotId) || db.bookings.some((b) => b.slotId === slotId)) return bad("That visit slot isn't open.", 409);
      db.bookings.push({ id: `B-${201 + db.bookings.length}`, customerId: run.customerId, slotId, runId: run.id });
    }
    run.status = "approved";
    run.finalReply = reply;
    const msg = db.messages.find((m) => m.id === run.messageId);
    if (msg) msg.status = "replied";
    return Response.json(run);
  });
}
