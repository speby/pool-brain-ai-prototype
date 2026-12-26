import { CircleCheck, Info, TriangleAlert } from "lucide-react";
import type { Check, Source } from "@/lib/schema";

export const SavedTag = ({ source, reason }: { source: Source; reason?: string }) =>
  source === "saved" ? <span className="saved-tag" title={reason}>Saved result</span> : null;

const ICON = { pass: CircleCheck, flag: TriangleAlert, info: Info };
export const Checks = ({ checks }: { checks: Check[] }) => (
  <ul className="checks">
    {checks.map((c) => {
      const I = ICON[c.status];
      return (
        <li key={c.id} className={c.status}>
          <I size={18} aria-label={{ pass: "Passed", flag: "Flagged", info: "Note" }[c.status]} />
          <div><strong>{c.label}</strong><span>{c.detail}</span></div>
        </li>
      );
    })}
  </ul>
);

export const Pill = ({ body }: { body: string }) => <span className={`pill ${body.toLowerCase()}`}>{body}</span>;

/** Shows a transcript with one quote marked. */
export function Quoted({ text, quote }: { text: string; quote?: string | null }) {
  const at = quote ? text.toLowerCase().indexOf(quote.toLowerCase().replace(/[.!?]+$/, "")) : -1;
  if (at < 0 || !quote) return <>{text}</>;
  const len = quote.replace(/[.!?]+$/, "").length;
  return <>{text.slice(0, at)}<mark>{text.slice(at, at + len)}</mark>{text.slice(at + len)}</>;
}
