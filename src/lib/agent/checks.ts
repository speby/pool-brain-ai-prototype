import { findChemistry } from "../guardrails";
import type { Check } from "../schema";
import { contains } from "../text";
import type { Db, Proposal } from "../types";
import type { AgentReply } from "./schema";

const CERTAIN = /\b(?:is|was|it's|that's)\s+(?:definitely|certainly|clearly|caused by|because of|due to)\b|\bthe (?:cause|reason) (?:is|was)\b|\bturned green because\b/i;
const PROMISE = /\b(?:is|are|you're|been|visit's)\s+(?:booked|scheduled|confirmed)\b|\bwe(?:'ve| have) (?:booked|scheduled|confirmed)\b|\bwe(?:'ll| will) (?:be there|see you)\b/i;
const DIY = /\b(?:add|pour|put in|use)\b[^.]{0,30}\b(?:chlorine|shock|acid|algaecide|clarifier|chemicals?)\b/i;

export function checkReply(reply: AgentReply, proposal: Proposal | null, db: Db, customerId: string): Check[] {
  const cited = reply.findings.map((f) => {
    const v = db.visits.find((x) => x.id === f.record_id && x.customerId === customerId);
    return { id: f.record_id, ok: !!v && contains(v.transcript, f.quote) };
  });
  const bad = cited.filter((c) => !c.ok);
  const certain = reply.reply_draft.match(CERTAIN)?.[0];
  const promise = reply.reply_draft.match(PROMISE)?.[0];
  const chem = findChemistry(reply.reply_draft)[0] ?? reply.reply_draft.match(DIY)?.[0];
  const slot = proposal && db.slots.find((s) => s.id === proposal.slotId);
  return [
    { id: "citations", label: "Every finding cites a real record", status: bad.length || !cited.length ? "flag" : "pass", detail: bad.length ? `Couldn't verify ${bad.map((b) => b.id).join(", ")}.` : cited.length ? `${cited.length} of ${cited.length} quotes found in this customer's records.` : "No records cited." },
    { id: "certainty", label: "Doesn't claim a certain cause", status: certain ? "flag" : "pass", detail: certain ? `Check the wording: "${certain}".` : reply.cause === "documented" ? "Cause is written in the records." : "No overconfident wording found." },
    { id: "chemistry", label: "No chemical advice or readings", status: chem ? "flag" : "pass", detail: chem ? `Remove "${chem}".` : "None in the reply." },
    { id: "promise", label: "Offers a visit, doesn't promise one", status: promise ? "flag" : "pass", detail: promise ? `Check the wording: "${promise}".` : "No booking or arrival promised." },
    { id: "approval", label: "Nothing sent or booked without approval", status: "pass", detail: slot ? "The visit is a suggestion until the office approves it." : "No visit suggested." },
  ];
}
