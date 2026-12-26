import { NextResponse } from "next/server";
import { planForStripePrice, verifyStripeSignature } from "@/lib/integrations";
import { audit } from "@/lib/audit";
import { config } from "@/lib/config";
import { mutate, now, read } from "@/lib/db";
import { applyBillingEvent, type BillingEvent } from "@/lib/saas-core";
import type { PlanId } from "@/lib/types";

/**
 * Stripe events: checkout.session.completed and customer.subscription.created / updated / deleted.
 * The CRM is found from the metadata we set at checkout, or from the subscription id saved earlier.
 */
type Obj = {
  id?: string;
  metadata?: Record<string, string>;
  status?: string;
  payment_status?: string;
  customer?: string | null;
  subscription?: string | null;
  cancel_at?: number | null;
  items?: { data?: { price?: { id?: string } }[] };
};

export async function POST(req: Request) {
  const secret = config("STRIPE_WEBHOOK_SECRET");
  const payload = await req.text();
  if (!secret || !verifyStripeSignature(payload, req.headers.get("stripe-signature"), secret)) return NextResponse.json({ error: "bad signature" }, { status: 400 });
  let evt: { type?: string; created?: number; data?: { object?: Obj } };
  try { evt = JSON.parse(payload); } catch { return NextResponse.json({ error: "bad json" }, { status: 400 }); }
  const type = evt.type ?? "";
  const o = evt.data?.object ?? {};
  const checkout = type === "checkout.session.completed";
  if (!checkout && !type.startsWith("customer.subscription.")) return NextResponse.json({ ok: true });
  // Some payment methods confirm later; the subscription's own events switch the plan on then.
  if (checkout && o.payment_status === "unpaid") return NextResponse.json({ ok: true });

  const subscriptionId = (checkout ? o.subscription : o.id) ?? undefined;
  const crms = read().crms;
  const crm = crms.find((c) => c.id === o.metadata?.crmId) ?? crms.find((c) => subscriptionId && c.billing?.subscriptionId === subscriptionId);
  if (!crm || !subscriptionId) return NextResponse.json({ ok: true });

  const named = (["starter", "pro", "business"] as const).find((p) => p === o.metadata?.plan) ?? null;
  const e: BillingEvent = {
    provider: "stripe",
    at: new Date((evt.created ?? Date.now() / 1000) * 1000).toISOString(),
    subscriptionId,
    customerId: o.customer ?? undefined,
    status: type === "customer.subscription.deleted" ? "canceled" : checkout ? "active" : o.status,
    // The price that's being paid decides the plan; the checkout event only carries the name we set.
    paidPlan: checkout ? named : planForStripePrice(o.items?.data?.[0]?.price?.id) ?? named,
    cancelsAt: checkout ? undefined : o.cancel_at ? new Date(o.cancel_at * 1000).toISOString() : null,
  };
  const before = crm.plan;
  let next: PlanId = before;
  let applied = false;
  await mutate((db) => {
    const c = db.crms.find((x) => x.id === crm.id);
    if (!c) return;
    applied = applyBillingEvent(c, e, now());
    if (applied) c.updatedAt = now();
    next = c.plan;
  });
  if (next !== before) await audit(crm.id, "stripe", "plan.changed", next, { event: type, from: before });
  else if (applied) await audit(crm.id, "stripe", "billing.updated", e.status, { event: type });
  return NextResponse.json({ ok: true });
}
