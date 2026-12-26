import Link from "next/link";
import { CreditCard } from "lucide-react";
import { requireAdmin } from "@/lib/admin";
import { paymentProvider } from "@/lib/billing";
import { countRecords } from "@/lib/crm";
import { read } from "@/lib/db";
import { allPlans, planSettings } from "@/lib/plans";
import type { PlanId } from "@/lib/types";
import { PageTitle } from "@/components/admin-ui";
import { PlansForm } from "@/components/admin-plans-form";

export const metadata = { title: "Plans" };

export default async function Plans() {
  await requireAdmin("/admin/plans");
  const db = read(), provider = paymentProvider(), name = provider === "stripe" ? "Stripe" : "Paddle";
  const bytes = new Map<string, number>();
  for (const f of db.files) bytes.set(f.crmId, (bytes.get(f.crmId) ?? 0) + f.size);
  const use = db.crms.map((c) => ({ name: c.name, plan: c.plan, modules: Math.max(c.schema.modules.length, c.published?.modules.length ?? 0), seats: c.members.length + 1, records: countRecords(c.id), storageMb: (bytes.get(c.id) ?? 0) / 1048576 }));
  return (
    <>
      <PageTitle title="Plans" sub="What each plan costs and how much a CRM on it can have. Changes work as soon as you save, for new and existing CRMs, and show on your website and billing pages." />
      <div className="mb-4 rounded-[24px] bg-white px-5 py-4 flex items-start gap-3.5 text-[15px] text-[#33406f]">
        <span className="size-10 shrink-0 rounded-[13px] bg-[#fff4dc] text-[#8a5a00] grid place-items-center"><CreditCard className="size-5" /></span>
        <p className="self-center">
          {provider
            ? <>Customers are charged the price set in {name}, not the one on this page. When you change a price here, change it in {name} too.{provider === "paddle" && <> Then press <Link href="/admin/integrations?service=paddle" className="font-medium text-home-link hover:underline">Test connection</Link> to check that both match.</>}</>
            : <>Online payments aren&rsquo;t connected yet, so nobody is charged. When you <Link href="/admin/integrations?service=paddle" className="font-medium text-home-link hover:underline">connect Paddle</Link>, use the same prices there.</>}
        </p>
      </div>
      <PlansForm saved={planSettings()} included={Object.fromEntries(allPlans().map((p) => [p.id, p.included])) as Record<PlanId, string[]>} use={use} />
    </>
  );
}
