export type LlmFailure = "no_key" | "auth" | "timeout" | "network" | "busy" | "declined" | "bad_output" | "other";

const MESSAGE: Record<LlmFailure, string> = {
  no_key: "No API key is set",
  auth: "The API key was rejected",
  timeout: "The AI took too long",
  network: "Can't reach the AI service",
  busy: "The AI service is busy",
  declined: "The AI declined this request",
  bad_output: "The AI returned an unusable result",
  other: "The AI request failed",
};

export class LlmError extends Error {
  constructor(public kind: LlmFailure, public detail = "") {
    super(MESSAGE[kind]);
  }
}
