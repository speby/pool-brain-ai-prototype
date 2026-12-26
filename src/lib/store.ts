import fs from "node:fs";
import path from "node:path";
import { seed } from "./seed";
import type { Db } from "./types";

const FILE = process.env.DEMO_DB_FILE ?? path.join(/*turbopackIgnore: true*/ process.cwd(), "data", "runtime", "db.json");

export function readDb(): Db {
  try {
    return JSON.parse(fs.readFileSync(FILE, "utf8")) as Db;
  } catch {
    return resetDb();
  }
}

function writeDb(db: Db) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  const tmp = `${FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, FILE);
}

/** Read, change and write in one synchronous step, so requests can't interleave. */
export function update<T>(fn: (db: Db) => T): T {
  const db = readDb();
  const out = fn(db);
  writeDb(db);
  return out;
}

export class StaleError extends Error {}
/** Like update, but refuses if the demo was reset since `epoch` was read. */
export const updateIfCurrent = <T>(epoch: string, fn: (db: Db) => T): T =>
  update((db) => {
    if (db.epoch !== epoch) throw new StaleError();
    return fn(db);
  });

export function resetDb(): Db {
  const db = seed();
  writeDb(db);
  return db;
}
