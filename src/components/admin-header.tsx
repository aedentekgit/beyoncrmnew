"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import clsx from "clsx";
import { Check, Copy, CreditCard, ExternalLink, History, House, Layers, Plug, ServerCog, ShieldAlert, ShieldCheck, Users } from "lucide-react";
import { AdminCommand } from "./admin-command";
import { ListRow } from "./tab-bar";
import { AccountMenu, menuRow, menuTile, TopNav } from "./top-nav";

const PAGES = [["/admin", "Home"], ["/admin/crms", "CRMs"], ["/admin/users", "Users"], ["/admin/plans", "Plans"], ["/admin/activity", "Activity"], ["/admin/integrations", "Integrations"], ["/admin/system", "System"]] as const;

const ICONS: Record<string, React.ReactNode> = { "/admin": <House />, "/admin/crms": <Layers />, "/admin/users": <Users />, "/admin/plans": <CreditCard /> };

/** One bar for the whole console: where you can go, one search for everything, and your account. */
export function AdminHeader({ email, twoFactor, attention, logout }: { email: string; twoFactor: boolean; attention: Record<string, number>; logout: () => Promise<void> }) {
  return (
    <TopNav home="/admin" homeLabel="BeyonCRM admin home" label="Admin" pages={PAGES.map(([href, label]) => ({ href, label, icon: ICONS[href], dot: attention[href] ? `${attention[href]} to set up` : undefined }))}
      more={<>
        <ListRow href="/admin/activity" icon={<History />} title="Activity" sub="Everything that happened" />
        <ListRow href="/admin/integrations" icon={<Plug />} title="Integrations" sub={attention["/admin/integrations"] ? `${attention["/admin/integrations"]} to set up` : "AI, email and payments"} />
        <ListRow href="/admin/system" icon={<ServerCog />} title="System" sub="Backups and health" />
        <ListRow href="/" target="_blank" icon={<ExternalLink />} title="Open website" />
      </>}>
      <AdminCommand />
      <AccountMenu initial={email.charAt(0).toUpperCase()} title={email} sub="Super admin" alert={!twoFactor} logout={logout}>
        {twoFactor ? (
          <div className="mb-2 flex items-center gap-2.5 rounded-[18px] bg-[#e3f6ec] px-3.5 py-3 text-[14px] font-medium text-[#0a5c40]"><ShieldCheck className="size-[18px] shrink-0" /> Two-factor is on</div>
        ) : (
          <div className="mb-2 rounded-[18px] bg-[#fff4dc] p-3.5">
            <div className="flex items-center gap-2.5 text-[14.5px] font-medium text-[#6b4200]"><ShieldAlert className="size-[18px] shrink-0" /> Two-factor is off</div>
            <p className="mt-1.5 text-[13.5px] leading-snug text-[#6b4a14]">Your password alone opens every customer&rsquo;s data. To add a code from your phone, run this on the server:</p>
            <CopyCommand text="npm run admin:setup" />
          </div>
        )}
        <Link href="/" target="_blank" className={menuRow}><span className={menuTile}><ExternalLink className="size-4" /></span> Open website</Link>
      </AccountMenu>
    </TopNav>
  );
}

/** A command to run elsewhere: click anywhere on it to copy. Where the browser blocks copying, it's selected instead. */
function CopyCommand({ text }: { text: string }) {
  const [state, setState] = useState<"idle" | "copied" | "selected">("idle");
  const code = useRef<HTMLElement>(null);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      window.getSelection()?.selectAllChildren(code.current!);
      setState("selected");
    }
    setTimeout(() => setState("idle"), 2500);
  };
  return (
    <button type="button" onClick={copy} aria-label={`Copy ${text}`}
      className="mt-3 flex w-full items-center gap-2 h-10 pl-3.5 pr-3 rounded-xl bg-white text-left cursor-pointer hover:bg-[#fffaf0]">
      <code ref={code} className="flex-1 min-w-0 truncate font-mono text-[13px] text-[#10193f] select-text">{text}</code>
      <span role="status" className={clsx("inline-flex items-center gap-1.5 text-[13px] font-medium whitespace-nowrap", state === "copied" ? "text-[#0a5c40]" : "text-home-link")}>
        {state === "copied" ? <><Check className="size-3.5" /> Copied</> : state === "selected" ? "Press Ctrl+C" : <><Copy className="size-3.5" /> Copy</>}
      </span>
    </button>
  );
}
