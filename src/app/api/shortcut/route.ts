import { randomUUID } from "node:crypto";
import { confirmNote } from "@/lib/confirm";
import { errorResponse } from "@/lib/http";
import { SAVED_NOTES } from "@/lib/saved";
import { MAIN_CUSTOMER } from "@/lib/seed";
import { update } from "@/lib/store";
import { buildNote } from "@/lib/structure";

/** Jump straight to the office view: files the saved Note 1 as if the technician had confirmed it. */
export async function POST() {
  try {
    return Response.json(
      update((db) => {
        const done = db.notes.find((n) => n.customerId === MAIN_CUSTOMER && n.status === "confirmed");
        if (done) return done;
        const { transcript, record } = SAVED_NOTES[0];
        const stop = db.stops.find((s) => s.customerId === MAIN_CUSTOMER)!;
        const note = buildNote(
          { id: randomUUID(), stopId: stop.id, customerId: MAIN_CUSTOMER, input: "sample", capturedOffline: false, createdAt: Date.now(), transcript },
          { record, transcript, source: "saved", sourceReason: "Loaded with the demo shortcut", ms: 0, llm: { provider: "None", model: "saved result" } },
        );
        db.notes.push(note);
        return confirmNote(db, note.id, note.items.map((i) => ({ ...i, resolved: true })));
      }),
    );
  } catch (e) {
    return errorResponse(e);
  }
}
