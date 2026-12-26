"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import clsx from "clsx";
import { LogOut } from "lucide-react";
import { TabBar, type Tab } from "./tab-bar";
import { Logo } from "./ui";

export interface NavPage { href: string; label: string; /** Something here needs attention: a dot, with this as its tooltip. */ dot?: string; /** Another address that belongs to this page. */ also?: string; /** Its place in the bottom menu on phones; without an icon it goes behind More. */ icon?: ReactNode; short?: string }

/** The bar on top of the admin console and the customer dashboard. `children` sit on the right. */
export function TopNav({ home, homeLabel, label, pages, more, build, children }: { home: string; homeLabel: string; label: string; pages: NavPage[]; /** What's behind More in the bottom menu on phones. */ more?: ReactNode; /** Sits in the middle of the bottom menu. */ build?: Tab; children: ReactNode }) {
  const path = usePathname();
  const nav = useRef<HTMLElement>(null);
  // On phones the menu scrolls sideways: keep the current page in view.
  useEffect(() => {
    const el = nav.current?.querySelector<HTMLElement>('[aria-current="page"]');
    if (el && nav.current) nav.current.scrollLeft = el.offsetLeft - 16;
  }, [path]);

  const isOn = (p: NavPage) => (p.href === home ? path === p.href : path.startsWith(p.href) || (!!p.also && path.startsWith(p.also)));
  const tabs: Tab[] = pages.filter((p) => p.icon).map((p) => ({ href: p.href, label: p.short ?? p.label, icon: p.icon, on: isOn(p), dot: !!p.dot }));
  if (build) tabs.splice(2, 0, build);

  return (
    <>
    <header className="sticky top-0 z-40 bg-white border-b border-[#dbe4ff] max-md:bg-[#eaf0ff] max-md:border-transparent max-md:pt-[env(safe-area-inset-top)]">
      <div className="max-w-[1640px] mx-auto px-4 sm:px-6 xl:px-8 pt-3 pb-3 flex flex-wrap items-center gap-x-3 gap-y-2.5">
        <Link href={home} aria-label={homeLabel} className="shrink-0 mr-2 rounded-lg"><Logo className="!text-[21px]" /></Link>
        <nav ref={nav} aria-label={label} className="relative flex gap-0.5 overflow-x-auto [scrollbar-width:none] max-lg:order-last max-lg:w-full max-lg:-mx-1 max-lg:px-1 max-md:hidden tab:[&>a]:h-11">
          {pages.map((p) => {
            const on = isOn(p);
            return (
              <Link key={p.href} href={p.href} aria-current={on ? "page" : undefined}
                className={clsx("h-10 px-4 rounded-full inline-flex items-center gap-2 text-[14.5px] whitespace-nowrap transition-colors", on ? "bg-home text-white font-medium" : "text-[#33406f] hover:bg-[#eaf0ff] hover:text-home")}>
                {p.label}
                {p.dot && <span className="size-1.5 rounded-full bg-[#f0a020]" title={p.dot}><span className="sr-only">{p.dot}</span></span>}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-2">{children}</div>
      </div>
    </header>
    <TabBar label={`${label} menu`} tabs={tabs} more={more ? { title: "More", on: !tabs.some((t) => t.on), dot: pages.some((p) => !p.icon && p.dot), children: more } : undefined} />
    </>
  );
}

export const menuRow = "group flex w-full items-center gap-3 h-12 px-2 rounded-2xl text-[15px] font-medium text-[#10193f] hover:bg-[#f0f4ff] cursor-pointer";
export const menuTile = "size-8 shrink-0 grid place-items-center rounded-[11px] bg-[#edf2ff] text-home-link group-hover:bg-white";

/** The round button with your initial, and the menu behind it. `children` is what sits between your name and Sign out. */
export function AccountMenu({ initial, title, sub, alert, logout, children }: { initial: string; title: string; sub: string; alert?: boolean; logout: () => Promise<void>; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); btn.current?.focus(); } };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);
  return (
    <div ref={box} className="relative">
      <button ref={btn} type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Your account"
        className="relative size-10 max-md:size-11 rounded-full bg-[#dbe2ff] max-md:bg-white text-home font-semibold text-[15px] cursor-pointer hover:bg-[#c9d3ff]">
        {initial}
        {alert && <span className="absolute right-0 top-0 size-3 rounded-full bg-[#f0a020] ring-2 ring-white" />}
      </button>
      {open && (
        <div className="absolute right-0 top-[52px] w-[336px] max-w-[calc(100vw-32px)] rounded-[24px] bg-white border border-[#dbe4ff] p-3 shadow-[0_28px_56px_-20px_rgba(16,25,63,.4)]">
          <div className="flex items-center gap-3 px-2 pt-1.5 pb-3.5">
            <span aria-hidden className="size-11 shrink-0 grid place-items-center rounded-full bg-home text-white text-[18px] font-medium">{initial}</span>
            <div className="min-w-0">
              <div className="text-[15.5px] font-medium tracking-[-0.01em] truncate" title={title}>{title}</div>
              <div className="text-[13.5px] text-[#55608a] truncate" title={sub}>{sub}</div>
            </div>
          </div>
          {children}
          <form action={logout}><button className={menuRow}><span className={menuTile}><LogOut className="size-4" /></span> Sign out</button></form>
        </div>
      )}
    </div>
  );
}
