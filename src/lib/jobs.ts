import "server-only";
import { dailyBackup } from "./backups";
import { mutate, read } from "./db";
import { notify } from "./notify";
import { applyRetention } from "./retention";
import { runQueue } from "./automations";
import { crmLocale, recordTitle } from "./crm";
import { formatDay, todayIn } from "./format";
import { dueReminders } from "./jobs-core";

/**
 * Background jobs, started once per server process from src/instrumentation.ts:
 * task reminders, data retention for every CRM, and a daily backup of the database file.
 * Set BEYONCRM_JOBS=off to disable them (for example on a second replica).
 */
const HOUR = 3_600_000;

const g = globalThis as unknown as { __bcrmJobs?: boolean };

export function startJobs() {
  if (g.__bcrmJobs || process.env.BEYONCRM_JOBS === "off" || process.env.NEXT_PHASE === "phase-production-build") return;
  g.__bcrmJobs = true;
  const run = () => void runJobs().catch((e) => console.error("[jobs]", e));
  setTimeout(run, 30_000).unref?.();
  setInterval(run, HOUR).unref?.();
  // Delayed automations are checked every minute.
  setInterval(() => void runQueue().catch((e) => console.error("[jobs] queue", e)), 60_000).unref?.();
}

export async function runJobs() {
  try { dailyBackup(); } catch (e) { console.error("[jobs] backup", e); }
  await remindDueTasks();
  for (const crm of read().crms) await applyRetention(crm).catch((e) => console.error("[jobs] retention", crm.id, e));
}

/** Tells assignees about tasks that are due today or overdue, once per due date. */
export async function remindDueTasks() {
  const db = read();
  for (const crm of db.crms) {
    const loc = crmLocale(crm);
    const due = dueReminders(db.activities[crm.id] ?? [], todayIn(loc.timeZone));
    if (!due.length) continue;
    await mutate((w) => {
      for (const t of w.activities[crm.id] ?? []) if (due.some((d) => d.id === t.id)) t.reminded = t.due;
    });
    const schema = crm.published ?? crm.schema;
    for (const t of due) {
      const mod = schema.modules.find((m) => m.key === t.module);
      const rec = mod && db.records[crm.id]?.[mod.key]?.find((r) => r.id === t.recordId);
      if (!mod || !rec) continue;
      const title = recordTitle(crm, mod, rec);
      const when = t.due === todayIn(loc.timeZone) ? "due today" : `overdue since ${formatDay(t.due!, loc.dateFormat)}`;
      const wantsEmail = db.users.find((u) => u.email.toLowerCase() === t.assignee)?.prefs?.emailOnTask !== false;
      await notify(crm, t.assignee!, `Task ${when} on ${title}: ${t.body}`, `/m/${mod.key}/${rec.id}`, wantsEmail ? {
        subject: `Task ${when}: ${t.body.slice(0, 80)}`,
        body: `A task assigned to you in ${crm.name} is ${when}.\n\n${t.body}\n\nOn ${mod.singular.toLowerCase()} "${title}".`,
      } : undefined).catch((e) => console.error("[jobs] reminder", t.id, e));
    }
  }
}
