import { getTranscriber } from "@/lib/transcribe";

export const dynamic = "force-dynamic";
export const GET = async () =>
  Response.json({ key: Boolean(process.env.ANTHROPIC_API_KEY), whisper: await getTranscriber().healthy() });
