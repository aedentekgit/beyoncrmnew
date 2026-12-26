"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { ArrowLeft, Bell, CreditCard, Database, KeyRound, SlidersHorizontal, UserRound } from "lucide-react";
import { ListRow } from "./tab-bar";

const TABS = [
  ["", "Profile", UserRound],
  ["/security", "Password & security", KeyRound],
  ["/notifications", "Notifications", Bell],
  ["/preferences", "Preferences", SlidersHorizontal],
  ["/billing", "Billing", CreditCard],
  ["/account", "Data & account", Database],
] as const;

export function SettingsTabs() {
  const path = usePathname();
  const base = "/app/settings";
  const nav = useRef<HTMLElement>(null);
  // On phones and tablets the tabs scroll sideways: keep the open one in view.
  useEffect(() => {
    const el = nav.current?.querySelector<HTMLElement>("[aria-current=page]");
    if (el && nav.current) { nav.current.scrollTo({ left: el.offsetLeft - 16, behavior: "smooth" }); }
  }, [path]);
  return (
    <nav ref={nav} aria-label="Settings" className="relative flex lg:flex-col gap-0.5 overflow-x-auto [scrollbar-width:none] rounded-full lg:rounded-[24px] bg-white p-1.5 lg:p-3 max-md:hidden tab:[&>a]:h-11">
      {TABS.map(([href, label, I]) => {
        const active = href ? path.startsWith(base + href) : path === base;
        return (
          <Link key={href} href={base + href} aria-current={active ? "page" : undefined}
            className={clsx("shrink-0 inline-flex items-center gap-3 h-10 lg:h-12 px-4 lg:px-3.5 rounded-full lg:rounded-[16px] text-[14.5px] lg:text-[15px] whitespace-nowrap transition-colors",
              active ? "bg-[#e4ebff] text-[#1c36b0] font-medium" : "text-ink-2 hover:bg-paper")}>
            <I className={clsx("size-[18px] shrink-0 max-lg:hidden", active && "text-brand")} /> {label}
          </Link>
        );
      })}
    </nav>
  );
}

const ABOUT: Record<string, string> = { "/security": "Password, two-factor and devices", "/notifications": "Which emails you get", "/preferences": "Date format and time zone", "/billing": "Plans of your CRMs", "/account": "Download it or delete your account" };

/** The page's title. On phones a settings page has a back button and its own name. */
export function SettingsTitle() {
  const path = usePathname(), base = "/app/settings";
  const page = TABS.find(([href]) => href && path.startsWith(base + href));
  const title = "text-[30px] leading-tight tracking-[-0.035em]";
  if (!page) return <h1 className={clsx(title, "mb-6 max-md:mb-4")}><span className="max-md:hidden">Settings</span><span className="md:hidden">Account</span></h1>;
  return (
    <>
      <h1 className={clsx(title, "mb-6 max-md:hidden")}>Settings</h1>
      <div className="md:hidden mb-4 flex items-center gap-3"><Link href={base} aria-label="Back to your account" className="size-[46px] shrink-0 grid place-items-center rounded-full bg-white"><ArrowLeft className="size-5" /></Link><span className="text-[23px] leading-tight font-medium tracking-[-0.03em]">{page[1]}</span></div>
    </>
  );
}

/** On phones: the other settings pages as a list, under your profile. */
export function SettingsSections() {
  if (usePathname() !== "/app/settings") return null;
  return <nav aria-label="Settings" className="md:hidden mt-4 rounded-[24px] bg-white px-4 py-1.5">{TABS.filter(([href]) => href).map(([href, label, I]) => <ListRow key={href} href={`/app/settings${href}`} icon={<I />} title={label} sub={ABOUT[href]} />)}</nav>;
}
