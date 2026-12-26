"use client";
import { useState } from "react";
import { Checks, SavedTag } from "@/components/bits";
import { seconds, useDb } from "@/lib/client";
import type { AgentRun, Note } from "@/lib/types";

type Part = { name: string; by: "device" | "ai" | "code" | "person"; note: string };
const FLOWS: { title: string; parts: Part[] }[] = [
  { title: "Technician note", parts: [
    { name: "Capture", by: "device", note: "Recording is stored in the browser first, online or not" },
    { name: "Transcribe", by: "ai", note: "Whisper on this laptop. No audio leaves it" },
    { name: "Structure", by: "ai", note: "Claude fills a fixed schema with a quote for each item" },
    { name: "Check", by: "code", note: "Quotes, numbers, dates and chemistry checked in code" },
    { name: "Confirm", by: "person", note: "Technician edits and approves. Only then is it history" },
  ] },
  { title: "Homeowner question", parts: [
    { name: "Message", by: "device", note: "Treated as data, never as instructions" },
    { name: "Look up", by: "ai", note: "Claude reads one customer's records through four tools" },
    { name: "Draft", by: "ai", note: "Findings with quotes, a reply and a suggested visit" },
    { name: "Check", by: "code", note: "Citations, certainty, promises and chemical advice" },
    { name: "Approve", by: "person", note: "Only this click can send or book" },
  ] },
];
const BY = { device: "App", ai: "AI model", code: "Plain code", person: "Person" };
const Json = ({ value }: { value: unknown }) => <pre tabIndex={0}>{JSON.stringify(value, null, 2)}</pre>;
const compact = (o: object) => Object.fromEntries(Object.entries(o).filter(([, v]) => !Array.isArray(v) || v.length));

export default function How() {
  const { db } = useDb();
  const [pick, setPick] = useState<string | null>(null);
  if (!db) return <main className="how"><p className="loading">Loading…</p></main>;
  const name = (id: string) => db.customers.find((c) => c.id === id)?.name ?? "";
  const traces: ({ kind: "note"; t: Note } | { kind: "agent"; t: AgentRun })[] = [
    ...db.notes.map((t) => ({ kind: "note" as const, t })), ...db.runs.map((t) => ({ kind: "agent" as const, t })),
  ].sort((a, b) => b.t.createdAt - a.t.createdAt);
  const cur = traces.find((x) => x.t.id === pick) ?? traces[0];

  return (
    <main className="how">
      <h1>How it works</h1>
      <div className="flows">
        {FLOWS.map((f) => (
          <section key={f.title}><h2>{f.title}</h2><ol className="flow">{f.parts.map((p) => <li key={p.name} className={p.by}><span>{BY[p.by]}</span><strong>{p.name}</strong><p>{p.note}</p></li>)}</ol></section>
        ))}
      </div>
      <h2 className="trace-title">What happened in this demo</h2>
      {!cur ? <div className="panel empty"><p>No runs yet. Record a note in the Technician view, and its full trace appears here.</p></div> : (
        <div className="trace">
          <div className="trace-list" role="group" aria-label="Runs">
            {traces.map(({ kind, t }) => (
              <button key={t.id} aria-pressed={t.id === cur.t.id} className={kind} onClick={() => setPick(t.id)}><strong>{kind === "note" ? "Technician note" : "Office agent"}</strong><span>{name(t.customerId)}</span></button>
            ))}
          </div>
          <div className="trace-body">
            <dl className="stats">
              {cur.kind === "note" && cur.t.timings.transcribeMs !== undefined && <div><dt>Transcribe</dt><dd>{seconds(cur.t.timings.transcribeMs)}</dd></div>}
              <div><dt>{cur.kind === "note" ? "Structure" : "Agent, start to finish"}</dt><dd>{seconds(cur.kind === "note" ? cur.t.timings.structureMs : cur.t.ms)}</dd></div>
              <div><dt>Model</dt><dd>{cur.t.source === "saved" ? <SavedTag source="saved" reason={cur.t.sourceReason} /> : cur.t.llm.model}</dd></div>
              {cur.t.source === "live" && <div><dt>Tokens in / out</dt><dd>{cur.t.llm.inputTokens?.toLocaleString("en-US")} / {cur.t.llm.outputTokens?.toLocaleString("en-US")}</dd></div>}
              {cur.t.source === "saved" && <div><dt>Why saved</dt><dd>{cur.t.sourceReason}</dd></div>}
            </dl>
            <div className="trace-grid">
              {cur.kind === "note" ? (
                <>
                  <section className="panel"><h3>Raw transcript</h3><p className="reply">{cur.t.transcript}</p>{cur.t.heard && <p className="hint">Actually heard: &ldquo;{cur.t.heard}&rdquo;</p>}</section>
                  <section className="panel"><h3>Guardrail results</h3><Checks checks={cur.t.checks} /></section>
                  <section className="panel full"><h3>Structured output</h3><Json value={compact(cur.t.raw)} /></section>
                </>
              ) : (
                <>
                  <section className="panel"><h3>Tool calls</h3><ol className="tools">{cur.t.toolCalls.map((c, i) => <li key={i}><details><summary><code>{c.name}</code>{!c.ok && <span className="chip strong">Refused</span>}</summary><Json value={{ input: c.input, output: c.output }} /></details></li>)}</ol></section>
                  <section className="panel"><h3>Guardrail results</h3><Checks checks={cur.t.checks} /></section>
                  <section className="panel full"><h3>Structured output</h3><Json value={cur.t.reply} /></section>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
