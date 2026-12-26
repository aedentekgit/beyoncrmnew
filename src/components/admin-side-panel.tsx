"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { ArrowLeft, X } from "lucide-react";

/** Details beside a list. On small screens it takes the list's place. Escape closes it. */
export function SidePanel({ label, closeHref, children }: { label: string; closeHref: string; children: React.ReactNode }) {
  const router = useRouter();
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    box.current?.focus({ preventScroll: true });
    if (window.innerWidth < 1024) window.scrollTo({ top: 0 });
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector("dialog[open],[data-confirm-dialog],[role=menu]")) return;
      if ((e.target as HTMLElement)?.closest?.("input,textarea,select")) return;
      router.push(closeHref, { scroll: false });
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [closeHref, router]);
  return (
    <section ref={box} tabIndex={-1} aria-label={label}
      className="adm-panel relative min-w-0 rounded-[24px] bg-white outline-none lg:sticky lg:top-[76px] lg:max-h-[calc(100vh-96px)] lg:overflow-y-auto">
      <Link href={closeHref} scroll={false} aria-label="Close details" title="Close (Esc)" className="max-lg:hidden absolute right-4 top-4 z-10 size-9 grid place-items-center rounded-full text-[#33406f] hover:bg-[#eaf0ff]"><X className="size-[18px]" /></Link>
      <Link href={closeHref} scroll={false} className="lg:hidden inline-flex items-center gap-2 px-5 pt-5 text-[14px] font-medium text-home-link"><ArrowLeft className="size-4" /> Back to the list</Link>
      {children}
      {/* Shows there is more below; at the very end it only covers empty space. */}
      <div aria-hidden className="max-lg:hidden sticky bottom-0 h-12 -mt-6 bg-gradient-to-t from-white to-white/0 pointer-events-none" />
    </section>
  );
}
