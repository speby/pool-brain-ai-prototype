// One command for the demo: starts Whisper, builds and starts the app, then checks both.
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import net from "node:net";

const dev = process.argv.includes("--dev");
const PORT = process.env.PORT ?? "3000";
const WHISPER_PORT = "8178";
const MODEL = "models/ggml-large-v3-turbo.bin";
const children = new Set();
let closing = false;

const inUse = (port) => new Promise((r) => {
  const s = net.connect({ port: Number(port), host: "127.0.0.1" });
  s.on("connect", () => { s.destroy(); r(true); }).on("error", () => r(false));
});
const until = async (fn, ms) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await fn().catch(() => false)) return true;
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
};
function run(cmd, args, opts = {}) {
  const p = spawn(cmd, args, { stdio: "inherit", env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" }, ...opts });
  children.add(p);
  p.on("error", (e) => console.error(`Couldn't start ${cmd}: ${e.message}`));
  p.on("exit", () => children.delete(p));
  return p;
}
function stop(code = 0) {
  if (closing) return;
  closing = true;
  for (const c of children) c.kill("SIGTERM");
  setTimeout(() => process.exit(code), 300);
}
process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());

if (await inUse(PORT)) {
  console.error(`Port ${PORT} is in use. Close the other copy, or run with PORT=3001.`);
  process.exit(1);
}

function whisper() {
  const p = run("whisper-server", ["-m", MODEL, "--host", "127.0.0.1", "--port", WHISPER_PORT, "-l", "en"], { stdio: "ignore" });
  p.on("exit", () => { if (!closing) { console.error("Whisper stopped. Restarting it."); setTimeout(whisper, 1000); } });
}
if (!existsSync(MODEL)) console.warn("No speech model. Run `npm run setup`. Typed and sample notes still work.");
else if (await inUse(WHISPER_PORT)) console.log("Using the Whisper server that's already running.");
else whisper();

const next = "node_modules/.bin/next";
if (!dev && spawnSync(next, ["build"], { stdio: "inherit", env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" } }).status !== 0) stop(1);
else {
  run(next, [dev ? "dev" : "start", "-p", PORT, "-H", "127.0.0.1"]).on("exit", (c) => stop(c ?? 0));
  const url = `http://127.0.0.1:${PORT}`;
  if (await until(async () => (await fetch(`${url}/api/state`)).ok, 60_000)) {
    if (existsSync(MODEL)) await until(async () => (await fetch(`http://127.0.0.1:${WHISPER_PORT}`)).ok, 60_000);
    const h = await (await fetch(`${url}/api/health`)).json();
    console.log(`\n  Open       http://localhost:${PORT}\n  Whisper    ${h.whisper ? "ready" : "NOT READY"}\n  Claude key ${h.key ? "set (test it with: npm run check:live)" : "NOT SET. Add it to .env.local and restart. Scripted inputs use saved results until then."}\n`);
  }
}
