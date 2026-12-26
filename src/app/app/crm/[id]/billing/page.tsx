import Link from "next/link";
import { ArrowLeft, Check, CreditCard, ExternalLink } from "lucide-react";
import clsx from "clsx";
import { requireCrmOwner, roleFor } from "@/lib/auth";
import { hasSubscription } from "@/lib/saas-core";
import { userLocale } from "@/lib/crm";
import { formatDate } from "@/lib/format";
import { allPlans, plan } from "@/lib/plans";
import { count } from "@/lib/plans-core";
import { demoBilling, paymentProvider } from "@/lib/billing";
import { Badge, Notice } from "@/components/ui";
import { Submit } from "@/components/form";
import { changePlan, keepPlan, openBillingPortal } from "../../../actions";

export const metadata = { title: "Plan & billing" };

export default async function Billing({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ status?: string; reason?: string; need?: string }> }) {
  const { id } = await params;
  const { status, reason, need } = await searchParams;
  const { crm, user } = await requireCrmOwner(id);
  const provider = paymentProvider();
  const providerName = provider === "paddle" ? "Paddle" : "Stripe";
  const b = crm.billing;
  const subscribed = hasSubscription(crm);
  const owner = roleFor(crm, user) === "owner";
  const currentPrice = allPlans().find((x) => x.id === crm.plan)?.priceUsd ?? 0;
  const loc = userLocale(user);

  const onFree = !allPlans().find((x) => x.id === crm.plan)?.canPublish;
  return (
    <div className="space-y-6">
      {need === "studio" && !allPlans().find((x) => x.id === crm.plan)?.codeStudio && (
        <Notice tone="brand">
          Code Studio is part of Pro ({plan("pro").studioApps} custom apps per CRM) and Business ({plan("business").studioApps}). Pick one below, then build your app from the builder.
          {" "}<Link href={`/build/${crm.id}?pane=studio`} className="inline-flex items-center gap-1 font-medium underline underline-offset-2"><ArrowLeft className="size-3.5" /> Back to Code Studio</Link>
        </Notice>
      )}
      {need && need !== "studio" && onFree && (
        <Notice tone="brand">
          {need === "publish"
            ? "Publishing needs a paid plan. Your draft is saved; pick a plan below and then publish it from the builder."
            : `The Free plan includes ${count(plan("free").limits.modules, "module")}. Pick a paid plan below to add more, starting with ${plan("starter").limits.modules} on Starter.`}
          {" "}<Link href={`/build/${crm.id}`} className="inline-flex items-center gap-1 font-medium underline underline-offset-2"><ArrowLeft className="size-3.5" /> Back to the builder</Link>
        </Notice>
      )}
      {(status === "success" || status === "changed") && (
        <p className="text-[14.5px]"><Link href={`/build/${crm.id}`} className="inline-flex items-center gap-1 font-medium text-brand hover:underline"><ArrowLeft className="size-3.5" /> Back to the builder to publish</Link></p>
      )}
      {status === "success" && <Notice tone="mint">Payment received. Your plan switches as soon as {providerName} confirms it, usually within a few seconds. Refresh if it hasn&rsquo;t yet.</Notice>}
      {status === "changed" && <Notice tone="mint">Plan changed. The difference is charged or credited on your next invoice.</Notice>}
      {status === "cancel_scheduled" && !b?.cancelsAt && <Notice tone="brand">Cancellation scheduled. You keep {allPlans().find((x) => x.id === crm.plan)?.name} until the end of the period you&rsquo;ve paid for, then the CRM moves to Free and goes offline for your team. Nothing is deleted.</Notice>}
      {status === "error" && <Notice tone="coral">The plan wasn&rsquo;t changed: {reason || "the payment service didn't respond"}. Try again, or contact support if it keeps happening.</Notice>}
      {status === "kept" && <Notice tone="mint">Your cancellation is withdrawn. The plan renews as usual.</Notice>}
      {status === "given" && <Notice tone="mint">Plan changed. Nobody is charged for it.</Notice>}
      {!owner && <Notice tone="brand">Only the owner can change the plan or billing.</Notice>}
      {demoBilling() && <Notice tone="amber">Demo billing: plan changes apply straight away at no charge.</Notice>}
      {!provider && !demoBilling() && !user.superAdmin && <Notice tone="amber">Online payments aren&rsquo;t switched on yet. <a href="mailto:support@beyoncrm.app" className="font-medium underline underline-offset-2">Contact support</a> to upgrade.</Notice>}
      {b?.status === "past_due" && <Notice tone="coral">Your last payment didn&rsquo;t go through. {providerName} will retry it; update your card to keep your plan.</Notice>}
      {b?.cancelsAt && <Notice tone="brand">Your subscription ends on {formatDate(b.cancelsAt, loc)}. After that the CRM moves to Free and goes offline for your team. Nothing is deleted. {owner && <form action={keepPlan.bind(null, crm.id)} className="inline"><button className="font-medium underline underline-offset-2 cursor-pointer">Keep my plan</button></form>}</Notice>}

      {subscribed && owner && b?.customerId && (
        <section className="card p-5 flex flex-wrap items-center gap-4">
          <span className="size-10 rounded-xl bg-brand-soft text-brand grid place-items-center"><CreditCard className="size-5" /></span>
          <div className="flex-1 min-w-[220px]">
            <div className="font-medium">Subscription with {b.provider === "paddle" ? "Paddle" : "Stripe"}</div>
            <div className="text-[14.5px] text-muted">Download invoices, change your card or cancel in their secure portal.</div>
          </div>
          <form action={openBillingPortal.bind(null, crm.id)}>
            <Submit variant="secondary" size="md">Manage billing <ExternalLink className="size-3.5" /></Submit>
          </form>
        </section>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] md:grid-cols-2 xl:grid-cols-4 gap-4">
        {allPlans().map((p) => {
          const current = p.id === crm.plan;
          const up = p.priceUsd > currentPrice;
          const label = up ? `Upgrade to ${p.name}` : p.id === "free" && subscribed ? "Cancel and move to Free" : `Switch to ${p.name}`;
          return (
            <div key={p.id} className={clsx("card p-5 flex flex-col", current && "ring-2 ring-ink")}>
              <div className="flex items-center justify-between"><span className="font-semibold">{p.name}</span>{current && <Badge tone="dark">Current</Badge>}</div>
              <div className="mt-3 text-[30px] font-semibold tracking-tight">${p.priceUsd.toLocaleString("en-US")}<span className="text-[14.5px] text-muted font-normal"> /mo</span></div>
              <ul className="mt-4 space-y-2 text-[14px] flex-1">
                {p.features.map((f) => <li key={f} className="flex gap-2"><Check className="size-4 text-brand shrink-0" />{f}</li>)}
              </ul>
              {!current && owner && (provider || demoBilling() || user.superAdmin || p.id === "free") && (
                <form action={changePlan} className="mt-5">
                  <input type="hidden" name="crmId" value={crm.id} /><input type="hidden" name="plan" value={p.id} />
                  <Submit variant={up ? "primary" : "secondary"} size="md"
                    confirm={provider && subscribed ? (p.id === "free"
                      ? { title: "Cancel your subscription?", body: "You keep your current plan until the end of the period you've paid for. Then the CRM moves to Free and goes offline for your team. Nothing is deleted, and it comes back when you upgrade again.", confirmLabel: "Cancel subscription" }
                      : { title: `Switch to ${p.name}?`, body: `Your subscription changes now. ${providerName} charges or credits the difference for the rest of this period.`, confirmLabel: `Switch to ${p.name}`, tone: "default" }) : p.id === "free" && crm.status === "live" ? { title: "Move to Free?", body: "The CRM goes offline for your team until you pick a paid plan again. Nothing is deleted.", confirmLabel: "Move to Free" } : undefined}>
                    {label}
                  </Submit>
                </form>
              )}
            </div>
          );
        })}
      </div>
      {provider === "paddle" && !subscribed && <p className="text-[13.5px] text-muted">Payments are handled by Paddle, our reseller. Card details never reach BeyonCRM. Prices may include tax for your country.</p>}
    </div>
  );
}
