"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import clsx from "clsx";
import { ChevronRight, Ellipsis } from "lucide-react";
import { Sheet } from "./sheet";

export interface Tab { href: string; label: string; icon: ReactNode; on: boolean; /** Something here needs attention. */ dot?: boolean }

/** The menu at the bottom of the screen on phones. What doesn't fit goes in a panel behind More. */
export function TabBar({ label, tabs, more }: { label: string; tabs: Tab[]; more?: { title: string; on: boolean; dot?: boolean; children: ReactNode } }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  const item = (on: boolean) => clsx("tabbar-item", on && "is-on");
  const dot = <span className="absolute right-3 top-0.5 size-2.5 rounded-full bg-[#d23b2e] ring-2 ring-white"><span className="sr-only">Something new</span></span>;
  return (
    <>
      <nav aria-label={label} className="tabbar">
        {tabs.map((t) => <Link key={t.href} href={t.href} aria-current={t.on ? "page" : undefined} className={item(t.on)}><span className="tabbar-icon">{t.icon}{t.dot && dot}</span><span className="max-w-full truncate">{t.label}</span></Link>)}
        {more && <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className={item(more.on || open)}><span className="tabbar-icon"><Ellipsis />{more.dot && dot}</span><span>More</span></button>}
      </nav>
      {more && <Sheet open={open} onClose={() => setOpen(false)} title={more.title}>{more.children}</Sheet>}
    </>
  );
}

/** One line of an app-style list: a tinted icon, a name, a short explanation. */
export function ListRow({ href, icon, title, sub, end, target }: { href: string; icon: ReactNode; title: string; sub?: ReactNode; end?: ReactNode; target?: string }) {
  return <Link href={href} target={target} className="list-row"><RowBody icon={icon} title={title} sub={sub} end={end} /></Link>;
}
export function RowBody({ icon, title, sub, end }: { icon: ReactNode; title: string; sub?: ReactNode; end?: ReactNode }) {
  return (
    <>
      <span aria-hidden className="list-icon">{icon}</span>
      <span className="min-w-0 flex-1"><span className="block text-[16px] font-medium truncate">{title}</span>{sub && <span className="block text-[14px] text-muted truncate">{sub}</span>}</span>
      {end ?? <ChevronRight aria-hidden className="size-[19px] shrink-0 text-faint" />}
    </>
  );
}
