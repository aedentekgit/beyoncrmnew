"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { PromptBar, STARTERS } from "./prompt-bar";

/** The box on the dashboard. It opens the AI builder, which asks a few quick questions before it builds. */
export function PromptBuilder() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [text, setText] = useState("");
  const [short, setShort] = useState(false);
  const write = (t: string) => { setText(t); setShort(false); };
  const build = () => {
    const q = text.trim();
    if (q.length < 12) return setShort(true);
    start(() => router.push(`/build?${new URLSearchParams({ q })}`));
  };
  return (
    <div>
      <PromptBar value={text} onChange={write} onBuild={build} pending={pending} short={short} cta="Build it" placeholder="Describe your business in a sentence or two" className="max-w-[900px] focus-within:ring-4 focus-within:ring-white/30" />
      <p id="prompt-help" role={short ? "alert" : undefined} className={short ? "mt-3 sm:pl-7 text-[15px] text-[#ffd9a0]" : "sr-only"}>{short ? "Write a few more words about what you do." : "Press Enter to build"}</p>
      <div role="group" aria-label="Start from an example" className="mt-4 grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-2">
        <span aria-hidden className="max-sm:hidden mr-1 text-[15px] text-[#dfe6ff]">Try</span>
        {STARTERS.map(([label, full]) => (
          <button key={label} type="button" aria-pressed={text === full} onClick={() => write(full)}
            className={clsx("h-11 sm:h-10 px-2 sm:px-4 rounded-[15px] sm:rounded-full text-[14.5px] sm:text-[15px] whitespace-nowrap cursor-pointer", text === full ? "bg-white text-home font-medium" : "bg-white/[.16] text-white hover:bg-white/25")}>{label}</button>
        ))}
      </div>
    </div>
  );
}
