import "server-only";
import { crmHref, crmLocale, crmsFor, listRecords, liveSchema, recordTitle, userLocale } from "./crm";
import { read } from "./db";
import { formatDayShort, todayIn } from "./format";
import { isOnline } from "./plans";
import type { Crm, User } from "./types";

export interface TodayItem { id: string; kind: "task" | "late" | "new" | "publish" | "offline" | "card" | "email"; title: string; sub: string; href: string; newTab?: boolean }

/** Whether this person could open the CRM from here right now. Home must not show what the CRM itself would refuse. */
function reachable(crm: Crm, user: User): boolean {
  if (crm.ownerId === user.id) return !crm.suspended;
  return isOnline(crm) && !crm.suspended && (!crm.security.requireMfa || user.mfaEnabled) && crm.security.ipAllowlist.length === 0;
}

/** What deserves this person's attention across all their CRMs: things to fix, tasks that are due, and new records. */
export function todayFor(user: User): TodayItem[] {
  if (user.superAdmin) return [];
  const db = read(), me = user.email.toLowerCase(), dayAgo = new Date(Date.now() - 864e5).toISOString();
  const fix: TodayItem[] = [], tasks: (TodayItem & { due: string })[] = [], fresh: TodayItem[] = [];
  if (user.emailVerified === false) fix.push({ id: "email", kind: "email", title: "Confirm your email", sub: "Needed before you can join a teammate's CRM", href: "/app/settings" });

  for (const crm of crmsFor(user)) {
    const mine = crm.ownerId === user.id, manage = crmHref(crm, user).startsWith("/app/");
    if (mine && crm.billing?.status === "past_due") fix.push({ id: `card-${crm.id}`, kind: "card", title: "Your card was declined", sub: `${crm.name}. Update it to keep your plan`, href: `/app/crm/${crm.id}/billing` });
    if (mine && !crm.suspended && crm.status === "live" && !isOnline(crm)) fix.push({ id: `off-${crm.id}`, kind: "offline", title: `${crm.name} is offline`, sub: "Pick a plan to bring it back for your team", href: `/app/crm/${crm.id}/billing?need=publish` });
    if (!reachable(crm, user)) continue;

    const mods = liveSchema(crm).modules, today = todayIn(crmLocale(crm).timeZone), fmt = userLocale(user).dateFormat;
    for (const t of db.activities[crm.id] ?? []) {
      if (t.kind !== "task" || t.done || t.assignee !== me) continue;
      const m = mods.find((x) => x.key === t.module), r = m && listRecords(crm.id, m.key).find((x) => x.id === t.recordId);
      if (!m || !r) continue;
      const late = !!t.due && t.due < today;
      const when = !t.due ? "No date" : late ? `Overdue since ${formatDayShort(t.due, fmt)}` : t.due === today ? "Due today" : `Due ${formatDayShort(t.due, fmt)}`;
      tasks.push({ id: t.id, kind: late ? "late" : "task", title: t.body, sub: `${when}. ${recordTitle(crm, m, r)}, ${crm.name}`, href: `/s/${crm.slug}/m/${m.key}/${r.id}`, newTab: true, due: t.due ?? "9999" });
    }
    for (const m of mods) {
      const n = listRecords(crm.id, m.key).filter((r) => r.createdAt > dayAgo && r.createdBy.toLowerCase() !== me).length;
      if (n) fresh.push({ id: `new-${crm.id}-${m.key}`, kind: "new", title: `${n} new ${(n === 1 ? m.singular : m.name).toLowerCase()}`, sub: `${crm.name}, in the last day`, href: `/s/${crm.slug}/m/${m.key}`, newTab: true });
    }
    if (manage && crm.status !== "live") fresh.push({ id: `pub-${crm.id}`, kind: "publish", title: `Finish ${crm.name}`, sub: "Not published yet, so your team can't use it", href: `/build/${crm.id}` });
  }
  return [...fix, ...tasks.sort((a, b) => a.due.localeCompare(b.due)), ...fresh];
}

/** "Good morning", but only when we know this person's time zone. */
export function greeting(user: User): string {
  const first = user.name.split(" ")[0], tz = user.prefs?.timeZone;
  if (!tz) return `Hello, ${first}`;
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: userLocale(user).timeZone }).format(new Date()));
  return `Good ${h < 12 ? "morning" : h < 17 ? "afternoon" : "evening"}, ${first}`;
}
