import { bad, errorResponse } from "@/lib/http";
import { getTranscriber } from "@/lib/transcribe";

export async function POST(req: Request) {
  try {
    const audio = Buffer.from(await req.arrayBuffer());
    if (!audio.length || audio.length > 25_000_000) return bad("That recording can't be used.");
    return Response.json(await getTranscriber().transcribe(audio));
  } catch (e) {
    return errorResponse(e);
  }
}
