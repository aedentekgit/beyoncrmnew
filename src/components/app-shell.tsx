"use client";
import Link from "next/link";
import { useMemo, type ReactNode } from "react";
import { ExternalLink, House, Layers, LayoutTemplate, LifeBuoy, Plus, Settings, Sparkles, UserRound } from "lucide-react";
import { CommandPalette, type PaletteHit } from "./command-palette";
import { AccountMenu, menuRow, menuTile, TopNav } from "./top-nav";

export interface ShellCrm { id: string; name: string; color: string; state: string; href: string }

const NAV = [
  { href: "/app", label: "Home", icon: <House /> },
  { href: "/app/crms", label: "My CRMs", also: "/app/crm/", icon: <Layers /> },
  { href: "/app/templates", label: "Templates", icon: <LayoutTemplate /> },
  { href: "/app/settings", label: "Settings", short: "Account", icon: <UserRound /> },
];

const PAGES: (PaletteHit & { words: string })[] = [
  { kind: "Action", title: "New CRM", sub: "Describe your business and the AI drafts it", href: "/build", words: "create build new crm ai" },
  { kind: "Page", title: "My CRMs", sub: "Every CRM you own or belong to", href: "/app/crms", words: "all crms list" },
  { kind: "Page", title: "Templates", sub: "Start from a ready-made CRM", href: "/app/templates", words: "templates examples start" },
  { kind: "Setting", title: "Profile and email", sub: "Your name and sign-in email", href: "/app/settings", words: "profile name email account" },
  { kind: "Setting", title: "Password and security", sub: "Password, two-factor, devices", href: "/app/settings/security", words: "password security two-factor 2fa mfa sessions devices" },
  { kind: "Setting", title: "Notifications", sub: "Which emails you get", href: "/app/settings/notifications", words: "notifications emails alerts" },
  { kind: "Setting", title: "Preferences", sub: "Date format and time zone", href: "/app/settings/preferences", words: "preferences date time zone currency" },
  { kind: "Setting", title: "Billing", sub: "Plans and prices of your CRMs", href: "/app/settings/billing", words: "billing plan price payment invoice" },
  { kind: "Setting", title: "Your data", sub: "Download it or delete your account", href: "/app/settings/account", words: "data export download delete account" },
];

/** The customer dashboard: one bar on top, a bright page below. */
export function AppShell({ user, crms, logout, children }: { user: { name: string; email: string }; crms: ShellCrm[]; logout: () => Promise<void>; children: ReactNode }) {
  const fixed = useMemo(() => [...crms.map((c) => ({ kind: "CRM", title: c.name, sub: c.state, href: c.href, color: c.color, words: "crm" })), ...PAGES], [crms]);
  return (
    <div className="day antialiased">
      <TopNav home="/app" homeLabel="BeyonCRM home" label="Main" pages={NAV} build={{ href: "/build", label: "Build", icon: <Sparkles />, on: false }}>
        <CommandPalette fixed={fixed} placeholder="Find a CRM or a setting" />
        <Link href="/build" aria-label="New CRM" className="max-md:hidden h-10 px-3 sm:px-4 rounded-full bg-home text-white text-[14.5px] font-medium inline-flex items-center gap-1.5 hover:bg-home-hover"><Plus className="size-[18px]" /> <span className="max-sm:hidden">New CRM</span></Link>
        <AccountMenu initial={user.name.slice(0, 1).toUpperCase()} title={user.name} sub={user.email} logout={logout}>
          <Link href="/app/settings" className={menuRow}><span className={menuTile}><Settings className="size-4" /></span> Settings</Link>
          <a href="mailto:support@beyoncrm.app" className={menuRow}><span className={menuTile}><LifeBuoy className="size-4" /></span> Support and feedback</a>
          <Link href="/" target="_blank" className={menuRow}><span className={menuTile}><ExternalLink className="size-4" /></span> Open website</Link>
        </AccountMenu>
      </TopNav>
      <main id="main" className="min-w-0 max-md:pb-[calc(72px+env(safe-area-inset-bottom))]">{children}</main>
    </div>
  );
}
