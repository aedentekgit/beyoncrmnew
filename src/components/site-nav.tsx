"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Menu, X } from "lucide-react";
import { Logo } from "./ui";

const LINKS = [["#how", "How it works"], ["#security", "Security"], ["#pricing", "Pricing"]] as const;

/** The website's menu: a white bar that floats above the page and stays there while scrolling. On phones the links open below it. */
export function SiteNav({ signedIn }: { signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  const bar = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!bar.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); toggle.current?.focus(); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", esc); };
  }, [open]);

  return (
    <div className="sticky top-3 sm:top-[18px] z-40 h-0 max-sm:before:absolute max-sm:before:inset-x-0 max-sm:before:-top-3 max-sm:before:h-[104px] max-sm:before:pointer-events-none max-sm:before:backdrop-blur-[10px] max-sm:before:[mask-image:linear-gradient(#000_60%,transparent)]">
      <header ref={bar} className="relative max-w-[1248px] mx-auto px-3 sm:px-6">
        <div className="h-16 sm:h-[72px] pl-5 sm:pl-[30px] pr-2 sm:pr-3 rounded-full bg-white shadow-[0_18px_44px_-26px_rgba(35,57,167,.55),0_1px_3px_rgba(35,57,167,.08)] flex md:grid md:grid-cols-[1fr_auto_1fr] items-center gap-1 text-[16px] text-ink-2">
          <Link href="/" aria-label="BeyonCRM home" className="w-fit rounded-lg"><Logo className="sm:!text-[25px]" /></Link>
          <nav aria-label="Main" className="max-md:hidden flex">
            {LINKS.map(([href, label]) => <a key={href} href={href} className="h-11 px-[18px] rounded-full inline-flex items-center hover:bg-[#eef2ff] hover:text-home">{label}</a>)}
          </nav>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            {!signedIn && <Link href="/login" className="max-sm:hidden h-11 px-4 rounded-full inline-flex items-center whitespace-nowrap hover:bg-[#eef2ff] hover:text-home">Sign in</Link>}
            <Link href={signedIn ? "/app" : "/signup"} className="h-12 px-5 sm:px-6 rounded-full bg-home text-white font-medium inline-flex items-center whitespace-nowrap hover:bg-home-hover">{signedIn ? <><span className="sm:hidden">Dashboard</span><span className="max-sm:hidden">Open dashboard</span></> : "Start free"}</Link>
            <button ref={toggle} type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="site-menu" aria-label={open ? "Close menu" : "Open menu"}
              className="md:hidden size-12 rounded-full grid place-items-center text-home hover:bg-[#eef2ff] cursor-pointer">{open ? <X className="size-[22px]" /> : <Menu className="size-[22px]" />}</button>
          </div>
        </div>
        <nav id="site-menu" aria-label="Menu" className={clsx("drop md:hidden absolute inset-x-3 sm:inset-x-6 top-[calc(100%+8px)] rounded-[26px] bg-white p-2.5 shadow-[0_30px_60px_-24px_rgba(19,29,79,.5)]", !open && "hidden")}>
          {[...LINKS, ...(signedIn ? [] : [["/login", "Sign in"] as const])].map(([href, label]) => <a key={href} href={href} onClick={() => setOpen(false)} className="h-[52px] px-4 rounded-[18px] flex items-center text-[17px] text-home hover:bg-[#eef2ff]">{label}</a>)}
        </nav>
      </header>
    </div>
  );
}
