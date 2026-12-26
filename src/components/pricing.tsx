import Link from "next/link";
import { Check } from "lucide-react";
import clsx from "clsx";
import { allPlans } from "@/lib/plans";
import { PlanFeatures } from "./plan-features";

/** The plans as Admin › Plans has them. */
export function PricingGrid({ signedIn, india }: { signedIn: boolean; india: boolean }) {
  return (
    <div className="grid gap-4 max-sm:gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {allPlans().map((p) => {
        const pick = p.id === "pro", soft = pick ? "text-[#d5dcf7]" : "text-muted";
        return (
          <section key={p.id} aria-label={`${p.name} plan`} className={clsx("reveal rounded-[28px] p-7 flex flex-col max-sm:p-5 max-sm:rounded-[26px] max-sm:grid max-sm:grid-cols-[auto_minmax(0,1fr)] max-sm:items-baseline max-sm:gap-x-2.5", pick ? "bg-home text-white" : "bg-white")}>
            <h3 className="text-[22px] tracking-[-0.025em] max-sm:col-span-2">{p.name}</h3>
            <p className={clsx("mt-1 text-[15.5px] xl:min-h-12 max-sm:col-span-2 max-sm:mt-0.5", soft)}>{p.tagline}</p>
            <p className="mt-4 text-[42px] leading-[1.2] font-medium tracking-[-0.045em] max-sm:mt-2.5 max-sm:text-[30px]">{india ? `₹${p.priceInr.toLocaleString("en-IN")}` : `$${p.priceUsd.toLocaleString("en-US")}`}</p>
            <p className={clsx("text-[15px] max-sm:text-[13.5px] max-sm:leading-[1.35]", soft)}>{(india ? p.priceInr : p.priceUsd) ? "a month, for each CRM" : "for as long as you like"}</p>
            <Link href={signedIn ? (p.id === "free" ? "/build" : "/app/settings/billing") : "/signup"}
              className={clsx("mt-6 max-sm:mt-4 max-sm:col-span-2 h-[50px] rounded-full text-[16px] font-medium inline-flex items-center justify-center transition-colors", pick ? "bg-white text-home hover:bg-[#dfe6ff]" : "bg-home text-white hover:bg-home-hover")}>{p.id === "free" ? "Start building" : `Choose ${p.name}`}</Link>
            <PlanFeatures name={p.name} dark={pick}>
              {p.features.map((f) => <li key={f} className="flex gap-2.5"><Check aria-hidden strokeWidth={2.4} className={clsx("mt-[3px] size-[18px] shrink-0", pick ? "text-home-accent" : "text-home-link")} /> {f}</li>)}
            </PlanFeatures>
          </section>
        );
      })}
    </div>
  );
}
