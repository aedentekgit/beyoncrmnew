import "server-only";
import { read } from "./db";
import { buildPlans, parsePlanSettings, type Plan, type PlanSettings } from "./plans-core";
import type { PlanId } from "./types";

export { FREE_CUSTOM_CHANGES, isOnline, type Plan } from "./plans-core";

/** Where Admin › Plans keeps its changes in the platform settings. */
export const PLANS_KEY = "PLANS";

let cache: { json: string | undefined; settings: PlanSettings; plans: Plan[] } | undefined;
function current() {
  const json = read().settings?.[PLANS_KEY];
  if (!cache || cache.json !== json) {
    const settings = parsePlanSettings(json);
    cache = { json, settings, plans: buildPlans(settings) };
  }
  return cache;
}

/** The plans as they are sold right now. */
export const allPlans = (): Plan[] => current().plans;
export const planSettings = (): PlanSettings => current().settings;
export const plan = (id: PlanId): Plan => allPlans().find((p) => p.id === id) ?? allPlans()[0];
