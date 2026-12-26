"use client";
import { useCallback, useEffect, useRef, useState } from "react";

const MAX_SECONDS = 60;

/** Push to talk. The microphone opens on tap and is released the moment recording stops. */
export function useRecorder(onDone: (audio: Blob) => void) {
  const [state, setState] = useState<"idle" | "starting" | "recording">("idle");
  const [elapsed, setElapsed] = useState(0);
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const live = useRef<{ rec: MediaRecorder; stop: () => void; cancelled: boolean } | null>(null);
  const done = useRef(onDone);
  done.current = onDone;

  const start = useCallback(async () => {
    if (live.current) return;
    setError(null);
    setState("starting");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (e) {
      setState("idle");
      const name = e instanceof DOMException ? e.name : "";
      setError(name === "NotAllowedError" ? "Microphone access is off. Allow it in the browser, or use the sample note." : "No microphone found. Use the sample note or type it.");
      return;
    }
    const mime = ["audio/webm;codecs=opus", "audio/mp4"].find((m) => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    const chunks: Blob[] = [];
    const audio = new AudioContext();
    const meter = audio.createAnalyser();
    meter.fftSize = 512;
    audio.createMediaStreamSource(stream).connect(meter);
    const buf = new Float32Array(meter.fftSize);
    const began = Date.now();
    const timer = setInterval(() => {
      meter.getFloatTimeDomainData(buf);
      setLevel(Math.min(1, Math.sqrt(buf.reduce((s, x) => s + x * x, 0) / buf.length) * 8));
      const s = (Date.now() - began) / 1000;
      setElapsed(Math.floor(s));
      if (s >= MAX_SECONDS) stop();
    }, 80);
    const stop = () => rec.state !== "inactive" && rec.stop();
    const session = { rec, stop, cancelled: false };
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstart = () => setState("recording");
    rec.onstop = () => {
      clearInterval(timer);
      stream.getTracks().forEach((t) => t.stop());
      audio.close();
      live.current = null;
      setState("idle");
      setLevel(0);
      setElapsed(0);
      if (session.cancelled) return;
      if (Date.now() - began < 700) setError("That was too short. Tap, talk, then tap again to finish.");
      else done.current(new Blob(chunks, { type: rec.mimeType }));
    };
    live.current = session;
    rec.start(250);
  }, []);

  const stop = useCallback(() => live.current?.stop(), []);
  const cancel = useCallback(() => {
    if (live.current) {
      live.current.cancelled = true;
      live.current.stop();
    }
  }, []);
  useEffect(() => cancel, [cancel]);
  return { state, elapsed, level, error, start, stop, cancel };
}
