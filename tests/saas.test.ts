import { test } from "node:test";
import assert from "node:assert/strict";
import { applyBillingEvent, awaitingConfirmation, changeUserEmail, hasSubscription, memberMatches, overLimits, parseDatabase, pushAudit } from "../src/lib/saas-core.ts";
import { isBackupName, manualToPrune } from "../src/lib/jobs-core.ts";
import { isOnline } from "../src/lib/plans-core.ts";
import type { AuditEvent, Crm, Database, User } from "../src/lib/types.ts";

const user = (id: string, email: string, emailVerified?: boolean): User => ({ id, email, name: id, passwordHash: "", mfaEnabled: false, emailVerified, createdAt: "" });
const invite = { email: "Asha@x.io", role: "admin" as const, addedAt: "" };

test("a damaged data file is refused instead of read as empty", () => {
  for (const bad of ["", "{", "null", "[]", "{}", '{"users":[],"crms":[]}', '{"users":{},"crms":[],"records":{}}']) assert.throws(() => parseDatabase(bad), undefined, bad);
  assert.equal(parseDatabase('{"users":[],"crms":[],"records":{}}').users!.length, 0);
});

test("an invite needs a confirmed email or its private link", () => {
  assert.equal(memberMatches(invite, user("u1", "asha@x.io", false)), false, "a stranger who signed up with the address");
  assert.equal(memberMatches(invite, user("u1", "asha@x.io", true)), true);
  assert.equal(memberMatches(invite, user("u1", "asha@x.io")), true, "accounts from before confirmation existed");
  assert.equal(memberMatches({ ...invite, userId: "u1" }, user("u1", "asha@x.io", false)), true, "opened the link");
  assert.equal(memberMatches({ ...invite, userId: "u1" }, user("u2", "other@x.io", true)), false);
  assert.equal(awaitingConfirmation([invite], user("u1", "asha@x.io", false)), true);
});

test("changing an unconfirmed email can't carry someone else's invite away", () => {
  const make = (verified: boolean) => ({
    users: [user("thief", "asha@x.io", verified)], sessions: [], audit: [], tokens: [], files: [], views: [], queue: [], settings: {}, throttle: {}, automations: {},
    crms: [{ id: "c1", ownerId: "boss", members: [{ ...invite, email: "asha@x.io" }] }, { id: "c2", ownerId: "thief", members: [] }],
    records: { c1: { m: [{ id: "r1", data: {}, createdAt: "", updatedAt: "", createdBy: "asha@x.io", owner: "asha@x.io" }] }, c2: { m: [{ id: "r2", data: {}, createdAt: "", updatedAt: "", createdBy: "asha@x.io", owner: "asha@x.io" }] } },
    activities: {}, notifications: [{ id: "n", crmId: "c1", email: "asha@x.io", text: "", href: "", at: "" }],
  }) as unknown as Database;
  const a = make(false);
  changeUserEmail(a, "thief", "thief@x.io");
  assert.equal(a.crms[0].members[0].email, "asha@x.io");
  assert.equal(a.notifications[0].email, "asha@x.io");
  assert.equal(a.records.c1.m[0].owner, "asha@x.io");
  assert.equal(a.records.c2.m[0].owner, "thief@x.io", "their own CRM moves");
  const b = make(true);
  changeUserEmail(b, "thief", "New@x.io");
  assert.equal(b.crms[0].members[0].email, "new@x.io");
  assert.equal(b.records.c1.m[0].owner, "new@x.io");
});

type C = Pick<Crm, "plan" | "billing">;
const T = (n: number) => new Date(Date.UTC(2026, 0, n)).toISOString();

test("payment events: buy, cancel at period end, end, buy again", () => {
  const c: C = { plan: "free" };
  assert.ok(applyBillingEvent(c, { provider: "paddle", at: T(1), subscriptionId: "s1", customerId: "k", status: "active", paidPlan: "pro" }, T(1)));
  assert.equal(c.plan, "pro"); assert.ok(hasSubscription(c));
  applyBillingEvent(c, { provider: "paddle", at: T(5), subscriptionId: "s1", status: "active", paidPlan: "pro", cancelsAt: T(30) }, T(5));
  assert.equal(c.plan, "pro"); assert.equal(c.billing!.cancelsAt, T(30));
  // A payment event says nothing about the booked cancellation or the plan.
  applyBillingEvent(c, { provider: "paddle", at: T(6), subscriptionId: "s1" }, T(6));
  assert.equal(c.billing!.cancelsAt, T(30)); assert.equal(c.billing!.status, "active"); assert.equal(c.billing!.customerId, "k");
  applyBillingEvent(c, { provider: "paddle", at: T(30), subscriptionId: "s1", status: "canceled" }, T(30));
  assert.equal(c.plan, "free"); assert.equal(hasSubscription(c), false); assert.equal(c.billing!.cancelsAt, undefined);
  applyBillingEvent(c, { provider: "paddle", at: T(31), subscriptionId: "s2", status: "active", paidPlan: "starter" }, T(31));
  assert.equal(c.plan, "starter");
  assert.equal(applyBillingEvent(c, { provider: "paddle", at: T(32), subscriptionId: "s1", status: "canceled" }, T(32)), false, "late news about the replaced subscription");
  assert.equal(c.plan, "starter");
});

test("payment events: older ones are ignored, failed cards keep the plan, unpaid ends it", () => {
  const c: C = { plan: "free" };
  applyBillingEvent(c, { provider: "stripe", at: T(10), subscriptionId: "s", status: "canceled" }, T(10));
  assert.equal(applyBillingEvent(c, { provider: "stripe", at: T(9), subscriptionId: "s", status: "active", paidPlan: "pro" }, T(11)), false);
  assert.equal(c.plan, "free");
  const d: C = { plan: "pro", billing: { provider: "stripe", subscriptionId: "s", status: "active", updatedAt: "" } };
  applyBillingEvent(d, { provider: "stripe", at: T(2), subscriptionId: "s", status: "past_due", paidPlan: "pro" }, T(2));
  assert.equal(d.plan, "pro");
  applyBillingEvent(d, { provider: "stripe", at: T(20), subscriptionId: "s", status: "unpaid", paidPlan: "pro" }, T(20));
  assert.equal(d.plan, "free");
  const e: C = { plan: "free" };
  applyBillingEvent(e, { provider: "stripe", at: T(1), subscriptionId: "s", status: "incomplete", paidPlan: "pro" }, T(1));
  assert.equal(e.plan, "free", "not paid yet");
});

test("a CRM is online only when published and on a paid plan", () => {
  assert.equal(isOnline({ status: "live", plan: "starter" }), true);
  assert.equal(isOnline({ status: "live", plan: "free" }), false);
  assert.equal(isOnline({ status: "draft", plan: "pro" }), false);
});

test("smaller plans list what doesn't fit", () => {
  const lim = { modules: 10, seats: 5, records: 10_000, storageMb: 100 };
  assert.deepEqual(overLimits({ modules: 10, seats: 5, records: 10_000, storageMb: 100 }, lim), []);
  assert.deepEqual(overLimits({ modules: 12, seats: 5, records: 10_001, storageMb: 1 }, lim), ["12 modules (it includes 10)", "10,001 records (it includes 10,000)"]);
});

test("the audit log is trimmed per CRM, oldest first", () => {
  const ev = (id: string, crmId: string | null): AuditEvent => ({ id, crmId, actor: "", action: "", at: "" });
  let l: AuditEvent[] = [ev("quiet", "b"), ev("sign-in", null)];
  for (let i = 0; i < 6; i++) l = pushAudit(l, ev(`a${i}`, "a"), 3);
  assert.deepEqual(l.map((e) => e.id), ["quiet", "sign-in", "a3", "a4", "a5"]);
});

test("backup names: only ours, manual ones pruned by date", () => {
  assert.ok(isBackupName("beyoncrm-2026-12-04.json"));
  assert.ok(isBackupName("beyoncrm-manual-2026-12-04t10-00-00-000z.json"));
  for (const bad of ["../beyoncrm.json", "beyoncrm.json", "beyoncrm-manual-../x.json", "admin-login.json", "beyoncrm-2026-12-04.json.tmp"]) assert.equal(isBackupName(bad), false, bad);
  assert.deepEqual(manualToPrune(["beyoncrm-manual-2026-12-04t1z.json", "beyoncrm-before-restore-2026-12-06t1z.json", "beyoncrm-manual-2026-12-05t1z.json", "beyoncrm-2026-12-01.json"], 2), ["beyoncrm-manual-2026-12-04t1z.json"]);
});
