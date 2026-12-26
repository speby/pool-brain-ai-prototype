import type { ClaudeLlm } from "./claude";
import { createClaude } from "./claude";

/**
 * The only door to the model. To move to Amazon Bedrock, build the same object
 * around the Bedrock client from @anthropic-ai/bedrock-sdk and return it here.
 */
export type Llm = ClaudeLlm;
let instance: Llm | null = null;
export const getLlm = (): Llm => (instance ??= createClaude());
export { LlmError } from "./errors";
