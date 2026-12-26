"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { RotateCcw, Waves } from "lucide-react";
import { useRef, useState } from "react";
import { api, OFFLINE_KEY } from "@/lib/client";
import { queue } from "@/lib/queue";
import { COMPANY } from "@/lib/seed";

const TABS = [["/", "Technician"], ["/office", "Office"], ["/how", "How it works"]] as const;

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");

  async function reset() {
    try {
      await queue.clear();
      localStorage.removeItem(OFFLINE_KEY);
      await api("/api/reset", { method: "POST" });
      window.location.assign("/");
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <>
      <header className="top">
        <div className="brand"><span className="brand-mark"><Waves size={20} aria-hidden /></span>{COMPANY}</div>
        <nav aria-label="Views">
          {TABS.map(([href, label]) => (
            <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{label}</Link>
          ))}
        </nav>
        <div className="top-end">
          <span className="demo-tag" title="Customers, history and the offline switch are simulated. Transcription, structuring, the agent and approvals are real.">Demo data</span>
          <button className="btn quiet" onClick={() => dialog.current?.showModal()}><RotateCcw size={16} aria-hidden />Reset demo</button>
        </div>
      </header>
      {children}
      <dialog ref={dialog} className="dialog" aria-labelledby="reset-title">
        <h2 id="reset-title">Reset the demo?</h2>
        <p>This clears all notes, replies, bookings and queued recordings.</p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="row end">
          <button className="btn quiet" onClick={() => dialog.current?.close()}>Cancel</button>
          <button className="btn primary" onClick={reset}>Reset demo</button>
        </div>
      </dialog>
    </>
  );
}
