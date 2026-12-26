"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import clsx from "clsx";
import { ArrowLeft, Code2, CreditCard, FileText, Globe, History, KeyRound, Palette, Settings, Shield, Users, Zap } from "lucide-react";
import { ListRow } from "./tab-bar";

const TABS = [
  ["", "Overview"], ["/team", "Team"], ["/forms", "Forms"], ["/automations", "Automations"], ["/branding", "Branding"], ["/domains", "Domains"], ["/security", "Security"],
  ["/api", "API"], ["/audit", "Activity"], ["/billing", "Plan and billing"], ["/studio", "Code Studio"], ["/general", "General"],
] as const;

export function CrmTabs({ id, studio }: { id: string; studio?: boolean }) {
  const path = usePathname();
  const base = `/app/crm/${id}`;
  const nav = useRef<HTMLElement>(null);
  // Where the tabs scroll sideways, keep the open one in view.
  useEffect(() => {
    const el = nav.current?.querySelector<HTMLElement>("[aria-current=page]");
    if (el && nav.current) nav.current.scrollLeft = el.offsetLeft - 16;
  }, [path]);
  return (
    <nav ref={nav} aria-label="CRM settings" className="relative flex gap-0.5 overflow-x-auto rounded-full bg-white p-1.5 [scrollbar-width:none] max-md:hidden tab:[&>a]:h-11">
      {TABS.filter(([href]) => studio || href !== "/studio").map(([href, label]) => {
        const active = href ? path.startsWith(base + href) : path === base;
        return (
          <Link key={href} href={base + href} aria-current={active ? "page" : undefined}
            className={clsx("shrink-0 inline-flex items-center h-10 px-4 rounded-full text-[14.5px] whitespace-nowrap transition-colors", active ? "bg-[#e4ebff] text-[#1c36b0] font-medium" : "text-ink-2 hover:bg-paper")}>{label}</Link>
        );
      })}
    </nav>
  );
}

/** What each settings page is for, for the list that replaces the tabs on phones. */
const ABOUT: Record<string, [ReactNode, string]> = {
  "/team": [<Users key="i" />, "Who can sign in, and what they can do"], "/forms": [<FileText key="i" />, "Collect records from your website"], "/automations": [<Zap key="i" />, "Tasks and alerts that run by themselves"], "/branding": [<Palette key="i" />, "Logo and colour"],
  "/domains": [<Globe key="i" />, "Your own web address"], "/security": [<Shield key="i" />, "Two-factor, networks and private fields"], "/api": [<KeyRound key="i" />, "Connect other software"], "/audit": [<History key="i" />, "Who changed what, and when"],
  "/billing": [<CreditCard key="i" />, "Your plan and payments"], "/studio": [<Code2 key="i" />, "Custom apps for this CRM"], "/general": [<Settings key="i" />, "Name, link, currency and deleting"],
};

/** On phones: every settings page as a list, shown on the overview. */
export function CrmSections({ id, studio }: { id: string; studio?: boolean }) {
  return (
    <nav aria-label="CRM settings" className="md:hidden rounded-[24px] bg-white px-4 py-1.5">
      {TABS.filter(([href]) => href && (studio || href !== "/studio")).map(([href, label]) => <ListRow key={href} href={`/app/crm/${id}${href}`} icon={ABOUT[href][0]} title={label} sub={ABOUT[href][1]} />)}
    </nav>
  );
}

/** The CRM's name and buttons. On phones only the overview shows them; other pages get a back button and their own title. */
export function CrmHead({ id, name, children }: { id: string; name: string; children: ReactNode }) {
  const path = usePathname(), base = `/app/crm/${id}`;
  const page = TABS.find(([href]) => href && path.startsWith(base + href));
  return (
    <>
      {page && (
        <div className="md:hidden mb-4 flex items-center gap-3">
          <Link href={base} aria-label={`Back to ${name}`} className="size-[46px] shrink-0 grid place-items-center rounded-full bg-white"><ArrowLeft className="size-5" /></Link>
          <div className="min-w-0"><div className="text-[23px] leading-tight font-medium tracking-[-0.03em] truncate">{page[1]}</div><div className="text-[14px] text-muted truncate">{name}</div></div>
        </div>
      )}
      <div className={page ? "max-md:hidden" : undefined}>{children}</div>
    </>
  );
}
