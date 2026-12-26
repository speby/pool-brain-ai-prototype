import { existsSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "vitest/config";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: { include: ["tests/live/*.live.ts"], testTimeout: 60_000, maxConcurrency: 5, silent: false, env: { NOTE_TIMEOUT_MS: "40000" } },
});
