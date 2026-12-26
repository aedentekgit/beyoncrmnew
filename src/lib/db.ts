import "server-only";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { parseDatabase } from "./saas-core";
import type { Database } from "./types";

/**
 * Storage layer.
 *
 * v0.1 keeps everything in one JSON file with atomic writes, so the app runs with
 * zero infrastructure. Every read and write goes through `read()` / `mutate()`,
 * which is the seam where a Postgres adapter (schema per tenant, see docs/ARCHITECTURE.md)
 * replaces this file without touching pages or actions.
 */
export const DATA_DIR = process.env.BEYONCRM_DATA_DIR || path.join(process.cwd(), "data");
export const DB_FILE = path.join(DATA_DIR, "beyoncrm.json");

const empty = (): Database => ({ users: [], sessions: [], crms: [], records: {}, audit: [], tokens: [], activities: {}, files: [], notifications: [], views: [], settings: {}, throttle: {}, automations: {}, queue: [] });

/** Uploaded files live next to the data file, one folder per CRM. */
export const FILES_DIR = path.join(DATA_DIR, "files");

// Next.js can load this module more than once (pages, route handlers and server actions
// live in separate bundles), so the cache and write queue are process-global, and a cache
// is re-read whenever the file changed on disk.
const g = globalThis as unknown as { __bcrm?: { cache: Database | null; mtime: number; checkedAt: number; queue: Promise<unknown> } };
const state = (g.__bcrm ??= { cache: null, mtime: 0, checkedAt: 0, queue: Promise.resolve() });

/**
 * One page render calls read() hundreds of times (every list, title and lookup). Checking the file
 * on disk each time is wasted work, so reads reuse the cache for 250 ms; writes always check.
 */
const RECHECK_MS = 250;

function load(fresh = false): Database {
  if (!fresh && state.cache && Date.now() - state.checkedAt < RECHECK_MS) return state.cache;
  state.checkedAt = Date.now();
  let mtime = 0;
  try {
    mtime = fs.statSync(DB_FILE).mtimeMs;
  } catch (e) {
    // Only a file that really isn't there means "new installation". Any other error must not look like one.
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw unreadable(e);
    state.cache ??= empty();
    state.mtime = 0;
    return state.cache;
  }
  if (state.cache && mtime === state.mtime) return state.cache;
  try {
    state.cache = { ...empty(), ...parseDatabase(fs.readFileSync(DB_FILE, "utf8")) } as Database;
  } catch (e) {
    // Never fall back to an empty database: the next save would overwrite every customer's data.
    throw unreadable(e);
  }
  state.mtime = mtime;
  return state.cache;
}

function unreadable(e: unknown) {
  state.checkedAt = 0;
  console.error(`[db] ${DB_FILE} can't be read, so nothing was changed. Put back a copy from ${path.join(DATA_DIR, "backups")}.`, e);
  return new Error("The data file can't be read. Nothing was changed.");
}

/** Writes a temporary file, flushes it to disk, then swaps it in, so a crash never leaves half a file. */
function persist(db: Database) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${DB_FILE}.${process.pid}.tmp`;
  const text = JSON.stringify(db);
  const fd = fs.openSync(tmp, "w", 0o600);
  try {
    fs.writeFileSync(fd, text);
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  fs.renameSync(tmp, DB_FILE);
  state.mtime = fs.statSync(DB_FILE).mtimeMs;
}

export function read(): Database {
  return load();
}

/** Serialised read-modify-write. */
export function mutate<T>(fn: (db: Database) => T): Promise<T> {
  const run = state.queue.then(() => {
    const db = load(true);
    try {
      const result = fn(db);
      persist(db);
      return result;
    } catch (e) {
      // The change failed or couldn't be saved: drop the half-changed copy and re-read the saved file.
      state.cache = null;
      state.mtime = 0;
      state.checkedAt = 0;
      throw e;
    }
  });
  state.queue = run.catch(() => undefined);
  return run;
}

/** Replaces everything at once, in line with other saves. Used to restore a backup. */
export function replaceDatabase(data: Partial<Database>): Promise<void> {
  const run = state.queue.then(() => {
    const db = { ...empty(), ...data };
    persist(db);
    state.cache = db;
    state.checkedAt = Date.now();
  });
  state.queue = run.catch(() => undefined);
  return run;
}

export function id(prefix = ""): string {
  return prefix + crypto.randomBytes(9).toString("base64url");
}

export const now = () => new Date().toISOString();
