"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { ArrowRight, Loader2 } from "lucide-react";

/** Quick starts under the box: a click fills in a full description to edit. */
const STARTERS: [string, string][] = [
  ["Clinic", "A medical clinic: patients, appointments with doctors, treatments, invoices and follow-up reminders."],
  ["Real estate", "We're a real estate agency. Track property listings, buyer and seller enquiries, site visits, offers and closed deals."],
  ["Coaching", "A coaching institute: student enquiries, counselling calls, batches, course fees and enrolment status."],
  ["Agency", "A design agency: clients, projects with stages, proposals, invoices and monthly retainers."],
  ["B2B sales", "B2B sales team: leads from our website and LinkedIn, companies, contacts and deals with a 6-stage pipeline."],
  ["Wholesale", "We sell building materials to contractors. We send quotes, take orders and chase payments."],
];

/** The box on the home page. What a visitor types travels through sign-up to the builder, so nothing is typed twice. */
export function SitePrompt({ signedIn }: { signedIn: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [text, setText] = useState("");
  const [short, setShort] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);

  const build = () => {
    const q = text.trim();
    if (q.length < 12) { setShort(true); area.current?.focus(); return; }
    const to = `/build?${new URLSearchParams({ q })}`;
    start(() => router.push(signedIn ? to : `/signup?next=${encodeURIComponent(to)}`));
  };

  return (
    <>
      <form onSubmit={(e) => { e.preventDefault(); build(); }} className="text-left rounded-[24px] sm:rounded-[28px] bg-white text-[#10193f] shadow-[0_30px_60px_-42px_rgba(35,57,167,.6)] ring-1 ring-[#b9c6fb] focus-within:ring-2 focus-within:ring-home-link transition-shadow">
        <textarea ref={area} value={text} rows={2} maxLength={4000} aria-label="Describe your business" aria-invalid={short || undefined} aria-describedby="prompt-help"
          onChange={(e) => { setText(e.target.value); setShort(false); }}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); build(); } }}
          placeholder="We sell building materials to contractors. We send quotes, take orders and chase payments."
          className="block w-full resize-none bg-transparent px-5 sm:px-8 pt-5 sm:pt-7 pb-2 min-h-[124px] sm:min-h-[104px] text-[18px] sm:text-[20px] leading-[1.45] tracking-[-0.012em] outline-none placeholder:text-[#5c6792]" />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 pl-5 max-sm:pl-3.5 sm:pl-8 pr-3 max-sm:pr-3.5 sm:pr-[18px] pb-3 max-sm:pb-3.5 sm:pb-[18px]">
          <p id="prompt-help" role={short ? "alert" : undefined} className={clsx("text-[15px] max-sm:pl-1.5 sm:text-[16px]", short ? "text-[#a3261c]" : "text-muted")}>{short ? "Write a few more words about what you do." : "Free to build. No card needed."}</p>
          <button type="submit" disabled={pending} className="ml-auto max-sm:w-full h-[52px] sm:h-14 px-7 rounded-full bg-home text-white text-[16.5px] font-medium inline-flex items-center justify-center gap-2.5 hover:bg-home-hover cursor-pointer disabled:opacity-70">
            {pending ? <><Loader2 className="size-[18px] animate-spin" /> Opening</> : <>Build my CRM <ArrowRight className="size-[18px]" /></>}
          </button>
        </div>
      </form>
      <div className="mt-5 flex items-center gap-2.5 text-[15.5px] text-ink-2 overflow-x-auto [scrollbar-width:none] sm:flex-wrap sm:justify-center max-sm:-mx-5 max-sm:px-5">
        <span className="shrink-0 mr-1">Or start with</span>
        {STARTERS.map(([label, full]) => (
          <button key={label} type="button" onClick={() => { setText(full); setShort(false); area.current?.focus(); }}
            className="shrink-0 h-10 px-[18px] rounded-full bg-white text-home hover:bg-[#f3f5fe] hover:text-home-link cursor-pointer">{label}</button>
        ))}
      </div>
    </>
  );
}
