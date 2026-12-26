import Link from "next/link";
import { Check } from "lucide-react";
import clsx from "clsx";
import { allPlans } from "@/lib/plans";

/** The plans as Admin › Plans has them. */
export function PricingGrid({ signedIn }: { signedIn: boolean }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {allPlans().map((p) => {
        const pick = p.id === "pro", soft = pick ? "text-[#d5dcf7]" : "text-muted";
        return (
          <section key={p.id} aria-label={`${p.name} plan`} className={clsx("rounded-[28px] p-7 flex flex-col", pick ? "bg-home text-white" : "bg-white")}>
            <h3 className="text-[22px] tracking-[-0.025em]">{p.name}</h3>
            <p className={clsx("mt-1 text-[15.5px] xl:min-h-12", soft)}>{p.tagline}</p>
            <p className="mt-4 text-[42px] leading-[1.2] font-medium tracking-[-0.045em]">₹{p.priceInr.toLocaleString("en-IN")}</p>
            <p className={clsx("text-[15px]", soft)}>{p.priceUsd ? `a month, or $${p.priceUsd.toLocaleString("en-US")} outside India` : "for as long as you like"}</p>
            <Link href={signedIn ? (p.id === "free" ? "/build" : "/app/settings/billing") : "/signup"}
              className={clsx("mt-6 h-[50px] rounded-full text-[16px] font-medium inline-flex items-center justify-center text-home", pick ? "bg-home-accent hover:bg-white" : "bg-[#e4e9ff] hover:bg-[#d3dbff]")}>{p.id === "free" ? "Start building" : `Choose ${p.name}`}</Link>
            <ul className="mt-6 space-y-2.5 text-[16px]">
              {p.features.map((f) => <li key={f} className="flex gap-2.5"><Check aria-hidden strokeWidth={2.4} className={clsx("mt-[3px] size-[18px] shrink-0", pick ? "text-home-accent" : "text-home-link")} /> {f}</li>)}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
