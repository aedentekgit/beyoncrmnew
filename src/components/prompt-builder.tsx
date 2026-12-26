"use client";
import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { ArrowRight, Loader2, Sparkles, Tag, LayoutTemplate } from "lucide-react";

/** Quick starts under the box: a click fills in a full description to edit. */
const STARTERS: [string, string][] = [
  ["Real estate", "We're a real estate agency. Track property listings, buyer and seller enquiries, site visits, offers and closed deals."],
  ["Clinic", "A medical clinic: patients, appointments with doctors, treatments, invoices and follow-up reminders."],
  ["Coaching", "A coaching institute: student enquiries, counselling calls, batches, course fees and enrolment status."],
  ["Agency", "A design agency: clients, projects with stages, proposals, invoices and monthly retainers."],
  ["B2B sales", "B2B sales team: leads from our website and LinkedIn, companies, contacts and deals with a 6-stage pipeline."],
  ["Wholesale", "A building materials wholesaler: contractor accounts, quotes, orders, deliveries and payment follow-ups."],
];

const EXAMPLES = [
  "We're a real estate agency in Pune. Track property listings, buyer enquiries, site visits and bookings.",
  "B2B SaaS sales team: leads from our website and LinkedIn, companies, deals with a 6-stage pipeline and deal value.",
  "A coaching institute: student enquiries, counselling calls, course fees and enrolment status.",
  "A building materials wholesaler: contractor accounts, quotes, orders and reorder reminders.",
  "A design agency: clients, projects with stages, invoices and monthly retainers.",
];

export function PromptBuilder({ aiOn }: { aiOn: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [text, setText] = useState("");
  const [crmName, setCrmName] = useState("");
  const [showName, setShowName] = useState(false);
  const [ex, setEx] = useState(0);
  const area = useRef<HTMLTextAreaElement>(null);
  const ready = text.trim().length >= 12;

  const inspire = () => {
    setText(EXAMPLES[ex % EXAMPLES.length]);
    setEx((i) => i + 1);
    area.current?.focus();
  };

  return (
    <div className="flex-1 flex flex-col">
    {/* Opens the AI builder, which asks a few quick questions and then builds the draft. */}
    <form onSubmit={(e) => {
      e.preventDefault();
      if (!ready) return;
      const q = new URLSearchParams({ q: text.trim() });
      if (crmName.trim()) q.set("name", crmName.trim());
      start(() => router.push(`/build?${q}`));
    }} className="flex-1 flex flex-col rounded-[22px] bg-white text-ink focus-within:ring-4 focus-within:ring-white/35 transition">
      <textarea ref={area} name="prompt" aria-label="Describe the CRM you want" value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={4000}
        onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && ready) e.currentTarget.form?.requestSubmit(); }}
        placeholder="Ask BeyonCRM to build a CRM for…"
        className="block w-full flex-1 resize-none bg-transparent px-4 sm:px-5 pt-4 sm:pt-5 pb-3 text-[16px] leading-relaxed outline-none placeholder:text-faint min-h-[104px]" />

      {showName && (
        <div className="px-4 sm:px-5 pb-3">
          <input name="name" autoFocus placeholder="CRM name (optional)" maxLength={60} value={crmName} onChange={(e) => setCrmName(e.target.value)}
            className="h-10 w-full max-w-xs rounded-[14px] border border-line-strong bg-white px-3.5 text-[14px] outline-none focus:border-brand focus:bg-white" />
        </div>
      )}

      <div className="flex items-center gap-0.5 sm:gap-1 px-2.5 pb-2.5">
        <ToolButton onClick={() => setShowName((s) => !s)} active={showName} title="Name your CRM"><Tag className="size-4" /> <span className="max-sm:hidden">Name</span></ToolButton>
        <ToolButton onClick={inspire} title="Fill in an example"><Sparkles className="size-4" /> <span className="max-sm:hidden">Inspire me</span></ToolButton>
        <Link href="/app/templates" title="Templates" className="inline-flex items-center gap-1.5 h-10 px-3 rounded-full text-[14px] text-ink-2 hover:bg-paper transition"><LayoutTemplate className="size-4" /> <span className="max-sm:hidden">Templates</span></Link>
        {!aiOn && <span className="max-xl:hidden ml-2 text-[13px] text-muted" title="The AI isn't connected, so the closest template is used.">Uses the closest template</span>}
        <button type="submit" disabled={!ready || pending}
          className={clsx(
            "ml-auto inline-flex items-center gap-1.5 h-11 pl-5 pr-4 rounded-full text-[15px] font-medium transition cursor-pointer",
            "bg-home text-white hover:bg-home-hover disabled:bg-[#e4ebff] disabled:text-[#55608a] disabled:cursor-not-allowed",
          )}>
          {pending ? <><Loader2 className="size-4 animate-spin" /> Opening…</> : <>Build it <ArrowRight className="size-4" /></>}
        </button>
      </div>
    </form>
    <div className="mt-4 flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] max-sm:-mx-5 max-sm:px-5 sm:flex-wrap">
      <span className="shrink-0 text-[14px] text-[#e4eaff]">Try</span>
      {STARTERS.map(([label, full]) => (
        <button key={label} type="button" onClick={() => { setText(full); area.current?.focus(); }}
          className="shrink-0 h-9 px-4 rounded-full bg-white/12 text-white text-[14px] hover:bg-white/20 transition cursor-pointer">
          {label}
        </button>
      ))}
    </div>
    </div>
  );
}

function ToolButton({ children, onClick, active, title }: { children: React.ReactNode; onClick: () => void; active?: boolean; title?: string }) {
  return (
    <button type="button" onClick={onClick} title={title}
      className={clsx("inline-flex items-center gap-1.5 h-10 px-3 rounded-full text-[14px] transition cursor-pointer", active ? "bg-brand-soft text-brand-ink" : "text-ink-2 hover:bg-paper")}>
      {children}
    </button>
  );
}
