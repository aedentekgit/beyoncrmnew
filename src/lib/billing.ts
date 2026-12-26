import "server-only";
import { countRecords } from "./crm";
import { read } from "./db";
import { paddleCancel, paddleEnabled, PaddleError } from "./paddle";
import { stripeCancel, stripeEnabled, StripeError } from "./integrations";
import { plan } from "./plans";
import { hasSubscription, overLimits } from "./saas-core";
import type { Crm, PlanId } from "./types";

/** Which payment provider takes money for plan upgrades. Paddle wins when both are set up. */
export function paymentProvider(): "paddle" | "stripe" | null {
  if (paddleEnabled()) return "paddle";
  if (stripeEnabled()) return "stripe";
  return null;
}

/**
 * Without a payment provider, plans may switch for free only while developing or when
 * BEYONCRM_DEMO_BILLING=on. On a real server, paid plans then need the super admin.
 */
export const demoBilling = () => !paymentProvider() && (process.env.NODE_ENV !== "production" || process.env.BEYONCRM_DEMO_BILLING === "on");

/**
 * Stops a CRM's subscription right away, so nobody is charged for a CRM that no longer exists.
 * Throws when the provider can't confirm it; callers must then keep the CRM.
 */
export async function endSubscription(crm: Crm): Promise<void> {
  const b = crm.billing;
  if (!hasSubscription(crm) || !b?.subscriptionId) return;
  try {
    if (b.provider === "paddle") await paddleCancel(b.subscriptionId, "immediately");
    else await stripeCancel(b.subscriptionId, true);
  } catch (e) {
    // Already gone at the provider: nothing left to stop.
    if ((e instanceof PaddleError || e instanceof StripeError) && (e.status === 404 || /already.{0,20}cancell?ed|subscription_is_canceled/i.test(`${e.code} ${e.message}`))) return;
    console.error(`[billing] couldn't cancel ${b.provider} subscription ${b.subscriptionId} of ${crm.id}:`, (e as Error).message);
    throw new Error(`The ${b.provider === "paddle" ? "Paddle" : "Stripe"} subscription couldn't be cancelled, so nothing was deleted and nobody is charged for something that's gone. Try again in a minute.`);
  }
}

/** What has to be reduced before this CRM fits `target`. Moving to Free is always allowed: nothing is deleted. */
export function planProblem(crm: Crm, target: PlanId): string | null {
  if (target === "free") return null;
  const p = plan(target);
  const bytes = read().files.filter((f) => f.crmId === crm.id).reduce((a, f) => a + f.size, 0);
  const over = overLimits({ modules: crm.schema.modules.length, seats: crm.members.length + 1, records: countRecords(crm.id), storageMb: bytes / 1048576 }, p.limits);
  return over.length ? `This CRM is too big for ${p.name}: ${over.join(", ")}. Reduce that first, or keep your plan.` : null;
}
