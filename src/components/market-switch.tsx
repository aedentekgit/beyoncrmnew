"use client";
import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";

const remember = (india: boolean) => { document.cookie = `market=${india ? "in" : "intl"}; path=/; max-age=31536000; samesite=lax`; };

/** Rupees or dollars. When the server couldn't tell where a visitor is, their clock's time zone settles it on the first visit. */
export function MarketSwitch({ india, sure }: { india: boolean; sure: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const pick = (v: boolean) => { remember(v); start(() => router.refresh()); };
  useEffect(() => {
    if (sure) return;
    const here = /^Asia\/(Kolkata|Calcutta)$/.test(Intl.DateTimeFormat().resolvedOptions().timeZone);
    if (here !== india) pick(here);
  }, [sure]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div role="group" aria-label="Show prices for" className={clsx("w-fit rounded-full bg-white ring-1 ring-[#dde4fb] p-1 flex text-[15.5px] transition-opacity", pending && "opacity-60")}>
      {([[true, "₹", "India"], [false, "$", "Other countries"]] as const).map(([v, sign, label]) => (
        <button key={label} type="button" aria-pressed={india === v} onClick={() => india !== v && pick(v)} className={clsx("h-11 px-5 rounded-full inline-flex items-center gap-2 whitespace-nowrap cursor-pointer", india === v ? "bg-home text-white font-medium" : "text-ink-2 hover:bg-[#eef2ff]")}><span aria-hidden>{sign}</span> {label}</button>
      ))}
    </div>
  );
}
