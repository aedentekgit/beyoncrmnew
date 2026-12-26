"use client";
import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { confirmDialog } from "./confirm-dialog";

type S = { error?: string; ok?: string } | undefined;

/** Change a CRM's plan straight from the table. Asks first, then shows the result as a tooltip. */
export function AdminPlanSelect({ crmName, plan, plans, action }: {
  crmName: string;
  plan: string;
  plans: { id: string; name: string; priceUsd: number }[];
  action: (s: S, fd: FormData) => Promise<S>;
}) {
  const [value, setValue] = useState(plan);
  const [msg, setMsg] = useState<string>();
  const [pending, start] = useTransition();
  const tone = value === "free" ? "bg-[#edf0fb] text-[#47527d]" : "bg-[#e4ebff] text-[#1c36b0]";
  return (
    <span className="inline-flex items-center gap-1.5" title={msg}>
      <select aria-label={`Plan for ${crmName}`} value={value} disabled={pending}
        onChange={async (e) => {
          const next = e.target.value;
          const p = plans.find((x) => x.id === next)!;
          const ok = await confirmDialog({
            title: `Move ${crmName} to ${p.name}?`,
            body: `Its limits change right away${p.priceUsd ? ` to the ${p.name} plan` : " to the Free plan, and the CRM goes offline for its team. Nothing is deleted"}. Nobody is charged, and a running Paddle or Stripe subscription isn't changed.`,
            confirmLabel: `Set ${p.name}`,
            tone: "default",
          });
          if (!ok) return;
          setValue(next);
          start(async () => {
            const fd = new FormData();
            fd.set("plan", next);
            const r = await action(undefined, fd);
            setMsg(r?.error ?? r?.ok);
            if (r?.error) setValue(plan);
          });
        }}
        className={`h-9 rounded-full border-0 pl-3.5 !pr-9 text-[13.5px] font-medium cursor-pointer disabled:opacity-60 ${tone}`}>
        {plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      {pending && <Loader2 className="size-3.5 animate-spin text-[#667085]" />}
    </span>
  );
}
