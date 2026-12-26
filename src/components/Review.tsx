"use client";
import { CircleHelp, ClipboardPen, DoorOpen, Droplets, FlaskConical, Pencil, SquareCheckBig, CalendarClock, Settings, Package, Ban, Trash2, TriangleAlert, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { fmtDate } from "@/lib/clock";
import { blockers } from "@/lib/guardrails";
import { KINDS, type Kind, type ReviewItem } from "@/lib/schema";
import type { Note } from "@/lib/types";
import { SavedTag } from "./bits";

/** Scrolls the phone's own list, not the page around it. */
function jumpTo(id: string) {
  const el = document.getElementById(`item-${id}`), list = el?.closest(".scroll");
  if (el && list) list.scrollBy({ top: el.getBoundingClientRect().top - list.getBoundingClientRect().top - 60, behavior: "smooth" });
}

export const KIND: Record<Kind, { label: string; icon: LucideIcon; tone: string }> = {
  work_completed: { label: "Work done", icon: SquareCheckBig, tone: "green" },
  work_not_completed: { label: "Not done", icon: Ban, tone: "red" },
  equipment_issues: { label: "Equipment issue", icon: Settings, tone: "red" },
  parts_needed: { label: "Part needed", icon: Package, tone: "orange" },
  water_observations: { label: "Water", icon: Droplets, tone: "sky" },
  property_notes: { label: "Property", icon: DoorOpen, tone: "slate" },
  follow_ups: { label: "Follow-up", icon: CalendarClock, tone: "blue" },
  needs_clarification: { label: "Unclear", icon: CircleHelp, tone: "orange" },
};

export function ItemFacts({ item: i }: { item: ReviewItem }) {
  return (
    <>
      {i.reason && <p className="fact">Reason: {i.reason}</p>}
      {i.suspected_cause && <p className="fact">Possible cause: {i.suspected_cause} <span className="chip">Technician&rsquo;s guess</span></p>}
      {i.recurring === "yes" && <span className="chip strong">Recurring</span>}
      {i.answer && <p className="fact">Answer: {i.answer}</p>}
    </>
  );
}

function EditForm({ item, onSave, onCancel }: { item: ReviewItem; onSave: (i: ReviewItem) => void; onCancel: () => void }) {
  const [d, setD] = useState(item);
  const set = (p: Partial<ReviewItem>) => setD({ ...d, ...p });
  return (
    <form className="edit" onSubmit={(e) => { e.preventDefault(); if (d.text.trim()) onSave({ ...d, text: d.text.trim(), edited: true, resolved: true }); }}>
      <label>Details<textarea autoFocus rows={2} maxLength={400} value={d.text} onChange={(e) => set({ text: e.target.value })} /></label>
      {item.kind === "work_not_completed" && <label>Reason<input maxLength={400} value={d.reason ?? ""} onChange={(e) => set({ reason: e.target.value || null })} /></label>}
      {item.kind === "equipment_issues" && (
        <>
          <label>Possible cause<input maxLength={400} value={d.suspected_cause ?? ""} onChange={(e) => set({ suspected_cause: e.target.value || null })} /></label>
          <label>Happened before?
            <select value={d.recurring} onChange={(e) => set({ recurring: e.target.value as ReviewItem["recurring"] })}>
              <option value="yes">Yes</option><option value="no">No</option><option value="unknown">Not sure</option>
            </select>
          </label>
        </>
      )}
      {item.kind === "follow_ups" && <label>Date<input type="date" value={d.date ?? ""} onChange={(e) => set({ date: e.target.value || null })} /></label>}
      <div className="row"><button className="btn blue" type="submit">Save change</button><button className="btn quiet" type="button" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}

function Clarify({ onDone }: { onDone: (answer: string | null) => void }) {
  const [a, setA] = useState("");
  return (
    <div className="clarify">
      <input aria-label="Your answer" placeholder="Type an answer" maxLength={400} value={a} onChange={(e) => setA(e.target.value)} />
      <div className="row">
        <button className="btn blue" disabled={!a.trim()} onClick={() => onDone(a.trim())}>Save answer</button>
        <button className="btn quiet" onClick={() => onDone(null)}>Leave for office</button>
      </div>
    </div>
  );
}

export function Review({ note, items, setItems, offline, busy, error, onConfirm, onDiscard }: {
  note: Note; items: ReviewItem[]; setItems: (i: ReviewItem[]) => void; offline: boolean; busy: boolean; error: string | null; onConfirm: () => void; onDiscard: () => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const open = blockers(items);
  const put = (next: ReviewItem) => { setItems(items.map((i) => (i.id === next.id ? next : i))); setEditing(null); };

  return (
    <>
      <div className="scroll">
        <div className="review-head">
          <h2>Check the record</h2>
          <SavedTag source={note.source} reason={note.sourceReason} />
        </div>
        {note.source === "saved" && <p className="hint">{note.sourceReason}. Showing the saved result for this scripted note.</p>}
        <details className="said" open><summary>What you said</summary><p>{note.transcript}</p></details>
        {note.readings.length > 0 && (
          <div className="notice orange" role="note">
            <FlaskConical size={20} aria-hidden />
            <p><strong>Enter readings by hand.</strong> You said {note.readings.map((r) => `“${r}”`).join(", ")}. Voice notes don&rsquo;t record readings or doses.</p>
          </div>
        )}
        <ul className="items">
          {[...items].sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind)).map((i) => {
            const k = KIND[i.kind], block = open.find((o) => o.id === i.id);
            return (
              <li key={i.id} id={`item-${i.id}`} className={`item ${k.tone} ${block ? "open" : ""}`}>
                <div className="item-top">
                  <span className="tile"><k.icon size={16} aria-hidden /></span>
                  <span className="kind">{k.label}</span>
                  {i.edited && <span className="chip">Edited</span>}
                  {editing !== i.id && (
                    <span className="item-tools">
                      {i.kind !== "needs_clarification" && <button className="icon" aria-label={`Edit ${k.label}: ${i.text}`} onClick={() => setEditing(i.id)}><Pencil size={18} /></button>}
                      <button className="icon" aria-label={`Remove ${k.label}: ${i.text}`} onClick={() => setItems(items.filter((x) => x.id !== i.id))}><Trash2 size={18} /></button>
                    </span>
                  )}
                </div>
                {editing === i.id ? <EditForm item={i} onSave={put} onCancel={() => setEditing(null)} /> : (
                  <>
                    <p className="item-text">{i.text}</p>
                    <ItemFacts item={i} />
                    {i.kind === "follow_ups" && <p className="fact">{i.date ? fmtDate(i.date, { weekday: "long", month: "long", day: "numeric" }) : i.spoken_date ? `“${i.spoken_date}” needs a date` : "No date given"}</p>}
                    <p className="quote">&ldquo;{i.source_quote}&rdquo;</p>
                    {i.flags.map((f) => <p key={f} className="flag"><TriangleAlert size={16} aria-hidden />{f}</p>)}
                    {block && i.kind === "needs_clarification" && <Clarify onDone={(answer) => put({ ...i, answer, resolved: true })} />}
                    {block && i.kind !== "needs_clarification" && !i.resolved && (
                      <button className="btn blue wide" onClick={() => put({ ...i, resolved: true })}>{i.flags.length ? "I checked this. Keep it" : "Confirm follow-up"}</button>
                    )}
                    {block && i.resolved && <p className="flag"><TriangleAlert size={16} aria-hidden />{block.reason}</p>}
                  </>
                )}
              </li>
            );
          })}
        </ul>
        {items.length === 0 && <div className="empty"><ClipboardPen size={28} aria-hidden /><p>Nothing to save from this note.</p></div>}
        <button className="btn quiet wide" onClick={onDiscard}><Trash2 size={16} aria-hidden />Discard note</button>
      </div>
      <div className="dock">
        {error && <p className="error" role="alert">{error}</p>}
        {offline ? <p className="hint center">Reconnect to save this record.</p> : open.length > 0 ? (
          <button className="btn wait wide" onClick={() => jumpTo(open[0].id)}>
            {open.length} {open.length === 1 ? "item needs" : "items need"} you
          </button>
        ) : (
          <button className="btn primary wide" disabled={busy || !items.length || editing !== null} onClick={onConfirm}>{busy ? "Saving…" : "Confirm and save"}</button>
        )}
      </div>
    </>
  );
}
