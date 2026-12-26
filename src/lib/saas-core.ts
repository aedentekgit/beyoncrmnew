import type { AuditEvent, Crm, Database, Member, PlanId, User } from "./types";

/**
 * Pure rules behind the SaaS parts: who may open a CRM, what a plan allows, how payment events are
 * applied and how much audit history is kept. No I/O here, so tests import this file directly.
 */

// ---- Data file -----------------------------------------------------------------------

/** Parses the data file. Throws when it is empty, cut short or isn't a BeyonCRM data file. */
export function parseDatabase(text: string): Partial<Database> {
  const j = JSON.parse(text) as Partial<Database> | null;
  if (!j || typeof j !== "object" || !Array.isArray(j.users) || !Array.isArray(j.crms) || !j.records || typeof j.records !== "object") {
    throw new Error("Not a BeyonCRM data file");
  }
  return j;
}

// ---- Team access ----------------------------------------------------------------------

/** Accounts made before email confirmation existed have no flag and count as confirmed. */
export const emailConfirmed = (u: Pick<User, "emailVerified">) => u.emailVerified !== false;

/**
 * An invite is tied to an email address, so an account only gets the access once it has shown that
 * the address is theirs: by confirming the email, or by opening this CRM's private invite link.
 */
export const memberMatches = (m: Member, u: Pick<User, "id" | "email" | "emailVerified">) =>
  m.email.toLowerCase() === u.email.toLowerCase() && (emailConfirmed(u) || m.userId === u.id);

/** Someone was invited with this address but hasn't shown it's theirs yet. */
export const awaitingConfirmation = (members: Member[], u: Pick<User, "id" | "email" | "emailVerified">) =>
  members.some((m) => m.email.toLowerCase() === u.email.toLowerCase() && !memberMatches(m, u));

// ---- Plans ------------------------------------------------------------------------------

export interface Usage { modules: number; seats: number; records: number; storageMb: number }

/** What has to be reduced before a smaller plan fits. Empty when it already fits. */
export function overLimits(use: Usage, limits: Usage): string[] {
  const out: string[] = [];
  const n = (x: number) => Math.ceil(x).toLocaleString("en-US");
  if (use.modules > limits.modules) out.push(`${n(use.modules)} modules (it includes ${n(limits.modules)})`);
  if (use.seats > limits.seats) out.push(`${n(use.seats)} people (it includes ${n(limits.seats)})`);
  if (use.records > limits.records) out.push(`${n(use.records)} records (it includes ${n(limits.records)})`);
  if (use.storageMb > limits.storageMb) out.push(`${n(use.storageMb)} MB of files (it includes ${n(limits.storageMb)} MB)`);
  return out;
}

/** CRMs one account may keep on the Free plan. Paid CRMs aren't counted. */
export const MAX_FREE_CRMS = 5;

// ---- Payment events ------------------------------------------------------------------------

export interface BillingEvent {
  provider: "paddle" | "stripe";
  /** When the provider says it happened. Webhooks can arrive late or out of order. */
  at: string;
  subscriptionId?: string;
  customerId?: string;
  /** The provider's status. Missing when the event isn't about the subscription's state. */
  status?: string;
  /** The plan the paid price stands for. */
  paidPlan?: Exclude<PlanId, "free"> | null;
  /** A cancellation is booked for this time; null = none is booked; undefined = the event doesn't say. */
  cancelsAt?: string | null;
}

const KEEPS_PLAN = new Set(["active", "trialing", "past_due"]);
const ENDS_PLAN = new Set(["canceled", "paused", "unpaid", "incomplete_expired"]);

/**
 * Applies one payment event to a CRM (changes it in place). Returns false when the event is ignored:
 * older than what's already known, or about a subscription that was since replaced.
 */
export function applyBillingEvent(c: Pick<Crm, "plan" | "billing">, e: BillingEvent, nowIso: string): boolean {
  const b = c.billing;
  const same = !!b?.subscriptionId && b.subscriptionId === e.subscriptionId;
  if (same && b.eventAt && Date.parse(e.at) < Date.parse(b.eventAt)) return false;
  const ends = !!e.status && ENDS_PLAN.has(e.status);
  const otherIsActive = !!b?.subscriptionId && !same && !!b.status && KEEPS_PLAN.has(b.status);
  if (otherIsActive && (ends || !e.subscriptionId)) return false;

  c.billing = {
    provider: e.provider,
    subscriptionId: e.subscriptionId ?? b?.subscriptionId,
    customerId: e.customerId ?? b?.customerId,
    status: e.status ?? b?.status,
    cancelsAt: ends || e.cancelsAt === null ? undefined : e.cancelsAt ?? (same ? b?.cancelsAt : undefined),
    eventAt: e.at,
    updatedAt: nowIso,
  };
  if (ends) c.plan = "free";
  else if (e.status && KEEPS_PLAN.has(e.status) && e.paidPlan) c.plan = e.paidPlan;
  return true;
}

/** Whether a CRM has a subscription that would still charge its customer. */
export const hasSubscription = (c: Pick<Crm, "billing">) => !!c.billing?.subscriptionId && c.billing.status !== "canceled" && c.billing.status !== "incomplete_expired";

// ---- Audit log --------------------------------------------------------------------------------

/** Newest events kept for each CRM, and for the platform's own events (sign-ins, admin actions). */
export const AUDIT_KEEP = 20_000;

/** Adds an event and trims only that CRM's oldest ones, so a busy customer can't push out another's history. */
export function pushAudit(list: AuditEvent[], e: AuditEvent, keep = AUDIT_KEEP): AuditEvent[] {
  list.push(e);
  if (list.length <= keep) return list;
  let extra = -keep;
  for (const x of list) if (x.crmId === e.crmId) extra++;
  if (extra <= 0) return list;
  return list.filter((x) => x.crmId !== e.crmId || extra-- <= 0);
}

// ---- Changing an email address ---------------------------------------------------------------------

/**
 * Gives an account another, confirmed email address (changes the database in place). Memberships,
 * task assignments, notifications and authorship are stored by email, so they move too; the audit log
 * keeps the old one. If the old address was never confirmed, only the CRMs this account really belongs
 * to move: otherwise someone could sign up with an invited address and carry the invite away.
 */
export function changeUserEmail(db: Database, userId: string, to: string): { old: string; next: string } | { error: string } {
  const next = to.trim().toLowerCase();
  const u = db.users.find((x) => x.id === userId);
  if (!u) return { error: "This account no longer exists." };
  if (db.users.some((x) => x.email === next && x.id !== u.id)) return { error: "Another account already uses that email." };
  const old = u.email;
  const lo = old.toLowerCase();
  const crms = db.crms.filter((c) => c.ownerId === u.id || c.members.some((m) => memberMatches(m, u)));
  u.email = next;
  u.emailVerified = true;
  for (const c of crms) {
    for (const m of c.members) if (m.email.toLowerCase() === lo) m.email = next;
    for (const f of c.forms ?? []) if (f.owner.toLowerCase() === lo) f.owner = next;
    for (const a of db.activities[c.id] ?? []) {
      if (a.by === old) a.by = next;
      if (a.assignee === lo) a.assignee = next;
    }
    for (const recs of Object.values(db.records[c.id] ?? {})) for (const r of recs) {
      if (r.createdBy === old) r.createdBy = next;
      if (r.owner?.toLowerCase() === lo) r.owner = next;
    }
    for (const { action: a } of db.automations?.[c.id] ?? []) {
      if (a.kind === "task" && a.assignee?.toLowerCase() === lo) a.assignee = next;
      if (a.kind === "notify" && a.to.toLowerCase() === lo) a.to = next;
    }
  }
  const ids = new Set(crms.map((c) => c.id));
  for (const f of db.files) if (ids.has(f.crmId) && f.by === old) f.by = next;
  for (const v of db.views) if (ids.has(v.crmId) && v.by === old) v.by = next;
  for (const n of db.notifications) if (ids.has(n.crmId) && n.email === lo) n.email = next;
  return { old, next };
}
