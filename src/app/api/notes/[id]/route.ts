import { z } from "zod";
import { confirmNote } from "@/lib/confirm";
import { bad, errorResponse } from "@/lib/http";
import { ReviewItemSchema } from "@/lib/schema";
import { update } from "@/lib/store";

type Ctx = { params: Promise<{ id: string }> };

/** Confirm: the technician's approval. */
export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  const body = z.object({ items: z.array(ReviewItemSchema) }).safeParse(await req.json().catch(() => null));
  if (!body.success) return bad("An item is empty or not valid.");
  try {
    return Response.json(update((db) => confirmNote(db, id, body.data.items)));
  } catch (e) {
    return errorResponse(e);
  }
}

/** Discard a draft. Confirmed notes can't be deleted. */
export async function DELETE(_: Request, { params }: Ctx) {
  const { id } = await params;
  update((db) => {
    db.notes = db.notes.filter((n) => n.id !== id || n.status === "confirmed");
  });
  return Response.json({ ok: true });
}
