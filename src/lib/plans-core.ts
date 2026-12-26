import type { PlanId } from "./types";

/**
 * What the plans are and which parts the super admin may change (prices and limits, in Admin › Plans).
 * No I/O here, so the page's form and the tests use the same rules as the server. Server code reads
 * the plans in force from lib/plans.
 */

export interface PlanLimits { modules: number; records: number; seats: number; /** Total attachments and logo, in MB. */ storageMb: number }

export interface Plan {
  id: PlanId;
  name: string;
  priceUsd: number;
  priceInr: number;
  tagline: string;
  limits: PlanLimits;
  /** Free builds a draft only; putting a CRM live needs a paid plan. */
  canPublish: boolean;
  /** Code Studio apps a CRM can have (each one spends the platform's Totalum credits). */
  studioApps: number;
  customDomain: boolean;
  securityPack: boolean;
  ipAllowlist: boolean;
  aiBuilder: boolean;
  codeStudio: boolean;
  dataResidency: boolean;
  /** REST API keys and outgoing webhooks. */
  api: boolean;
  /** What customers read on the pricing cards. Numbers follow the limits. */
  features: string[];
  /** The features without a number in them: these come with the plan and can't be changed in the admin. */
  included: string[];
}

/** The changeable part of one plan. */
export interface PlanValues extends PlanLimits { priceUsd: number; priceInr: number; tagline: string }
export interface PlanSettings { plans: Record<PlanId, PlanValues>; /** CRMs one account may keep on the Free plan. */ freeCrms: number }

export const PLAN_IDS: PlanId[] = ["free", "starter", "pro", "business"];
export const PLAN_NAMES: Record<PlanId, string> = { free: "Free", starter: "Starter", pro: "Pro", business: "Business" };

/** The numbers BeyonCRM ships with. */
export const DEFAULT_SETTINGS: PlanSettings = {
  freeCrms: 5,
  plans: {
    free: { priceUsd: 0, priceInr: 0, tagline: "Build and preview your CRM", modules: 3, records: 500, seats: 2, storageMb: 200 },
    starter: { priceUsd: 19, priceInr: 1499, tagline: "For a small team going live", modules: 10, records: 10_000, seats: 5, storageMb: 5_000 },
    pro: { priceUsd: 59, priceInr: 4499, tagline: "For growing sales and service teams", modules: 50, records: 100_000, seats: 25, storageMb: 50_000 },
    business: { priceUsd: 199, priceInr: 14999, tagline: "For larger teams with more data", modules: 500, records: 2_000_000, seats: 250, storageMb: 500_000 },
  },
};

const num = (n: number) => n.toLocaleString("en-US");
/** 10,000 → "10k", 2,000,000 → "2 million". Anything that isn't round stays exact. */
const short = (n: number) => (n >= 1e6 && n % 1e5 === 0 ? `${n / 1e6} million` : n >= 1e4 && n % 1e3 === 0 ? `${num(n / 1e3)}k` : num(n));
export const count = (n: number, one: string, text = num(n)) => `${text} ${one}${n === 1 ? "" : "s"}`;
export const storageText = (mb: number) => (mb >= 1000 ? `${num(mb / 1000)} GB` : `${num(mb)} MB`);

type Feature = string | ((l: PlanLimits) => string);
const size: Feature = (l) => `${count(l.modules, "module")}, ${count(l.records, "record", short(l.records))}`;
const seats: Feature = (l) => count(l.seats, "seat");

const FIXED: Record<PlanId, Omit<Plan, "id" | "name" | "limits" | "features" | "included" | "priceUsd" | "priceInr" | "tagline"> & { list: Feature[] }> = {
  free: {
    canPublish: false, studioApps: 0, customDomain: false, securityPack: false, ipAllowlist: false, aiBuilder: true, codeStudio: false, dataResidency: false, api: false,
    list: ["Build with the AI builder and templates", (l) => `Up to ${count(l.modules, "module")}, saved as a draft`, "Live preview of your CRM", "Publish on any paid plan"],
  },
  starter: {
    canPublish: true, studioApps: 0, customDomain: true, securityPack: true, ipAllowlist: false, aiBuilder: true, codeStudio: false, dataResidency: false, api: false,
    list: ["Publish your CRM live", "Your own domain with SSL", size, seats, "Security pack: audit log, enforced MFA, session limits", "Daily backups"],
  },
  pro: {
    canPublish: true, studioApps: 3, customDomain: true, securityPack: true, ipAllowlist: true, aiBuilder: true, codeStudio: true, dataResidency: false, api: true,
    list: ["Everything in Starter", size, seats, "IP allowlist", "Automations, web forms and reports", "REST API and webhooks"],
  },
  business: {
    canPublish: true, studioApps: 10, customDomain: true, securityPack: true, ipAllowlist: true, aiBuilder: true, codeStudio: true, dataResidency: false, api: true,
    list: ["Everything in Pro", size, seats, (l) => `${storageText(l.storageMb)} of files`, "Priority support"],
  },
};

export function buildPlans(s: PlanSettings): Plan[] {
  return PLAN_IDS.map((id) => {
    const { priceUsd, priceInr, tagline, ...limits } = s.plans[id];
    const { list, ...rest } = FIXED[id];
    return {
      id, name: PLAN_NAMES[id], priceUsd, priceInr, tagline, limits, ...rest,
      features: list.map((f) => (typeof f === "string" ? f : f(limits))), included: list.filter((f): f is string => typeof f === "string"),
    };
  });
}

/**
 * Published and on a plan that includes publishing: the team, web forms and the API can use it.
 * When a paid plan ends the CRM goes offline by itself and comes back on upgrade; no data is touched.
 */
export const isOnline = (c: { status: "draft" | "live"; plan: PlanId }) => c.status === "live" && !!FIXED[c.plan]?.canPublish;

/** Free Custom CRMs (built by Totalum) include the first version and this many change requests. */
export const FREE_CUSTOM_CHANGES = 2;

// ---- Changing them ----------------------------------------------------------------------------

export type PlanNumber = Exclude<keyof PlanValues, "tagline">;
/** Highest value that makes sense for each number: a mistyped zero shouldn't promise the impossible. */
export const PLAN_NUMBERS: Record<PlanNumber, { label: string; max: number }> = {
  priceUsd: { label: "price in US dollars", max: 100_000 },
  priceInr: { label: "price in rupees", max: 10_000_000 },
  seats: { label: "people", max: 10_000 },
  modules: { label: "modules", max: 500 },
  records: { label: "records", max: 10_000_000 },
  storageMb: { label: "file space", max: 10_000_000 },
};
const NUMBERS = Object.keys(PLAN_NUMBERS) as PlanNumber[];
const whole = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

/** The first thing wrong with these settings, and the box it's in ("pro.modules"), or null. */
export function planSettingsProblem(s: PlanSettings): { error: string; field: string } | null {
  const show = (k: PlanNumber, n: number) => (k === "storageMb" ? storageText(n) : num(n));
  for (const id of PLAN_IDS) {
    const p = s.plans[id], name = PLAN_NAMES[id];
    for (const k of NUMBERS) {
      const price = k === "priceUsd" || k === "priceInr";
      if (id === "free" && price) { if (p[k] !== 0) return { error: "The Free plan can't have a price.", field: `${id}.${k}` }; continue; }
      const { label, max } = PLAN_NUMBERS[k];
      if (!whole(p[k], 1, max)) return { error: `${name}: enter the ${label} as a whole number from 1 to ${show(k, max)}.`, field: `${id}.${k}` };
    }
    if (typeof p.tagline !== "string" || !p.tagline.trim() || p.tagline.length > 80) return { error: `${name}: write a short description of up to 80 letters.`, field: `${id}.tagline` };
  }
  // A bigger plan that gives less would leave customers paying more for less.
  for (let i = 1; i < PLAN_IDS.length; i++) {
    const a = PLAN_IDS[i - 1], b = PLAN_IDS[i];
    for (const k of NUMBERS) {
      if (k === "priceUsd" || k === "priceInr") {
        if (s.plans[b][k] <= s.plans[a][k]) return { error: `${PLAN_NAMES[b]} should cost more than ${PLAN_NAMES[a]} (${show(k, s.plans[a][k])}).`, field: `${b}.${k}` };
      } else if (s.plans[b][k] < s.plans[a][k]) return { error: `${PLAN_NAMES[b]} should include at least as much as ${PLAN_NAMES[a]}: ${show(k, s.plans[a][k])}${k === "storageMb" ? " of files" : ` ${PLAN_NUMBERS[k].label}`}.`, field: `${b}.${k}` };
    }
  }
  if (!whole(s.freeCrms, 1, 1000)) return { error: "Enter how many Free CRMs one account can have, from 1 to 1,000.", field: "freeCrms" };
  return null;
}

/** Keeps only the known fields of something that came from a browser or the data file. */
export function cleanPlanSettings(x: unknown): PlanSettings {
  const o = (x && typeof x === "object" ? x : {}) as { plans?: Record<string, Record<string, unknown>>; freeCrms?: unknown };
  return {
    freeCrms: o.freeCrms as number,
    plans: Object.fromEntries(PLAN_IDS.map((id) => {
      const p = o.plans?.[id] ?? {};
      return [id, { ...Object.fromEntries(NUMBERS.map((k) => [k, p[k]])), tagline: typeof p.tagline === "string" ? p.tagline.trim().replace(/\s+/g, " ") : p.tagline }];
    })) as Record<PlanId, PlanValues>,
  };
}

/** The saved settings, or the standard ones when nothing (or nothing usable) is saved. */
export function parsePlanSettings(json: string | undefined): PlanSettings {
  if (!json) return DEFAULT_SETTINGS;
  try {
    const s = cleanPlanSettings(JSON.parse(json));
    return planSettingsProblem(s) ? DEFAULT_SETTINGS : s;
  } catch { return DEFAULT_SETTINGS; }
}

export interface PlanUse { name: string; plan: PlanId; modules: number; seats: number; records: number; storageMb: number }
/** CRMs that already use more than this plan would include. */
export const overPlan = (use: PlanUse[], id: PlanId, p: PlanLimits) => use.filter((u) => u.plan === id && (u.modules > p.modules || u.seats > p.seats || u.records > p.records || u.storageMb > p.storageMb));
