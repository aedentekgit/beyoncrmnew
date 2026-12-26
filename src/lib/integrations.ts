import "server-only";
import crypto from "node:crypto";
import type { Crm, PlanId } from "./types";
import { config } from "./config";

// ---- Stripe (REST, no SDK) ------------------------------------------------------
export const stripeEnabled = () => !!config("STRIPE_SECRET_KEY");

const PRICE_ENV: Record<Exclude<PlanId, "free">, "STRIPE_PRICE_STARTER" | "STRIPE_PRICE_PRO" | "STRIPE_PRICE_BUSINESS"> = {
  starter: "STRIPE_PRICE_STARTER",
  pro: "STRIPE_PRICE_PRO",
  business: "STRIPE_PRICE_BUSINESS",
};

export class StripeError extends Error {
  constructor(message: string, public status: number, public code?: string) { super(message); }
}

async function stripe<T>(method: string, path: string, params?: Record<string, string>): Promise<T> {
  const key = config("STRIPE_SECRET_KEY");
  if (!key) throw new StripeError("Stripe isn't connected. An admin adds the key in Admin › Integrations.", 0);
  const res = await fetch(`https://api.stripe.com/v1${path}`, {
    method,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: params ? new URLSearchParams(params) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const json = (await res.json().catch(() => ({}))) as T & { error?: { message?: string; code?: string } };
  if (!res.ok) throw new StripeError(json.error?.message || `Stripe answered ${res.status}`, res.status, json.error?.code);
  return json;
}

/** Which plan a Stripe price ID stands for. */
export function planForStripePrice(priceId: string | undefined): Exclude<PlanId, "free"> | null {
  if (!priceId) return null;
  for (const p of Object.keys(PRICE_ENV) as Exclude<PlanId, "free">[]) if (config(PRICE_ENV[p]) === priceId) return p;
  return null;
}

/** Cancels at the end of the paid period, or right away. Returns when it ends. */
export async function stripeCancel(subscriptionId: string, now = false): Promise<string | undefined> {
  const path = `/subscriptions/${encodeURIComponent(subscriptionId)}`;
  const s = await stripe<{ cancel_at?: number | null }>(now ? "DELETE" : "POST", path, now ? undefined : { cancel_at_period_end: "true" });
  return s.cancel_at ? new Date(s.cancel_at * 1000).toISOString() : undefined;
}

/** Moves an existing subscription to another paid plan. The difference goes on the next invoice. */
export async function stripeChangePlan(subscriptionId: string, planId: Exclude<PlanId, "free">) {
  const price = config(PRICE_ENV[planId]);
  if (!price) throw new StripeError("The Stripe price for this plan isn't set.", 0);
  const path = `/subscriptions/${encodeURIComponent(subscriptionId)}`;
  const s = await stripe<{ items?: { data?: { id: string }[] } }>("GET", path);
  const item = s.items?.data?.[0]?.id;
  if (!item) throw new StripeError("This subscription has no plan to change.", 0);
  await stripe("POST", path, { "items[0][id]": item, "items[0][price]": price, "metadata[plan]": planId, cancel_at_period_end: "false", proration_behavior: "create_prorations" });
}

/** Takes back a cancellation that was booked for the end of the period. */
export function stripeKeep(subscriptionId: string) {
  return stripe("POST", `/subscriptions/${encodeURIComponent(subscriptionId)}`, { cancel_at_period_end: "false" });
}

/** A short-lived link to Stripe's customer portal: invoices, card, cancel. */
export async function stripePortal(customerId: string, returnUrl: string): Promise<string> {
  return (await stripe<{ url: string }>("POST", "/billing_portal/sessions", { customer: customerId, return_url: returnUrl })).url;
}

export async function stripeCheckout(crm: Crm, planId: Exclude<PlanId, "free">, email: string, origin: string): Promise<string> {
  const price = config(PRICE_ENV[planId]);
  if (!price) throw new StripeError("The Stripe price for this plan isn't set. An admin adds it in Admin › Integrations.", 0);
  const json = await stripe<{ url?: string }>("POST", "/checkout/sessions", {
    mode: "subscription",
    "line_items[0][price]": price,
    "line_items[0][quantity]": "1",
    customer_email: email,
    client_reference_id: crm.id,
    "metadata[crmId]": crm.id,
    "metadata[plan]": planId,
    "subscription_data[metadata][crmId]": crm.id,
    "subscription_data[metadata][plan]": planId,
    success_url: `${origin}/app/crm/${crm.id}/billing?status=success`,
    cancel_url: `${origin}/app/crm/${crm.id}/billing?status=cancelled`,
  });
  if (!json.url) throw new StripeError("Stripe didn't return a checkout page.", 0);
  return json.url;
}

/** Verify a Stripe-Signature header (v1 scheme, 5 minute tolerance). */
export function verifyStripeSignature(payload: string, header: string | null, secret: string): boolean {
  if (!header) return false;
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=") as [string, string]));
  const t = Number(parts.t);
  if (!t || Math.abs(Date.now() / 1000 - t) > 300) return false;
  const expected = crypto.createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex");
  const sigs = header.split(",").filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  return sigs.some((s) => s.length === expected.length && crypto.timingSafeEqual(Buffer.from(s), Buffer.from(expected)));
}

export { totalumEnabled } from "./totalum";
