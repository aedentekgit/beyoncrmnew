"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { PromptBar } from "./prompt-bar";

/** The box on the home page. What a visitor types travels through sign-up to the builder, so nothing is typed twice. */
export function SitePrompt({ signedIn }: { signedIn: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [text, setText] = useState("");
  const [short, setShort] = useState(false);
  const build = () => {
    const q = text.trim();
    if (q.length < 12) return setShort(true);
    const to = `/build?${new URLSearchParams({ q })}`;
    start(() => router.push(signedIn ? to : `/signup?next=${encodeURIComponent(to)}`));
  };
  return (
    <>
      <PromptBar value={text} onChange={(t) => { setText(t); setShort(false); }} onBuild={build} pending={pending} short={short} cta="Build my CRM" placeholder="We sell building materials to contractors…"
        className="shadow-[0_34px_60px_-40px_rgba(35,57,167,.8)] focus-within:ring-2 focus-within:ring-home-link" />
      <p id="prompt-help" role={short ? "alert" : undefined} className={`mt-4 text-[16px] ${short ? "text-[#a3261c]" : "text-ink-2"}`}>{short ? "Write a few more words about what you do." : "Free to build. No card needed."}</p>
    </>
  );
}
