import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPlans, cleanPlanSettings, DEFAULT_SETTINGS, overPlan, parsePlanSettings, planSettingsProblem, type PlanSettings } from "../src/lib/plans-core.ts";

const change = (fn: (s: PlanSettings) => void) => { const s = structuredClone(DEFAULT_SETTINGS); fn(s); return s; };

test("the standard plans are valid and read as before", () => {
  assert.equal(planSettingsProblem(DEFAULT_SETTINGS), null);
  const [free, starter, pro, business] = buildPlans(DEFAULT_SETTINGS);
  assert.ok(free.features.includes("Up to 3 modules, saved as a draft"));
  assert.ok(starter.features.includes("10 modules, 10k records") && starter.features.includes("5 seats"));
  assert.ok(pro.features.includes("50 modules, 100k records"));
  assert.ok(business.features.includes("500 modules, 2 million records") && business.features.includes("500 GB of files"));
  assert.ok(!free.canPublish && starter.canPublish);
});

test("the text customers read follows a changed limit", () => {
  const [free, starter] = buildPlans(change((s) => { s.plans.free.modules = 1; s.plans.starter.records = 12_500; s.plans.starter.seats = 8; }));
  assert.ok(free.features.includes("Up to 1 module, saved as a draft"));
  assert.ok(starter.features.includes("10 modules, 12,500 records") && starter.features.includes("8 seats"));
  assert.ok(!starter.included.some((f) => /\d+ (seats|modules)/.test(f)));
});

test("mistakes are refused and point at the right box", () => {
  const field = (fn: (s: PlanSettings) => void) => planSettingsProblem(change(fn))?.field;
  assert.equal(field((s) => { s.plans.pro.modules = NaN; }), "pro.modules");
  assert.equal(field((s) => { s.plans.pro.modules = 0; }), "pro.modules");
  assert.equal(field((s) => { s.plans.pro.modules = 12.5; }), "pro.modules");
  assert.equal(field((s) => { s.plans.pro.modules = 5; }), "pro.modules", "less than Starter");
  assert.equal(field((s) => { s.plans.starter.priceUsd = 60; }), "pro.priceUsd", "Starter dearer than Pro");
  assert.equal(field((s) => { s.plans.free.priceUsd = 5; }), "free.priceUsd");
  assert.equal(field((s) => { s.plans.business.modules = 501; }), "business.modules");
  assert.equal(field((s) => { s.plans.free.tagline = " "; }), "free.tagline");
  assert.equal(field((s) => { s.freeCrms = 0; }), "freeCrms");
});

test("damaged or strange saved settings fall back to the standard plans", () => {
  for (const bad of [undefined, "", "{", "null", "[]", "{}", '{"plans":{"free":{}}}', '{"freeCrms":5}']) assert.deepEqual(parsePlanSettings(bad), DEFAULT_SETTINGS, String(bad));
  assert.equal(parsePlanSettings(JSON.stringify(change((s) => { s.plans.free.modules = 5; }))).plans.free.modules, 5);
  const extra = cleanPlanSettings({ ...DEFAULT_SETTINGS, admin: true, plans: { ...DEFAULT_SETTINGS.plans, free: { ...DEFAULT_SETTINGS.plans.free, canPublish: true } } });
  assert.ok(!("admin" in extra) && !("canPublish" in extra.plans.free));
});

test("CRMs above a lowered limit are found, only on that plan", () => {
  const use = [{ name: "A", plan: "free" as const, modules: 3, seats: 1, records: 10, storageMb: 0 }, { name: "B", plan: "pro" as const, modules: 40, seats: 1, records: 10, storageMb: 0 }];
  assert.deepEqual(overPlan(use, "free", { ...DEFAULT_SETTINGS.plans.free, modules: 2 }).map((u) => u.name), ["A"]);
  assert.equal(overPlan(use, "free", DEFAULT_SETTINGS.plans.free).length, 0);
});
