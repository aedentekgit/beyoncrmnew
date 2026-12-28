"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { ArrowRight, GraduationCap, House, Loader2, Stethoscope } from "lucide-react";
import { STARTERS } from "./prompt-bar";

/** Examples to start from, beside the box on tablets and computers. */
const EXAMPLES = ([["Clinic", Stethoscope], ["Real estate", House], ["Coaching", GraduationCap]] as const).map(([name, icon]) => ({ name, Icon: icon, text: STARTERS.find(([n]) => n === name)![1] }));

/** Sent by the business cards further down the page, with the example to write in the box, or nothing to only come back to it. */
export const TRY_EXAMPLE = "site:try-example";

/** The box on the home page. What a visitor types travels through sign-up to the builder, so nothing is typed twice. */
export function SitePrompt({ signedIn }: { signedIn: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [text, setText] = useState("");
  const [short, setShort] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { const a = area.current; if (a) { a.style.height = "auto"; a.style.height = `${a.scrollHeight}px`; } }, [text]);
  const write = (t: string) => { setText(t); setShort(false); };
  useEffect(() => {
    const tryIt = (e: Event) => {
      const { detail } = e as CustomEvent<string>;
      if (detail) write(detail);
      window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      // On touch screens the keyboard would cover the button, so there the cursor goes in only when there's something to write.
      if (!detail || matchMedia("(pointer: fine)").matches) area.current?.focus({ preventScroll: true });
    };
    window.addEventListener(TRY_EXAMPLE, tryIt);
    return () => window.removeEventListener(TRY_EXAMPLE, tryIt);
  }, []);
  const build = () => {
    const q = text.trim();
    if (q.length < 12) { setShort(true); area.current?.focus(); return; }
    const to = `/build?${new URLSearchParams({ q })}`;
    start(() => router.push(signedIn ? to : `/signup?next=${encodeURIComponent(to)}`));
  };
  return (
    <>
      <form onSubmit={(e) => { e.preventDefault(); build(); }}
        className="rounded-[26px] sm:rounded-[28px] bg-white p-3 sm:p-3.5 text-left text-ink shadow-[0_40px_70px_-34px_rgba(19,29,79,.55),0_0_0_1px_rgba(47,79,224,.08)] transition-shadow focus-within:ring-2 focus-within:ring-[#2f4fe0]">
        <textarea ref={area} name="prompt" aria-label="Describe your business" aria-invalid={short || undefined} aria-describedby="prompt-help" rows={1} maxLength={4000}
          value={text} onChange={(e) => write(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); build(); } }}
          placeholder="We sell building materials to contractors…"
          className="block w-full min-h-[46px] sm:min-h-[72px] max-h-[170px] resize-none bg-transparent px-2 sm:px-3 pt-1.5 sm:pt-2.5 pb-3 text-[16px] sm:text-[19px] leading-[27px] tracking-[-0.015em] outline-none placeholder:text-[#727ca3] [scrollbar-width:none]" />
        <div className="flex max-sm:flex-col-reverse items-center justify-between gap-x-3 gap-y-2.5">
          <p id="prompt-help" role={short ? "alert" : undefined} className={clsx("text-[14.5px] sm:text-[15px] sm:pl-3 max-sm:pb-0.5", short ? "text-[#a3261c]" : "text-muted")}>{short ? "Write a few more words about what you do." : "Free to build. No card needed."}</p>
          <button type="submit" disabled={pending} className="max-sm:w-full shrink-0 h-[54px] px-[26px] rounded-full bg-[#2f4fe0] text-white text-[17px] font-medium inline-flex items-center justify-center gap-2.5 whitespace-nowrap hover:bg-[#2541c2] cursor-pointer disabled:opacity-70">
            {pending ? <><Loader2 className="size-[18px] animate-spin" /> Opening</> : <>Build my CRM <ArrowRight className="size-[18px]" /></>}
          </button>
        </div>
      </form>
      <div role="group" aria-label="Start from an example" className="max-sm:hidden mt-[18px] flex justify-center lg:justify-start gap-2.5">
        {EXAMPLES.map(({ name, Icon, text: full }) => (
          <button key={name} type="button" aria-pressed={text === full} onClick={() => { write(full); area.current?.focus(); }}
            className={clsx("h-[46px] px-[18px] rounded-full text-[16px] inline-flex items-center gap-2 whitespace-nowrap cursor-pointer", text === full ? "bg-home text-white" : "bg-white/80 text-home hover:bg-white")}><Icon aria-hidden className="size-[18px]" /> {name}</button>
        ))}
      </div>
    </>
  );
}
