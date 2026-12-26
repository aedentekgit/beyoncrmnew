import type { PlanId } from "./types";

export interface Plan {
  id: PlanId;
  name: string;
  priceUsd: number;
  priceInr: number;
  tagline: string;
  limits: { modules: number; records: number; seats: number; /** Total attachments and logo, in MB. */ storageMb: number };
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
  features: string[];
}

/** Prices are first guesses for launch (see docs/DECISIONS.md). */
export const PLANS: Plan[] = [
  {
    id: "free",
    name: "Free",
    priceUsd: 0,
    priceInr: 0,
    tagline: "Build and preview your CRM",
    limits: { modules: 3, records: 500, seats: 2, storageMb: 200 },
    canPublish: false,
    studioApps: 0,
    customDomain: false,
    securityPack: false,
    ipAllowlist: false,
    aiBuilder: true,
    codeStudio: false,
    dataResidency: false,
    api: false,
    features: ["Build with the AI builder and templates", "Up to 3 modules, saved as a draft", "Live preview of your CRM", "Publish on any paid plan"],
  },
  {
    id: "starter",
    name: "Starter",
    priceUsd: 19,
    priceInr: 1499,
    tagline: "For a small team going live",
    limits: { modules: 10, records: 10_000, seats: 5, storageMb: 5_000 },
    canPublish: true,
    studioApps: 0,
    customDomain: true,
    securityPack: true,
    ipAllowlist: false,
    aiBuilder: true,
    codeStudio: false,
    dataResidency: false,
    api: false,
    features: ["Publish your CRM live", "Your own domain with SSL", "10 modules, 10k records", "5 seats", "Security pack: audit log, enforced MFA, session limits", "Daily backups"],
  },
  {
    id: "pro",
    name: "Pro",
    priceUsd: 59,
    priceInr: 4499,
    tagline: "For growing sales and service teams",
    limits: { modules: 50, records: 100_000, seats: 25, storageMb: 50_000 },
    canPublish: true,
    studioApps: 3,
    customDomain: true,
    securityPack: true,
    ipAllowlist: true,
    aiBuilder: true,
    codeStudio: true,
    dataResidency: false,
    api: true,
    features: ["Everything in Starter", "50 modules, 100k records", "25 seats", "IP allowlist", "Automations, web forms and reports", "REST API and webhooks"],
  },
  {
    id: "business",
    name: "Business",
    priceUsd: 199,
    priceInr: 14999,
    tagline: "For larger teams with more data",
    limits: { modules: 500, records: 2_000_000, seats: 250, storageMb: 500_000 },
    canPublish: true,
    studioApps: 10,
    customDomain: true,
    securityPack: true,
    ipAllowlist: true,
    aiBuilder: true,
    codeStudio: true,
    dataResidency: false,
    api: true,
    features: ["Everything in Pro", "500 modules, 2 million records", "250 seats", "500 GB of files", "Priority support"],
  },
];

export const plan = (id: PlanId) => PLANS.find((p) => p.id === id) ?? PLANS[0];

/**
 * Published and on a plan that includes publishing: the team, web forms and the API can use it.
 * When a paid plan ends the CRM goes offline by itself and comes back on upgrade; no data is touched.
 */
export const isOnline = (c: { status: "draft" | "live"; plan: PlanId }) => c.status === "live" && plan(c.plan).canPublish;

/** Free Custom CRMs (built by Totalum) include the first version and this many change requests. */
export const FREE_CUSTOM_CHANGES = 2;
