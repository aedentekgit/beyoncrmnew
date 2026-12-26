import Link from "next/link";
import { BarChart3, Bell, CalendarDays, House, LayoutDashboard, LogOut, Search, Settings, ShieldAlert } from "lucide-react";
import clsx from "clsx";
import { liveSchema } from "@/lib/crm";
import { read } from "@/lib/db";
import { crmPageCss, crmTheme } from "@/lib/brand-color";
import type { Access } from "@/lib/runtime";
import { Icon } from "./icon";
import { CrmMark, logoUrl } from "./crm-mark";
import { SuperAdminBar } from "./super-admin-bar";
import { ListRow, RowBody, TabBar } from "./tab-bar";
import { logout } from "@/app/(auth)/actions";
import "./admin-font";

/** Branding shows on Free; paid plans choose (default hidden). */
export const showsBranding = (crm: { plan: string; showBranding?: boolean }) => crm.plan === "free" || !!crm.showBranding;

/** The frame of a CRM as its team sees it: a menu panel on a page tinted with the customer's own colour. */
export function RuntimeShell({ a, active, children }: { a: Extract<Access, { ok: true }>; active?: string; children: React.ReactNode }) {
  const { crm, base, user, role } = a;
  const mods = liveSchema(crm).modules;
  const me = user.email.toLowerCase();
  const unread = read().notifications.filter((n) => n.crmId === crm.id && n.email === me && !n.read).length;
  const item = (on: boolean) => clsx("shrink-0 flex items-center gap-3 h-11 px-3.5 rounded-full md:rounded-[14px] text-[15px] whitespace-nowrap transition-colors tab:relative tab:h-auto tab:w-[82px] tab:flex-col tab:gap-1 tab:px-1 tab:pt-2.5 tab:pb-2 tab:rounded-[18px] tab:text-[12.5px] tab:[&>svg]:size-[22px] tab:[&>span:not([aria-label])]:max-w-full tab:[&>span:not([aria-label])]:truncate",
    on ? "bg-[var(--crm)] text-[var(--crm-ink)] font-medium" : "text-ink-2 hover:bg-paper hover:text-ink");
  const cur = (on: boolean) => (on ? ("page" as const) : undefined);
  const bell = unread > 0 && <span className={clsx("ml-auto tab:absolute tab:right-2.5 tab:top-1.5 min-w-6 h-6 px-1.5 rounded-full text-[13px] font-medium grid place-items-center tabular-nums", active === "__notifications" ? "bg-white text-ink" : "bg-[var(--crm)] text-[var(--crm-ink)]")} aria-label={`${unread} unread`}>{unread > 99 ? "99+" : unread}</span>;
  return (
    <div className="day crm antialiased" style={crmTheme(crm.color)}>
      <style>{crmPageCss(crm.color)}</style>
      {user.superAdmin && <SuperAdminBar crmId={crm.id} />}
      <div className="md:grid md:grid-cols-[248px_minmax(0,1fr)] xl:grid-cols-[272px_minmax(0,1fr)] md:gap-4 md:p-4 tab:grid-cols-[98px_minmax(0,1fr)] tab:gap-0 tab:p-0">
        <aside className="max-md:hidden tab:top-0 tab:h-dvh tab:rounded-none tab:items-center tab:px-2 tab:py-4 md:sticky md:top-4 md:h-[calc(100dvh-32px)] md:rounded-[26px] md:bg-white flex md:flex-col md:p-3">
          <div className="md:flex-none min-w-0 flex items-center gap-3 md:px-2 md:pt-2 md:pb-4 tab:px-0 tab:pt-0">
            <CrmMark name={crm.name} color={crm.color} src={logoUrl(crm, base)} className="size-10 rounded-[13px] text-[17px]" />
            <span className="min-w-0 md:line-clamp-2 tab:hidden text-[17px] leading-[1.2] font-medium tracking-[-0.02em]" title={crm.name}>{crm.name}</span>
          </div>
          <form action={`${base}/search`} role="search" className="pb-3 tab:hidden">
            <label className="relative block">
              <Search className="size-[18px] absolute left-3.5 top-[13px] text-muted" />
              <input name="q" type="search" placeholder="Search everything" aria-label={`Search ${crm.name}`}
                className="w-full h-11 rounded-[14px] bg-paper pl-11 pr-3 text-[15px] placeholder:text-muted outline-none border border-transparent focus:border-[var(--crm)] focus:bg-white" />
            </label>
          </form>
          <nav aria-label="Main" className="md:flex-1 md:space-y-0.5 md:overflow-y-auto [scrollbar-width:none]">
            <Link href={base || "/"} aria-current={cur(!active)} className={item(!active)}><LayoutDashboard className="size-[18px]" /> <span>Dashboard</span></Link>
            {mods.map((m) => (
              <Link key={m.key} href={`${base}/m/${m.key}`} aria-current={cur(active === m.key)} className={item(active === m.key)}><Icon name={m.icon} className="size-[18px]" /> <span>{m.name}</span></Link>
            ))}
            <div className="h-px bg-line my-2.5 mx-3" />
            <Link href={`${base}/calendar`} aria-current={cur(active === "__calendar")} className={item(active === "__calendar")}><CalendarDays className="size-[18px]" /> <span>Calendar</span></Link>
            <Link href={`${base}/reports`} aria-current={cur(active === "__reports")} className={item(active === "__reports")}><BarChart3 className="size-[18px]" /> <span>Reports</span></Link>
            <Link href={`${base}/search`} aria-current={cur(active === "__search")} className={clsx(item(active === "__search"), "md:hidden tab:flex")}><Search className="size-[18px]" /> <span>Search</span></Link>
            <Link href={`${base}/notifications`} aria-current={cur(active === "__notifications")} className={item(active === "__notifications")}><Bell className="size-[18px]" /> <span>Notifications</span> {bell}</Link>
          </nav>
          <div className="mt-3 pt-3 border-t border-line flex items-center gap-3 px-2 tab:flex-col tab:gap-1 tab:px-0">
            <span aria-hidden className="size-10 shrink-0 rounded-full bg-brand-soft grid place-items-center text-[15px] font-medium">{user.name.slice(0, 1).toUpperCase()}</span>
            <span className="min-w-0 flex-1 leading-tight tab:hidden"><span className="block text-[14.5px] font-medium truncate" title={user.email}>{user.name}</span><span className="block text-[13.5px] text-muted capitalize">{role}</span></span>
            <form action={logout}><button aria-label={user.superAdmin ? "Exit super admin" : "Sign out"} title={user.superAdmin ? "Exit super admin" : "Sign out"} className="size-10 grid place-items-center rounded-full text-ink-2 hover:bg-paper cursor-pointer"><LogOut className="size-[18px]" /></button></form>
          </div>
          {showsBranding(crm) && <div className="tab:hidden mt-2.5 px-2 text-[13px] text-muted">Built with BeyonCRM</div>}
        </aside>
        <main id="main" className="min-w-0 max-w-[1640px] w-full mx-auto px-4 md:px-2 pt-3 md:pt-4 pb-14 tab:px-5 tab:pt-5 max-md:pt-[max(14px,env(safe-area-inset-top))] max-md:pb-[calc(112px+env(safe-area-inset-bottom))]">
          {!active && (
            <div className="md:hidden mb-5 flex items-center gap-2">
              <CrmMark name={crm.name} color={crm.color} src={logoUrl(crm, base)} className="size-10 rounded-[13px] text-[17px]" />
              <span className="min-w-0 flex-1 pl-1 text-[17px] leading-[1.2] font-medium tracking-[-0.02em] line-clamp-2">{crm.name}</span>
              <Link href={`${base}/search`} aria-label={`Search ${crm.name}`} className="size-11 shrink-0 grid place-items-center rounded-full bg-white"><Search className="size-5" /></Link>
              <Link href={`${base}/notifications`} aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} className="relative size-11 shrink-0 grid place-items-center rounded-full bg-white"><Bell className="size-5" />{unread > 0 && <span className="absolute right-2.5 top-2.5 size-2.5 rounded-full bg-[#d23b2e] ring-2 ring-white" />}</Link>
            </div>
          )}
          {children}
        </main>
      </div>
      <PhoneMenu a={a} active={active} unread={unread} />
    </div>
  );
}

/** The bottom menu on phones: home, the first lists, and everything else behind More. */
function PhoneMenu({ a, active, unread }: { a: Extract<Access, { ok: true }>; active?: string; unread: number }) {
  const { crm, base, user, role } = a;
  const mods = liveSchema(crm).modules, shown = mods.slice(0, 3), rest = mods.slice(3);
  const tabs = [
    { href: base || "/", label: "Home", icon: <House />, on: !active },
    ...shown.map((m) => ({ href: `${base}/m/${m.key}`, label: m.name, icon: <Icon name={m.icon} />, on: active === m.key })),
    ...(shown.length < 3 ? [{ href: `${base}/calendar`, label: "Calendar", icon: <CalendarDays />, on: active === "__calendar" }] : []),
  ];
  // On the customer's own domain the dashboard lives elsewhere, so the link needs the full address.
  const app = base ? "" : process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  return (
    <TabBar label="Menu" tabs={tabs} more={{
      title: "More", dot: unread > 0, on: !!active && !tabs.some((t) => t.on),
      children: (
        <>
          <div className="mb-2 flex items-center gap-3"><span aria-hidden className="size-12 shrink-0 rounded-full bg-brand-soft grid place-items-center text-[18px] font-medium">{user.name.slice(0, 1).toUpperCase()}</span><span className="min-w-0"><span className="block text-[16.5px] font-medium truncate">{user.name}</span><span className="block text-[14px] text-muted capitalize">{role}</span></span></div>
          {rest.map((m) => <ListRow key={m.key} href={`${base}/m/${m.key}`} icon={<Icon name={m.icon} />} title={m.name} />)}
          {shown.length >= 3 && <ListRow href={`${base}/calendar`} icon={<CalendarDays />} title="Calendar" sub="Tasks and dates" />}
          <ListRow href={`${base}/reports`} icon={<BarChart3 />} title="Reports" sub="Totals and progress" />
          <ListRow href={`${base}/notifications`} icon={<Bell />} title="Notifications" end={unread > 0 ? <span className="min-w-7 h-7 px-2 rounded-full bg-[#d23b2e] text-white text-[14px] font-medium grid place-items-center tabular-nums"><span className="sr-only">Unread: </span>{unread > 99 ? "99+" : unread}</span> : undefined} />
          <ListRow href={`${base}/search`} icon={<Search />} title="Search everything" />
          {(role === "owner" || role === "admin") && app !== undefined && <ListRow href={`${app}/app/crm/${crm.id}`} icon={<Settings />} title="Manage this CRM" sub="Team, security and plan" />}
          <form action={logout}><button className="list-row w-full text-left"><RowBody icon={<LogOut />} title={user.superAdmin ? "Exit super admin" : "Sign out"} end={null} /></button></form>
          {showsBranding(crm) && <p className="pt-4 text-center text-[13.5px] text-muted">Built with BeyonCRM</p>}
        </>
      ),
    }} />
  );
}

export function Blocked({ reason, name }: { reason: string; name?: string }) {
  const copy: Record<string, [string, string]> = {
    not_found: ["CRM not found", "Check the address. This CRM may have moved or been removed."],
    ip: ["Access restricted", "This CRM only allows connections from approved networks. Connect to your office network or VPN."],
    mfa: ["Two-factor required", "The owner requires two-factor sign-in. Set it up in your BeyonCRM account, then come back."],
    no_access: ["You don't have access", "Ask the CRM owner to add your email to the team."],
    not_live: ["Not published yet", "The owner hasn't published this CRM. Check back soon."],
    offline: ["This CRM is offline", "Its paid plan has ended. Nothing was deleted: it opens again as soon as the owner picks a plan in BeyonCRM."],
    unverified: ["Confirm your email first", "You're invited to this CRM, but we need to know this email is yours. Open the private link from your invite, or the confirmation link we emailed you."],
    suspended: ["This CRM is unavailable", "It has been suspended. The owner can contact BeyonCRM support to restore it."],
  };
  const [t, b] = copy[reason] ?? copy.not_found;
  const link = "mt-6 h-11 px-5 rounded-full bg-home text-white text-[15px] font-medium inline-flex items-center hover:bg-home-hover";
  return (
    <main id="main" className="day grid place-items-center px-4 py-10">
      <div className="rounded-[28px] bg-white p-8 sm:p-10 w-full max-w-[460px] text-center">
        <span className="mx-auto size-14 rounded-[18px] bg-[#e4ebff] text-home-link grid place-items-center"><ShieldAlert className="size-6" /></span>
        <h1 className="mt-5 text-[24px] leading-tight tracking-[-0.03em]">{t}</h1>
        {name && <div className="text-[14.5px] text-muted mt-1">{name}</div>}
        <p className="text-muted mt-2.5 text-[15px] leading-relaxed">{b}</p>
        {reason === "unverified" && <a href="/app" className={link}>Send a new confirmation email</a>}
        {reason === "mfa" && <a href="/app/settings/security" className={link}>Set up two-factor</a>}
      </div>
    </main>
  );
}
