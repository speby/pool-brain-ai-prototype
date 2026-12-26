import type Anthropic from "@anthropic-ai/sdk";
import type { Llm } from "@/lib/llm";
import type { ServiceRecord } from "@/lib/schema";

export const emptyRecord: ServiceRecord = {
  work_completed: [], work_not_completed: [], equipment_issues: [], parts_needed: [],
  water_observations: [], property_notes: [], follow_ups: [], needs_clarification: [],
};

type Turn = { stop?: string; json?: unknown; text?: string; tools?: { name: string; input: unknown }[] } | Error;

/** Plays back fixed model turns, so tests never touch the network. */
export function fakeLlm(...turns: Turn[]): Llm & { requests: Parameters<Llm["send"]>[0][] } {
  const requests: Parameters<Llm["send"]>[0][] = [];
  return {
    provider: "fake", model: "fake", requests,
    async send(req) {
      requests.push({ ...req, messages: [...req.messages] });
      const t = turns.shift();
      if (!t) throw new Error("no more turns");
      if (t instanceof Error) throw t;
      const content = t.tools
        ? t.tools.map((x, i) => ({ type: "tool_use", id: `t${requests.length}_${i}`, ...x }))
        : [{ type: "text", text: t.text ?? JSON.stringify(t.json) }];
      return { content, stop_reason: t.stop ?? (t.tools ? "tool_use" : "end_turn"), usage: { input_tokens: 1, output_tokens: 1 } } as unknown as Anthropic.Message;
    },
  };
}
