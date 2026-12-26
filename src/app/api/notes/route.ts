import { z } from "zod";
import { bad, errorResponse } from "@/lib/http";
import { readDb, updateIfCurrent } from "@/lib/store";
import { buildNote, structureNote } from "@/lib/structure";

const Body = z.object({
  id: z.string().min(8).max(64),
  stopId: z.string(),
  transcript: z.string().trim().min(3).max(4000),
  input: z.enum(["voice", "typed", "sample"]),
  capturedOffline: z.boolean(),
  createdAt: z.number(),
  transcribeMs: z.number().optional(),
});

export async function POST(req: Request) {
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return bad("Say or type a little more.");
  const db = readDb();
  const existing = db.notes.find((n) => n.id === body.data.id);
  if (existing) return Response.json(existing); // a retried upload never makes a second note
  const stop = db.stops.find((s) => s.id === body.data.stopId);
  if (!stop) return bad("Unknown stop.");
  try {
    const note = buildNote({ ...body.data, customerId: stop.customerId }, await structureNote(body.data.transcript));
    return Response.json(
      updateIfCurrent(db.epoch, (d) => {
        const dup = d.notes.find((n) => n.id === note.id);
        if (dup) return dup;
        d.notes.push(note);
        return note;
      }),
    );
  } catch (e) {
    return errorResponse(e);
  }
}
