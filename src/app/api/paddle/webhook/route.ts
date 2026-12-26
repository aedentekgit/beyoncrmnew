import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { config } from "@/lib/config";
import { mutate, now, read } from "@/lib/db";
import { planForPrice, verifyPaddleSignature } from "@/lib/paddle";
import { applyBillingEvent } from "@/lib/saas-core";

/**
 * Paddle notifications. In Paddle › Developer tools › Notifications, add a destination with this URL
 * (/api/paddle/webhook) and these events: transaction.completed, subscription.created,
 * subscription.activated, subscription.updated, subscription.past_due, subscription.paused,
 * subscription.resumed, subscription.canceled. Paste its secret key into Admin › Integrations.
 *
 * The CRM is found from custom_data.crmId, or from the subscription id saved earlier, so it works
 * whichever event arrives first. Plans come from the price ID, never from anything the buyer sends.
 */
type Data = {
  id?: string;
  status?: string;
  customer_id?: string;
  subscription_id?: string | null;
  custom_data?: { crmId?: string; plan?: string } | null;
  items?: { price?: { id?: string } }[];
  scheduled_change?: { action?: string; effective_at?: string } | null;
};

export async function POST(req: Request) {
  const secret = config("PADDLE_WEBHOOK_SECRET");
  const raw = await req.text();
  if (!secret || !verifyPaddleSignature(raw, req.headers.get("paddle-signature"), secret)) {
    return NextResponse.json({ error: "bad signature" }, { status: 400 });
  }
  let evt: { event_type?: string; event_id?: string; occurred_at?: string; data?: Data };
  try { evt = JSON.parse(raw); } catch { return NextResponse.json({ error: "bad json" }, { status: 400 }); }
  const type = evt.event_type ?? "";
  const d = evt.data ?? {};
  if (!type.startsWith("subscription.") && type !== "transaction.completed") return NextResponse.json({ ok: true });

  const subscriptionId = type === "transaction.completed" ? d.subscription_id ?? undefined : d.id;
  const crms = read().crms;
  const crm = crms.find((c) => c.id === d.custom_data?.crmId) ?? crms.find((c) => subscriptionId && c.billing?.subscriptionId === subscriptionId);
  // Not ours (another product on the same Paddle account, or a deleted CRM): acknowledge and stop.
  if (!crm) return NextResponse.json({ ok: true });

  const paid = planForPrice(d.items?.[0]?.price?.id);
  const payment = type === "transaction.completed";
  // A payment without a subscription (a one-off charge) doesn't change any plan.
  if (payment && !subscriptionId) return NextResponse.json({ ok: true });
  const at = evt.occurred_at && !Number.isNaN(Date.parse(evt.occurred_at)) ? evt.occurred_at : now();

  const before = crm.plan;
  let applied = false;
  let next = before;
  await mutate((db) => {
    const c = db.crms.find((x) => x.id === crm.id);
    if (!c) return;
    // Renewals and prorations are payments too, and can list the old price: once the subscription is
    // known, only its own events decide its status and plan.
    const known = c.billing?.subscriptionId === subscriptionId && !!c.billing?.status;
    // Active, trialing and past-due keep the paid plan (Paddle retries the card); paused and canceled drop to Free.
    applied = applyBillingEvent(c, payment
      ? { provider: "paddle", at, subscriptionId, customerId: d.customer_id, ...(known ? {} : { status: "active", paidPlan: paid }) }
      : { provider: "paddle", at, subscriptionId, customerId: d.customer_id, status: type === "subscription.canceled" ? "canceled" : d.status, paidPlan: paid,
          cancelsAt: d.scheduled_change?.action === "cancel" ? d.scheduled_change.effective_at ?? null : null }, now());
    if (applied) c.updatedAt = now();
    next = c.plan;
  });
  if (next !== before) await audit(crm.id, "paddle", "plan.changed", next, { event: type, from: before });
  else if (applied) await audit(crm.id, "paddle", "billing.updated", d.status, { event: type });
  return NextResponse.json({ ok: true });
}
