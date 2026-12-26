import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export interface Transcriber {
  name: string;
  transcribe(audio: Buffer): Promise<{ text: string; ms: number }>;
  healthy(): Promise<boolean>;
}
export class TranscribeError extends Error {}

const URL_ = process.env.WHISPER_URL ?? "http://127.0.0.1:8178";
const VOCAB = "Pool service technician's note about the filter, pump, bearings, skimmer basket, heater, gate latch and water.";

const run = (args: string[]) =>
  new Promise<void>((resolve, reject) => {
    const p = spawn("ffmpeg", args, { stdio: "ignore" });
    p.on("error", reject);
    p.on("close", (c) => (c === 0 ? resolve() : reject(new Error(`ffmpeg exited ${c}`))));
  });

/** Browser audio (WebM or MP4) to the 16 kHz mono WAV that Whisper expects. */
async function toWav(audio: Buffer) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "note-"));
  try {
    const src = path.join(dir, "in"), out = path.join(dir, "out.wav");
    await writeFile(src, audio);
    await run(["-loglevel", "error", "-y", "-i", src, "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", out]);
    return await readFile(out);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** Loudest 100 ms window, 0 to 1. Whisper invents words when given silence, so we never send it any. */
export function peakLevel(wav: Buffer) {
  const start = wav.indexOf("data") + 8;
  const size = 3200;
  let peak = 0;
  for (let at = start; at + size <= wav.length; at += size) {
    let sum = 0;
    for (let i = at; i < at + size; i += 2) sum += (wav.readInt16LE(i) / 32768) ** 2;
    peak = Math.max(peak, Math.sqrt(sum / (size / 2)));
  }
  return peak;
}

const whisper: Transcriber = {
  name: "Whisper large-v3-turbo, on this laptop",
  async transcribe(audio) {
    const started = Date.now();
    let wav: Buffer;
    try {
      wav = await toWav(audio);
    } catch {
      throw new TranscribeError("Couldn't read that recording. Try again, or type the note.");
    }
    if (peakLevel(wav) < 0.006) throw new TranscribeError("Didn't hear anything. Check the microphone and try again.");
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(wav)], { type: "audio/wav" }), "note.wav");
    form.append("response_format", "json");
    form.append("temperature", "0");
    form.append("prompt", VOCAB);
    let text: string;
    try {
      const res = await fetch(`${URL_}/inference`, { method: "POST", body: form, signal: AbortSignal.timeout(20_000) });
      if (!res.ok) throw new Error(String(res.status));
      text = ((await res.json()) as { text?: string }).text ?? "";
    } catch {
      throw new TranscribeError("Transcription isn't available. Use the sample note or type it.");
    }
    text = text.replace(/\[[^\]]*\]|\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
    if (!text) throw new TranscribeError("Didn't catch any words. Try again, or type the note.");
    return { text, ms: Date.now() - started };
  },
  async healthy() {
    try {
      return (await fetch(URL_, { signal: AbortSignal.timeout(1500) })).ok;
    } catch {
      return false;
    }
  },
};

export const getTranscriber = (): Transcriber => whisper;
