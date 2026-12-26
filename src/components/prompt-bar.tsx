"use client";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { ArrowRight, Loader2, Sparkles } from "lucide-react";

/** One-click descriptions, for people who'd rather edit than start from nothing. */
export const STARTERS: [string, string][] = [
  ["Real estate", "We're a real estate agency. Track property listings, buyer and seller enquiries, site visits, offers and closed deals."],
  ["Clinic", "A medical clinic: patients, appointments with doctors, treatments, invoices and follow-up reminders."],
  ["Coaching", "A coaching institute: student enquiries, counselling calls, batches, course fees and enrolment status."],
  ["Agency", "A design agency: clients, projects with stages, proposals, invoices and monthly retainers."],
  ["B2B sales", "B2B sales team: leads from our website and LinkedIn, companies, contacts and deals with a 6-stage pipeline."],
  ["Wholesale", "A building materials wholesaler: contractor accounts, quotes, orders, deliveries and payment follow-ups."],
];

/** The box where a business is described, on the website and the dashboard. One line that grows with what's typed; the star fills in an example. */
export function PromptBar({ value, onChange, onBuild, cta, placeholder, pending, short, className }: {
  value: string; onChange: (v: string) => void; onBuild: () => void; cta: string; placeholder: string; pending: boolean;
  /** Set after a try with too few words: marks the box and moves the cursor back into it. */
  short: boolean; className?: string;
}) {
  const [ex, setEx] = useState(0);
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { const a = area.current; if (a) { a.style.height = "auto"; a.style.height = `${a.scrollHeight}px`; } }, [value]);
  useEffect(() => { if (short) area.current?.focus(); }, [short]);
  return (
    <form onSubmit={(e) => { e.preventDefault(); onBuild(); }}
      className={clsx("rounded-[26px] sm:rounded-[40px] bg-white p-3 flex max-sm:flex-wrap items-center sm:items-end gap-x-1 text-left text-ink transition-shadow", className)}>
      <button type="button" onClick={() => { onChange(STARTERS[ex % STARTERS.length][1]); setEx((i) => i + 1); area.current?.focus(); }} aria-label="Fill in an example" title="Fill in an example"
        className="max-sm:order-2 shrink-0 size-12 grid place-items-center rounded-full text-home-link hover:bg-[#eaf0ff] cursor-pointer"><Sparkles className="size-[21px]" /></button>
      <textarea ref={area} name="prompt" aria-label="Describe your business" aria-invalid={short || undefined} aria-describedby="prompt-help" rows={1} maxLength={4000}
        value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); onBuild(); } }}
        placeholder={placeholder}
        className="flex-1 max-sm:basis-full min-w-0 max-h-[180px] max-sm:min-h-[80px] resize-none bg-transparent px-2 max-sm:pt-2.5 max-sm:pb-3 sm:py-[10.5px] text-[17px] sm:text-[18px] leading-[27px] outline-none placeholder:text-faint [scrollbar-width:none]" />
      <button type="submit" disabled={pending} className="max-sm:order-3 max-sm:ml-auto shrink-0 h-12 sm:h-[50px] pl-6 pr-5 rounded-full bg-home text-white text-[16px] font-medium inline-flex items-center gap-2.5 whitespace-nowrap hover:bg-home-hover cursor-pointer disabled:opacity-70">
        {pending ? <><Loader2 className="size-[18px] animate-spin" /> Opening</> : <>{cta} <ArrowRight className="size-[18px]" /></>}
      </button>
    </form>
  );
}
