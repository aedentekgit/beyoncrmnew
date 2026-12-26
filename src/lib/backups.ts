import "server-only";
import fs from "node:fs";
import path from "node:path";
import { DATA_DIR, DB_FILE, now, read, replaceDatabase } from "./db";
import { backupName, backupsToPrune, isBackupName, MANUAL_KEEP, manualToPrune } from "./jobs-core";
import { parseDatabase } from "./saas-core";

/** Copies of the data file in DATA_DIR/backups. Uploaded files are not part of them. */
export const BACKUP_DIR = path.join(DATA_DIR, "backups");
const KEEP_DAILY = Number(process.env.BEYONCRM_BACKUP_KEEP) || 14;

function copyTo(name: string) {
  const text = fs.readFileSync(DB_FILE, "utf8");
  parseDatabase(text); // never keep a broken copy, or let one push out a good one
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const dest = path.join(BACKUP_DIR, name);
  fs.writeFileSync(`${dest}.tmp`, text, { mode: 0o600 });
  fs.renameSync(`${dest}.tmp`, dest);
  return name;
}

const stamp = () => now().replace(/[:.]/g, "-").toLowerCase();
const remove = (names: string[]) => { for (const n of names) fs.rmSync(path.join(BACKUP_DIR, n), { force: true }); };

/** One copy per day, keeping the newest KEEP_DAILY. Called by the hourly jobs. */
export function dailyBackup() {
  if (!fs.existsSync(DB_FILE)) return;
  if (!fs.existsSync(path.join(BACKUP_DIR, backupName()))) copyTo(backupName());
  remove(backupsToPrune(fs.readdirSync(BACKUP_DIR), KEEP_DAILY));
}

/** A copy made right now by an admin, or automatically before a restore. */
export function backupNow(kind: "manual" | "before-restore" = "manual") {
  read(); // refuses when the data file can't be read
  const name = copyTo(`beyoncrm-${kind}-${stamp()}.json`);
  remove(manualToPrune(fs.readdirSync(BACKUP_DIR), MANUAL_KEEP));
  return name;
}

export interface BackupInfo { name: string; at: string; bytes: number; kind: "Daily" | "Made by hand" | "Before a restore" }

export function listBackups(): BackupInfo[] {
  let names: string[] = [];
  try { names = fs.readdirSync(BACKUP_DIR); } catch {}
  return names.filter(isBackupName).map((name): BackupInfo => {
    const s = fs.statSync(path.join(BACKUP_DIR, name));
    return { name, at: s.mtime.toISOString(), bytes: s.size, kind: name.includes("-manual-") ? "Made by hand" : name.includes("-before-restore-") ? "Before a restore" : "Daily" };
  }).sort((a, b) => b.at.localeCompare(a.at));
}

/** The text of one backup. Only names that listBackups() could return are ever opened. */
export function readBackup(name: string): string | null {
  if (!isBackupName(name)) return null;
  try { return fs.readFileSync(path.join(BACKUP_DIR, name), "utf8"); } catch { return null; }
}

/**
 * Puts a backup back. Today's data is copied first. API keys saved in the dashboard stay as they are
 * now, and everyone signs in again, because a session ended since then must not come back to life.
 */
export async function restoreBackup(name: string): Promise<{ safetyCopy: string }> {
  const text = readBackup(name);
  if (!text) throw new Error("That backup no longer exists.");
  const data = parseDatabase(text);
  const safetyCopy = backupNow("before-restore");
  await replaceDatabase({ ...data, settings: read().settings, sessions: [], tokens: [] });
  return { safetyCopy };
}
