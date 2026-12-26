import { z } from "zod";

export const AgentReplySchema = z.object({
  findings: z.array(
    z.object({
      statement: z.string().describe("One short, plain sentence for the office."),
      record_id: z.string().describe("The visit ID it came from, such as V-1102."),
      quote: z.string().describe("Exact, contiguous words from that visit's technician note."),
    }),
  ),
  cause: z.enum(["not_explained", "possible", "documented"]).describe("How far the service history explains the homeowner's problem."),
  cause_summary: z.string().describe("One or two sentences for the office on what the history does and doesn't show."),
  reply_draft: z.string().describe("The message to the homeowner."),
});
export type AgentReply = z.infer<typeof AgentReplySchema>;
