import { LlmError } from "./llm";
import { StaleError } from "./store";
import { TranscribeError } from "./transcribe";
import { ConfirmError } from "./confirm";

export function errorResponse(e: unknown) {
  if (e instanceof StaleError) return Response.json({ error: "The demo was reset." }, { status: 410 });
  if (e instanceof LlmError) return Response.json({ error: `${e.message}. Try again.` }, { status: 502 });
  if (e instanceof TranscribeError) return Response.json({ error: e.message }, { status: 422 });
  if (e instanceof ConfirmError) return Response.json({ error: e.message }, { status: 409 });
  console.error(e);
  return Response.json({ error: "Something went wrong. Try again." }, { status: 500 });
}
export const bad = (error: string, status = 400) => Response.json({ error }, { status });
