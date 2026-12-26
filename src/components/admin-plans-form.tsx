"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import clsx from "clsx";
import { AlertCircle, Check, CheckCircle2, Info, Loader2, RotateCcw } from "lucide-react";
import { resetPlans, savePlans } from "@/app/admin/actions";
import { DEFAULT_SETTINGS, overPlan, PLAN_IDS, PLAN_NAMES, planSettingsProblem, type PlanNumber, type PlanSettings, type PlanUse, type PlanValues } from "@/lib/plans-core";
import type { PlanId } from "@/lib/types";
import { confirmDialog } from "./confirm-dialog";

/** What's typed in each box, by "pro.modules". Kept as text so a half-typed number is never lost. */
type Boxes = Record<string, string>;

const ROWS: { title: string; rows: { key: PlanNumber; label: string; before?: string; after?: string }[] }[] = [
  { title: "Price a month, for each CRM", rows: [{ key: "priceUsd", label: "US dollars", before: "$" }, { key: "priceInr", label: "Indian rupees", before: "₹" }] },
  { title: "What one CRM can have", rows: [{ key: "modules", label: "Modules" }, { key: "seats", label: "People" }, { key: "records", label: "Records" }, { key: "storageMb", label: "File space", after: "GB" }] },
];

const toBoxes = (s: PlanSettings): Boxes => ({
  freeCrms: String(s.freeCrms),
  ...Object.fromEntries(PLAN_IDS.flatMap((id) => (Object.entries(s.plans[id]) as [keyof PlanValues, string | number][]).map(([k, v]) => [
    `${id}.${k}`, typeof v === "string" ? v : k === "storageMb" ? (v / 1000).toLocaleString("en-US", { maximumFractionDigits: 3 }) : v.toLocaleString(k === "priceInr" ? "en-IN" : "en-US"),
  ]))),
});
/** "10,000" → 10000. An empty or unreadable box becomes NaN, which the check points at. */
const number = (t: string) => { const c = t.replace(/[,\s]/g, ""); return /^\d+(\.\d+)?$/.test(c) ? Number(c) : NaN; };
const fromBoxes = (b: Boxes): PlanSettings => ({
  freeCrms: number(b.freeCrms),
  plans: Object.fromEntries(PLAN_IDS.map((id) => {
    const n = (k: PlanNumber) => number(b[`${id}.${k}`]);
    return [id, { priceUsd: n("priceUsd"), priceInr: n("priceInr"), tagline: b[`${id}.tagline`], modules: n("modules"), seats: n("seats"), records: n("records"), storageMb: Math.round(n("storageMb") * 1000) }];
  })) as Record<PlanId, PlanValues>,
});

export function PlansForm({ saved, included, use }: { saved: PlanSettings; included: Record<PlanId, string[]>; use: PlanUse[] }) {
  const router = useRouter();
  const [base, setBase] = useState(() => toBoxes(saved));
  const [boxes, setBoxes] = useState(base);
  const [problem, setProblem] = useState<{ error: string; field?: string }>();
  const [done, setDone] = useState<string>();
  const [pending, start] = useTransition();
  const dirty = Object.keys(base).some((k) => boxes[k].trim() !== base[k]);
  const now = fromBoxes(boxes);
  const standard = toBoxes(DEFAULT_SETTINGS);
  const changed = Object.keys(base).some((k) => base[k] !== standard[k]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = (k: string, v: string) => { setBoxes((b) => ({ ...b, [k]: v })); setDone(undefined); if (problem?.field === k) setProblem(undefined); };
  const fail = (p: { error: string; field?: string }) => {
    setProblem(p);
    if (p.field) document.getElementById(p.field)?.focus();
  };
  const finish = (r: Awaited<ReturnType<typeof savePlans>>) => {
    if ("error" in r) return fail(r);
    const b = toBoxes(r.settings);
    setBase(b); setBoxes(b); setProblem(undefined); setDone(r.ok);
    router.refresh();
  };
  const send = (run: () => ReturnType<typeof savePlans>) => start(async () => finish(await run().catch(() => ({ error: "Couldn't save. Check your connection and try again." }))));
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const p = planSettingsProblem(now);
    if (p) return fail(p);
    send(() => savePlans(now));
  };
  const reset = async () => {
    if (await confirmDialog({ title: "Go back to the standard plans?", body: "Every price, limit and description on this page returns to what BeyonCRM came with. Your customers' CRMs stay on the plan they have.", confirmLabel: "Use standard plans", tone: "default" })) send(resetPlans);
  };

  const box = (k: string) => clsx("h-11 rounded-[14px] border bg-white flex items-center px-3.5 text-[15px] focus-within:border-home-link", problem?.field === k ? "border-[#d23b2e]" : boxes[k].trim() !== base[k] ? "border-home-link" : "border-[#cbd7fb]");
  const row = (k: string, label: string, plan: string, o: { before?: string; after?: string } = {}) => (
    <div key={k} className="flex items-center gap-3">
      <label htmlFor={k} className="flex-1 min-w-0 text-[15px] text-[#33406f]"><span className="sr-only">{plan}: </span>{label}</label>
      <span className={clsx(box(k), "w-[142px] xl:max-2xl:w-[118px] shrink-0 gap-1.5")}>
        {o.before && <span className="text-[#55608a]">{o.before}</span>}
        <input id={k} value={boxes[k]} onChange={(e) => set(k, e.target.value)} inputMode={k.endsWith("storageMb") ? "decimal" : "numeric"} autoComplete="off" aria-invalid={problem?.field === k || undefined}
          className="w-full min-w-0 bg-transparent text-right tabular-nums outline-none" />
        {o.after && <span className="text-[#55608a]">{o.after}</span>}
      </span>
    </div>
  );

  return (
    <form onSubmit={save} noValidate>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {PLAN_IDS.map((id) => {
          const n = use.filter((u) => u.plan === id).length, over = overPlan(use, id, now.plans[id]);
          return (
            <section key={id} aria-label={`${PLAN_NAMES[id]} plan`} className="rounded-[24px] bg-white p-5 sm:p-6 xl:max-2xl:p-5 flex flex-col">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-[22px] font-medium tracking-[-0.025em]">{PLAN_NAMES[id]}</h2>
                <Link href={`/admin/crms?plan=${id}`} className="text-[14px] text-home-link hover:underline">{n} CRM{n === 1 ? "" : "s"}</Link>
              </div>
              <label htmlFor={`${id}.tagline`} className="mt-3 mb-1.5 text-[14px] text-[#55608a]">Short description</label>
              <span className={box(`${id}.tagline`)}><input id={`${id}.tagline`} value={boxes[`${id}.tagline`]} maxLength={80} onChange={(e) => set(`${id}.tagline`, e.target.value)} className="w-full min-w-0 bg-transparent outline-none" /></span>
              {ROWS.map((g) => (
                <div key={g.title} className="mt-6">
                  <h3 className="mb-2.5 text-[14px] text-[#55608a]">{g.title}</h3>
                  {id === "free" && g.rows[0].key === "priceUsd"
                    ? <p className="md:h-[98px] text-[28px] font-medium tracking-[-0.03em]">Free</p>
                    : <div className="space-y-2.5">{g.rows.map((r) => row(`${id}.${r.key}`, r.label, PLAN_NAMES[id], r))}</div>}
                </div>
              ))}
              {over.length > 0 && (
                <p role="status" className="mt-4 rounded-[16px] bg-[#fff4dc] px-3.5 py-3 text-[14px] leading-snug text-[#6b4200]">
                  {over.length === 1 ? `${over[0].name} already uses` : `${over.slice(0, 2).map((u) => u.name).join(", ")}${over.length > 2 ? ` and ${over.length - 2} more` : ""} already use`} more than this. Nothing is deleted, but {over.length === 1 ? "it" : "they"} can&rsquo;t add more.
                </p>
              )}
              <div className="mt-6 pt-5 border-t border-[#e6ecff]">
                <h3 className="mb-2.5 text-[14px] text-[#55608a]">Always included</h3>
                <ul className="space-y-1.5 text-[14.5px] text-[#33406f]">{included[id].map((f) => <li key={f} className="flex gap-2"><Check aria-hidden className="mt-[3px] size-4 shrink-0 text-home-link" /> {f}</li>)}</ul>
              </div>
              {id === "free" && <div className="mt-6 pt-5 border-t border-[#e6ecff]">{row("freeCrms", "Free CRMs per account", "Free")}</div>}
            </section>
          );
        })}
      </div>

      <div className={clsx("mt-4 rounded-[24px] bg-white p-3 pl-5 flex flex-wrap items-center gap-x-4 gap-y-3 z-20", (dirty || problem) && "sticky bottom-3 shadow-[0_18px_44px_-18px_rgba(16,25,63,.45)]")}>
        <p role={problem ? "alert" : "status"} className={clsx("flex-1 basis-[240px] min-w-0 flex items-start gap-2 text-[15px]", problem ? "text-[#a3261c]" : done ? "text-[#0a5c40]" : "text-[#55608a]")}>
          {problem ? <><AlertCircle className="mt-0.5 size-[18px] shrink-0" /> {problem.error}</> : done && !dirty ? <><CheckCircle2 className="mt-0.5 size-[18px] shrink-0" /> {done}</> : dirty ? "You have changes that aren't saved yet." : <><Info className="mt-0.5 size-[18px] shrink-0" /> Change any box, then save.</>}
        </p>
        <div className="flex flex-wrap gap-2">
          {dirty ? <button type="button" disabled={pending} onClick={() => { setBoxes(base); setProblem(undefined); }} className="h-11 px-5 rounded-full bg-[#eaf0ff] text-[15px] font-medium hover:bg-[#dbe4ff] cursor-pointer">Undo changes</button>
            : changed && <button type="button" disabled={pending} onClick={() => void reset()} className="h-11 px-5 rounded-full bg-[#eaf0ff] text-[15px] font-medium inline-flex items-center gap-2 hover:bg-[#dbe4ff] cursor-pointer"><RotateCcw className="size-4" /> Use standard plans</button>}
          <button type="submit" disabled={pending || !dirty} className="h-11 px-6 rounded-full bg-home text-white text-[15px] font-medium inline-flex items-center gap-2 cursor-pointer hover:bg-home-hover disabled:opacity-45 disabled:cursor-default">{pending && <Loader2 className="size-4 animate-spin" />} Save changes</button>
        </div>
      </div>
    </form>
  );
}
