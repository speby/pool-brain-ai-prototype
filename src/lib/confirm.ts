import { blockers } from "./guardrails";
import type { ReviewItem } from "./schema";
import { TECHNICIAN } from "./seed";
import { TECH_TODAY } from "./clock";
import type { Db, Note } from "./types";

export class ConfirmError extends Error {}

/** The only way a note enters service history. */
export function confirmNote(db: Db, noteId: string, items: ReviewItem[]): Note {
  const note = db.notes.find((n) => n.id === noteId);
  if (!note) throw new ConfirmError("That note no longer exists.");
  if (note.status === "confirmed") return note;

  // Quotes and flags are the evidence, so they come from the server's copy, not the browser's.
  const checked = items.map((i) => {
    const original = note.items.find((o) => o.id === i.id);
    if (!original) throw new ConfirmError("An item doesn't belong to this note.");
    return { ...i, kind: original.kind, source_quote: original.source_quote, flags: original.flags, spoken_date: original.spoken_date };
  });
  if (!checked.length) throw new ConfirmError("There is nothing to save. Keep at least one item.");
  const open = blockers(checked);
  if (open.length) throw new ConfirmError(open[0].reason);

  const visitId = `V-${1111 + db.notes.filter((n) => n.status === "confirmed").length}`;
  Object.assign(note, { status: "confirmed", items: checked, visitId });
  db.visits.push({
    id: visitId, customerId: note.customerId, date: TECH_TODAY, technician: TECHNICIAN,
    summary: checked.filter((i) => i.kind !== "needs_clarification").map((i) => i.text),
    transcript: note.transcript, items: checked, noteId: note.id,
  });
  const stop = db.stops.find((s) => s.id === note.stopId);
  if (stop) stop.done = true;
  return note;
}
