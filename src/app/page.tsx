"use client";
import { ArrowLeft, ChevronRight, CircleCheck, CloudOff, Keyboard, Mic, Play, RefreshCw, Square, Trash2, Wifi, WifiOff } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Checks, Pill, SavedTag } from "@/components/bits";
import { ItemFacts, KIND, Review } from "@/components/Review";
import { api, OFFLINE_KEY, seconds, useDb } from "@/lib/client";
import { fmtDate, TECH_TODAY } from "@/lib/clock";
import { queue, type QueuedNote } from "@/lib/queue";
import type { ReviewItem } from "@/lib/schema";
import { NOTE_1, NOTE_2, NOTE_UNCLEAR } from "@/lib/scripted";
import type { Note } from "@/lib/types";
import { useRecorder } from "@/lib/useRecorder";

const SAMPLES: Record<string, string> = { s2: NOTE_1, s3: NOTE_2, s4: NOTE_UNCLEAR };
type Stage = { id: string; step: "transcribe" | "structure" } | null;

export default function Technician() {
  const { db, refresh } = useDb();
  const [stopId, setStopId] = useState<string | null>(null);
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, ReviewItem[]>>({});
  const [offline, setOffline] = useState<boolean | null>(null);
  const [pending, setPending] = useState<QueuedNote[]>([]);
  const [stage, setStage] = useState<Stage>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const working = useRef(false);
  const offlineRef = useRef(true);
  const watching = useRef<string | null>(null);

  const reload = useCallback(async () => setPending(await queue.all()), []);

  /** Works through the queue one note at a time. A note leaves the queue only after the server has it. */
  const drain = useCallback(async (retryId?: string) => {
    if (working.current) return;
    working.current = true;
    const tried = new Set<string>();
    try {
      for (;;) {
        if (offlineRef.current) break;
        const next = (await queue.all()).find((n) => !tried.has(n.id) && (!n.error || n.id === retryId));
        if (!next) break;
        tried.add(next.id);
        let n: QueuedNote = { ...next, error: undefined };
        try {
          if (!n.text && n.audio) {
            setStage({ id: n.id, step: "transcribe" });
            const t = await api<{ text: string; ms: number }>("/api/transcribe", { method: "POST", body: n.audio });
            n = { ...n, text: t.text, transcribeMs: t.ms };
            await queue.put(n);
          }
          setStage({ id: n.id, step: "structure" });
          await api<Note>("/api/notes", {
            json: { id: n.id, stopId: n.stopId, transcript: n.text, input: n.input, capturedOffline: n.capturedOffline, createdAt: n.createdAt, transcribeMs: n.transcribeMs },
          });
          await queue.remove(n.id);
          await refresh();
          if (watching.current === n.id) {
            watching.current = null;
            setReviewId(n.id);
          }
        } catch (e) {
          await queue.put({ ...n, error: (e as Error).message });
        }
        await reload();
      }
    } finally {
      working.current = false;
      setStage(null);
    }
  }, [refresh, reload]);

  useEffect(() => {
    const off = localStorage.getItem(OFFLINE_KEY) === "1";
    offlineRef.current = off;
    setOffline(off);
    reload().then(() => drain());
  }, [drain, reload]);

  function toggleSignal() {
    const next = !offline;
    offlineRef.current = next;
    setOffline(next);
    if (next) localStorage.setItem(OFFLINE_KEY, "1");
    else localStorage.removeItem(OFFLINE_KEY);
    if (!next) drain();
  }

  async function capture(input: QueuedNote["input"], body: { audio?: Blob; text?: string }) {
    if (!stopId) return;
    const n: QueuedNote = { id: crypto.randomUUID(), stopId, input, capturedOffline: offlineRef.current, createdAt: Date.now(), ...body };
    if (!n.capturedOffline) watching.current = n.id;
    await queue.put(n);
    await reload();
    drain();
  }

  if (!db || offline === null) return <main className="tech"><div className="phone"><p className="loading">Loading route…</p></div></main>;

  const customer = (id: string) => db.customers.find((c) => c.id === id)!;
  const stop = db.stops.find((s) => s.id === stopId);
  const review = db.notes.find((n) => n.id === reviewId && n.status === "review");
  const toReview = db.notes.filter((n) => n.status === "review");
  const stopName = (id: string) => customer(db.stops.find((s) => s.id === id)!.customerId).name;
  const items = review ? (drafts[review.id] ?? review.items) : [];
  const latest = db.notes.at(-1);

  async function confirm() {
    if (!review) return;
    setSaving(true);
    setSaveError(null);
    try {
      await api(`/api/notes/${review.id}`, { json: { items } });
      await refresh();
      setStopId(review.stopId);
      setReviewId(null);
    } catch (e) {
      setSaveError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  async function discard() {
    if (!review) return;
    setSaveError(null);
    try {
      await api(`/api/notes/${review.id}`, { method: "DELETE" });
      await refresh();
      setReviewId(null);
    } catch (e) {
      setSaveError((e as Error).message);
    }
  }

  return (
    <main className="tech">
      <section className="phone" aria-label="Technician phone">
        <div className={`signal ${offline ? "off" : ""}`}>
          <span>{offline ? <WifiOff size={16} aria-hidden /> : <Wifi size={16} aria-hidden />}{offline ? "No signal" : "Online"}</span>
          <button role="switch" aria-checked={!offline} aria-label="Signal (simulated)" className="switch" onClick={toggleSignal}><i /></button>
        </div>

        {review ? (
          <>
            <div className="bar"><button className="icon" aria-label="Back" onClick={() => { setReviewId(null); setSaveError(null); }}><ArrowLeft /></button><div><strong>{customer(review.customerId).name}</strong><span>Draft, not saved yet</span></div></div>
            <Review key={review.id} note={review} items={items} setItems={(i) => setDrafts({ ...drafts, [review.id]: i })} offline={offline} busy={saving} error={saveError} onConfirm={confirm} onDiscard={discard} />
          </>
        ) : stop ? (
          <StopView
            key={stop.id}
            customer={customer(stop.customerId)}
            time={stop.time}
            done={stop.done}
            sample={SAMPLES[stop.id]}
            offline={offline}
            notes={db.notes.filter((n) => n.stopId === stop.id)}
            queued={pending.filter((n) => n.stopId === stop.id)}
            stage={stage}
            onBack={() => { watching.current = null; setStopId(null); }}
            onReview={setReviewId}
            onCapture={capture}
            onRetry={(id) => { watching.current = id; drain(id); }}
            onDrop={async (id) => { await queue.remove(id); reload(); }}
          />
        ) : (
          <>
            <div className="bar home"><div><strong>Today&rsquo;s route</strong><span>{fmtDate(TECH_TODAY, { weekday: "long", month: "long", day: "numeric" })}</span></div></div>
            <div className="scroll">
              <div className="counts">
                <div><b className="n blue">{db.stops.filter((s) => s.type === "Route").length}</b>Route stops</div>
                <div><b className="n orange">{db.stops.filter((s) => s.type === "Job").length}</b>Jobs</div>
              </div>
              {pending.length > 0 && (
                <div className="group" aria-live="polite">
                  <h2>Waiting to process <b>{pending.length}</b></h2>
                  {pending.map((n) => (
                    <button key={n.id} className="line queued" onClick={() => setStopId(n.stopId)}>
                      <CloudOff size={20} aria-hidden /><span><strong>{stopName(n.stopId)}</strong><small>{n.error ?? (stage?.id === n.id ? STEP[stage.step] : offline ? "Saved on this phone" : "Up next")}</small></span><ChevronRight aria-hidden />
                    </button>
                  ))}
                </div>
              )}
              {toReview.length > 0 && (
                <div className="group">
                  <h2>Needs review <b>{toReview.length}</b></h2>
                  {toReview.map((n) => (
                    <button key={n.id} className="line review" onClick={() => setReviewId(n.id)}>
                      <Mic size={20} aria-hidden /><span><strong>{customer(n.customerId).name}</strong><small>{n.capturedOffline ? "Recorded offline" : "Ready to check"}, {n.items.length} items</small></span><ChevronRight aria-hidden />
                    </button>
                  ))}
                </div>
              )}
              <div className="group">
                <h2>Stops</h2>
                {db.stops.map((s) => {
                  const c = customer(s.customerId);
                  return (
                    <button key={s.id} className={`line stop ${s.type.toLowerCase()}`} onClick={() => setStopId(s.id)}>
                      <span><strong>{c.name}</strong><small>{s.time}, {c.address}</small></span>
                      {s.done ? <span className="done"><CircleCheck size={18} aria-hidden />Done</span> : <Pill body={c.body} />}
                      <ChevronRight aria-hidden />
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </section>

      <aside className="behind" aria-label="What the app did">
        <h1>Talk, don&rsquo;t type</h1>
        <p className="lede">The technician talks. The app writes the record, and asks when it isn&rsquo;t sure.</p>
        <ol className="steps">
          <Step on={stage !== null || !!latest} title="Capture" detail={pending.length && offline ? "Saved on the phone until the signal returns" : latest ? (latest.input === "voice" ? "Push to talk" : latest.input === "typed" ? "Typed note" : "Sample note") : "Push to talk, never always listening"} />
          <Step busy={stage?.step === "transcribe"} on={!stage && !!latest} title="Transcribe" detail={!stage && latest ? (latest.timings.transcribeMs !== undefined ? `Whisper on this laptop, ${seconds(latest.timings.transcribeMs)}` : "Skipped, text already there") : "Whisper, on this laptop"} />
          <Step busy={stage?.step === "structure"} on={!stage && !!latest} title="Structure" detail={!stage && latest ? (latest.source === "live" ? `Claude, ${seconds(latest.timings.structureMs)}` : "Saved result") : "Claude fills a fixed schema"} />
          <Step on={!stage && !!latest} flag={!stage && latest?.checks.some((c) => c.status === "flag")} title="Check" detail={!stage && latest ? latest.checks.find((c) => c.id === "quotes")!.detail : "Code matches every item to the technician's words"} />
          <Step on={!stage && latest?.status === "confirmed"} title="Confirm" detail={latest?.status === "confirmed" && !stage ? `Saved to history as ${latest.visitId}` : "Nothing is saved until the technician approves"} />
        </ol>
        {latest && !stage && <div className="panel"><h2>Guardrails on the last note <SavedTag source={latest.source} reason={latest.sourceReason} /></h2><Checks checks={latest.checks} /></div>}
      </aside>
    </main>
  );
}

const STEP = { transcribe: "Transcribing…", structure: "Building the record…" };

const Step = ({ on, busy, flag, title, detail }: { on?: boolean; busy?: boolean; flag?: boolean; title: string; detail: string }) => (
  <li className={busy ? "busy" : flag ? "flag" : on ? "on" : ""}><i aria-hidden /><div><strong>{title}</strong><span>{busy ? "Working…" : detail}</span></div></li>
);

function StopView({ customer: c, time, done, sample, offline, notes, queued, stage, onBack, onReview, onCapture, onRetry, onDrop }: {
  customer: { name: string; address: string; city: string; body: string; plan: string; equipment: string; access: string };
  time: string; done: boolean; sample?: string; offline: boolean; notes: Note[]; queued: QueuedNote[]; stage: Stage;
  onBack: () => void; onReview: (id: string) => void; onCapture: (i: QueuedNote["input"], b: { audio?: Blob; text?: string }) => void; onRetry: (id: string) => void; onDrop: (id: string) => void;
}) {
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const rec = useRecorder((audio) => onCapture("voice", { audio }));
  const active = queued.find((q) => q.id === stage?.id);
  const recording = rec.state === "recording";

  return (
    <>
      <div className="bar"><button className="icon" aria-label="Back to route" onClick={onBack}><ArrowLeft /></button><div><strong>{c.name}</strong><span>{time}, {c.address}</span></div><Pill body={c.body} /></div>
      <div className="scroll">
        {done && <div className="notice green"><CircleCheck size={20} aria-hidden /><p><strong>Stop complete.</strong> The record is in the service history.</p></div>}
        <dl className="stop-info"><div><dt>Plan</dt><dd>{c.plan}</dd></div><div><dt>Equipment</dt><dd>{c.equipment}</dd></div><div><dt>Access</dt><dd>{c.access}</dd></div></dl>

        <div aria-live="polite">
          {queued.map((q) => (
            <div key={q.id} className={`notice ${q.error ? "red" : "blue"}`}>
              {active?.id === q.id ? <span className="spinner" aria-hidden /> : <CloudOff size={20} aria-hidden />}
              <div>
                <p><strong>{active?.id === q.id ? STEP[stage!.step] : q.error ? "Couldn't process this note" : "Note saved on this phone"}</strong><br />{q.error ?? (active?.id === q.id ? (stage!.step === "structure" && q.text ? `“${q.text}”` : "This takes a few seconds.") : offline ? "It will process when the signal returns. Carry on to the next stop." : "Up next.")}</p>
                {q.error && <div className="row"><button className="btn blue" disabled={offline || !!stage} onClick={() => onRetry(q.id)}><RefreshCw size={16} aria-hidden />Try again</button><button className="btn quiet" onClick={() => onDrop(q.id)}><Trash2 size={16} aria-hidden />Discard</button></div>}
              </div>
            </div>
          ))}
        </div>

        {notes.map((n) => n.status === "review" ? (
          <button key={n.id} className="line review" onClick={() => onReview(n.id)}><Mic size={20} aria-hidden /><span><strong>Record ready to check</strong><small>{n.items.length} items</small></span><ChevronRight aria-hidden /></button>
        ) : (
          <div key={n.id} className="group"><h2>Saved record {n.visitId} <SavedTag source={n.source} reason={n.sourceReason} /></h2>
            <ul className="items">{n.items.map((i) => { const k = KIND[i.kind]; return <li key={i.id} className={`item ${k.tone}`}><div className="item-top"><span className="tile"><k.icon size={16} aria-hidden /></span><span className="kind">{k.label}</span></div><p className="item-text">{i.text}</p><ItemFacts item={i} />{i.date && <p className="fact">{fmtDate(i.date)}</p>}</li>; })}</ul>
          </div>
        ))}
      </div>

      <div className="dock talk">
        {rec.error && <p className="error" role="alert">{rec.error}</p>}
        {typing ? (
          <form onSubmit={(e) => { e.preventDefault(); if (text.trim().length > 2) { onCapture("typed", { text: text.trim() }); setText(""); setTyping(false); } }}>
            <textarea autoFocus aria-label="Type a note" placeholder="Type what you'd say" rows={4} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} />
            <div className="row"><button className="btn primary" disabled={text.trim().length < 3}>Use this note</button><button type="button" className="btn quiet" onClick={() => setTyping(false)}>Cancel</button></div>
          </form>
        ) : (
          <>
            <button className={`mic ${recording ? "rec" : ""}`} style={{ "--level": rec.level } as React.CSSProperties} disabled={rec.state === "starting"} onClick={recording ? rec.stop : rec.start} aria-label={recording ? "Finish recording" : "Start recording"}>
              {recording ? <Square size={30} fill="currentColor" /> : <Mic size={36} />}
            </button>
            <p className="mic-label" aria-live="polite">{recording ? `Listening, 0:${String(rec.elapsed).padStart(2, "0")}. Tap to finish` : rec.state === "starting" ? "Opening microphone…" : "Tap to talk"}</p>
            <div className="row center">
              {recording ? <button className="btn quiet" onClick={rec.cancel}>Cancel</button> : (
                <>
                  {sample && <button className="btn quiet" onClick={() => onCapture("sample", { text: sample })}><Play size={16} aria-hidden />Use sample note</button>}
                  <button className="btn quiet" onClick={() => setTyping(true)}><Keyboard size={16} aria-hidden />Type it</button>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
}
