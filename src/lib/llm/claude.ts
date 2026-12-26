import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";
import { LlmError } from "./errors";

const MODEL = process.env.CLAUDE_MODEL ?? "claude-sonnet-5-6";

type Request = {
  system: string;
  messages: Anthropic.MessageParam[];
  schema: z.ZodType;
  tools?: Anthropic.Tool[];
  effort: "low" | "medium";
  signal: AbortSignal;
};

export interface ClaudeLlm {
  provider: string;
  model: string;
  /** One request. The caller owns any tool loop. */
  send(req: Request): Promise<Anthropic.Message>;
}

export function toLlmError(e: unknown): LlmError {
  if (e instanceof LlmError) return e;
  const detail = e instanceof Error ? e.message : String(e);
  if (e instanceof Anthropic.APIUserAbortError || e instanceof Anthropic.APIConnectionTimeoutError) return new LlmError("timeout", detail);
  if (e instanceof Anthropic.APIConnectionError) return new LlmError("network", detail);
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return new LlmError("auth", detail);
  if (e instanceof Anthropic.RateLimitError || e instanceof Anthropic.InternalServerError) return new LlmError("busy", detail);
  return new LlmError("other", detail);
}

/** Reads the final JSON reply and validates it. Throws instead of returning anything partial. */
export function readJson<T>(res: Anthropic.Message, schema: z.ZodType<T>): T {
  if (res.stop_reason === "refusal") throw new LlmError("declined");
  if (res.stop_reason !== "end_turn") throw new LlmError("bad_output", `stop_reason ${res.stop_reason}`);
  const text = res.content.filter((b) => b.type === "text").at(-1)?.text ?? "";
  try {
    return schema.parse(JSON.parse(text));
  } catch (e) {
    throw new LlmError("bad_output", e instanceof Error ? e.message : "");
  }
}

export function createClaude(): ClaudeLlm {
  return {
    provider: "Anthropic API",
    model: MODEL,
    async send({ system, messages, schema, tools, effort, signal }) {
      if (!process.env.ANTHROPIC_API_KEY) throw new LlmError("no_key");
      try {
        const client = new Anthropic({ maxRetries: 1 });
        return await client.messages.create(
          { model: MODEL, max_tokens: 8000, system, messages, tools, output_config: { effort, format: zodOutputFormat(schema) } },
          { signal },
        );
      } catch (e) {
        throw toLlmError(e);
      }
    },
  };
}
