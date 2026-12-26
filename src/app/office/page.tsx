"use client";
import { CalendarClock, CircleCheck, FileText, Search, Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Checks, Pill, Quoted, SavedTag } from "@/components/bits";
import { api, seconds, useDb } from "@/lib/client";
import { fmtDate, OFFICE_TODAY } from "@/lib/clock";
import type { AgentRun } from "@/lib/types";

const CAUSE = { not_explained: "The history doesn't explain it", possible: "Possibly related, not confirmed", documented: "Cause is in the records" };
const TOOL: Record<string, string> = { get_customer: "Looked up customer", get_service_history: "Read service history", get_available_visits: "Checked open visits", propose_visit: "Suggested a visit" };

export default function Office() {
  const { db, refresh } = useDb();
  const [busy, setBusy] = useState<"" | "agent" | "approve" | "shortcut">("");
  const [error, setError] = useState<string | null>(null);
  const [source, setSource] = useState<{ id: string; quote: string } | null>(null);
  const [reply, setReply] = useState("");
  const [slotId, setSlotId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const loaded = useRef("");

  const msg = db?.messages[0];
  const run: AgentRun | undefined = db?.runs.filter((r) => r.messageId === msg?.id && r.status !== "dismissed").at(-1);
  useEffect(() => {
    if (run && loaded.current !== run.id) {
      loaded.current = run.id;
      setReply(run.finalReply ?? run.reply.reply_draft);
      setSlotId(run.proposal?.slotId ?? null);
      setEditing(false);
    }
  }, [run]);

  if (!db || !msg) return <main className="office"><p className="loading">Loading messages…</p></main>;

  const c = db.customers.find((x) => x.id === msg.customerId)!;
  const visits = db.visits.filter((v) => v.customerId === c.id).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const hasNote = visits.some((v) => v.noteId);
  const openSlots = db.slots.filter((s) => !db.bookings.some((b) => b.slotId === s.id && b.runId !== run?.id));
  const slot = db.slots.find((s) => s.id === slotId);
  const approved = run?.status === "approved";

  const act = (kind: typeof busy, fn: () => Promise<unknown>) => async () => {
    setBusy(kind);
    setError(null);
    try {
      await fn();
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  };
  const show = (id: string, quote: string) => {
    setSource({ id, quote });
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <main className="office">
      <div className="office-head">
        <h1>Office inbox</h1><span>{fmtDate(OFFICE_TODAY, { weekday: "long", month: "long", day: "numeric" })}</span>
      </div>

      <div className="office-grid">
        <section className="panel message">
          <div className="who"><div><h2>{c.name}</h2><span>{c.address}, {c.city}</span></div><Pill body={c.body} /></div>
          <blockquote>{msg.body}</blockquote>
          <p className="meta">{msg.channel}, {msg.receivedAt}{msg.status === "replied" && <span className="done"><CircleCheck size={16} aria-hidden />Replied</span>}</p>
          {!run && !hasNote && (
            <div className="notice orange"><FileText size={20} aria-hidden /><div><p><strong>Monday&rsquo;s visit isn&rsquo;t in the history yet.</strong> The technician hasn&rsquo;t confirmed that note.</p><button className="btn quiet" disabled={!!busy} onClick={act("shortcut", () => api("/api/shortcut", { method: "POST" }))}>Load Monday&rsquo;s note</button></div></div>
          )}
          {!run && <button className="btn primary" disabled={!!busy} onClick={act("agent", () => api("/api/agent", { json: { messageId: msg.id } }))}>{busy === "agent" ? <><span className="spinner light" aria-hidden />Reading the service history…</> : <><Search size={18} aria-hidden />Look into it</>}</button>}
          {error && <p className="error" role="alert">{error}</p>}

          {run && (
            <div className="findings">
              <div className="find-head"><h3>What the records show</h3><SavedTag source={run.source} reason={run.sourceReason} /></div>
              <ul>
                {run.reply.findings.map((f, i) => (
                  <li key={i}><p>{f.statement}</p><button className="cite" onClick={() => show(f.record_id, f.quote)}><FileText size={15} aria-hidden /><b>{f.record_id}</b><q>{f.quote}</q></button></li>
                ))}
              </ul>
              <div className={`cause ${run.reply.cause}`}><strong>{CAUSE[run.reply.cause]}</strong><p>{run.reply.cause_summary}</p></div>
              <p className="trail">{run.toolCalls.map((t) => TOOL[t.name] ?? t.name).filter((t, i, a) => a.indexOf(t) === i).join(" · ")} · {seconds(run.ms)}</p>
            </div>
          )}
        </section>

        {run && (
          <section className={`panel decide ${approved ? "approved" : ""}`}>
            <h2>{approved ? "Approved" : "Waiting for your approval"}</h2>
            <h3>Reply</h3>
            {editing && !approved ? <textarea aria-label="Reply to homeowner" rows={9} maxLength={2000} value={reply} onChange={(e) => setReply(e.target.value)} /> : <p className="reply">{reply}</p>}
            <h3>Visit</h3>
            {editing && !approved ? (
              <select aria-label="Visit" value={slotId ?? ""} onChange={(e) => setSlotId(e.target.value || null)}>
                <option value="">No visit</option>
                {openSlots.map((s) => <option key={s.id} value={s.id}>{fmtDate(s.date)}, {s.window}, {s.technician}</option>)}
              </select>
            ) : slot ? (
              <div className="visit"><CalendarClock size={24} aria-hidden /><div><strong>{fmtDate(slot.date, { weekday: "long", month: "long", day: "numeric" })}</strong><span>{slot.window} with {slot.technician}</span>{run.proposal?.slotId === slot.id && <small>{run.proposal.reason}</small>}</div></div>
            ) : <p className="meta">No visit included.</p>}
            {editing && slotId !== (run.proposal?.slotId ?? null) && <p className="hint">Make sure the reply offers the same time.</p>}

            {approved ? (
              <div className="notice green"><CircleCheck size={20} aria-hidden /><p><strong>Reply sent{slot ? " and visit booked" : ""}.</strong> Simulated in this demo.</p></div>
            ) : (
              <>
                <div className="row">
                  <button className="btn primary" disabled={!!busy || !reply.trim()} onClick={act("approve", () => api(`/api/runs/${run.id}`, { json: { action: "approve", reply, slotId } }))}><Send size={18} aria-hidden />{busy === "approve" ? "Sending…" : slot ? "Approve and book" : "Approve reply"}</button>
                  <button className="btn quiet" onClick={() => setEditing(!editing)}>{editing ? "Done editing" : "Edit"}</button>
                  <button className="btn quiet" disabled={!!busy} onClick={act("approve", () => api(`/api/runs/${run.id}`, { json: { action: "dismiss" } }))}>Dismiss</button>
                </div>
                <details className="more" open={run.checks.some((k) => k.status === "flag")}><summary>Checks on the draft: {run.checks.filter((k) => k.status !== "flag").length} of {run.checks.length} passed</summary><Checks checks={run.checks} /></details>
              </>
            )}
          </section>
        )}

        <section className="panel history">
          <h2>Service history</h2>
          <table>
            <thead><tr><th>Date</th><th>Record</th><th>Technician</th><th>Technician&rsquo;s note</th></tr></thead>
            <tbody>
              {visits.map((v) => (
                <tr key={v.id} id={v.id} className={source?.id === v.id ? "hit" : ""}>
                  <td>{fmtDate(v.date, { month: "short", day: "numeric" })}</td><td>{v.id}</td><td>{v.technician}</td>
                  <td><Quoted text={v.transcript} quote={source?.id === v.id ? source.quote : null} />{v.noteId && <span className="chip">New record</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </main>
  );
}
