import type { Viewport } from "next";
import Link from "next/link";
import clsx from "clsx";
import { ArrowRight, Check, FileCheck, Fingerprint, Lock, Minus, ScrollText, Shield, Users, type LucideIcon } from "lucide-react";
import { Logo } from "@/components/ui";
import { PricingGrid } from "@/components/pricing";
import { SiteNav } from "@/components/site-nav";
import { SitePrompt } from "@/components/site-prompt";
import { SiteBusinesses } from "@/components/site-businesses";
import { SiteDevices, SiteDevicesNight } from "@/components/site-devices";
import { SiteSteps } from "@/components/site-steps";
import lock from "@/assets/site/lock.webp";
import "@/components/admin-font";
import { MarketSwitch } from "@/components/market-switch";
import { getUser } from "@/lib/auth";
import { market } from "@/lib/market";

export const viewport: Viewport = { themeColor: "#b5c5ff" };

const wrap = "max-w-[1248px] mx-auto px-5 sm:px-6";
const h2 = "text-[36px] max-sm:text-[34px] sm:text-[46px] lg:text-[52px] leading-[1.06] tracking-[-0.045em] text-balance";

const security = (india: boolean): { icon: LucideIcon; t: string; b: string; tag?: string }[] => [
  { icon: Lock, t: "Encrypted fields", b: "Phone, tax and ID numbers, with a separate key for each CRM." },
  { icon: Fingerprint, t: "Two-factor sign-in", b: "Ask everyone on your team for a code from their phone." },
  { icon: ScrollText, t: "A record of every change", b: "See who edited, exported or published, and when." },
  { icon: Shield, t: "Office-only access", tag: "From Pro", b: "Allow sign-in only from your office network or VPN." },
  { icon: FileCheck, t: india ? "DPDP and GDPR tools" : "GDPR tools", b: "Export a person's data, or erase it when they ask." },
  { icon: Users, t: "Roles for each person", b: "Choose who can view, edit or delete, down to a single field." },
];

const COMPARED = ["BeyonCRM", "Developer frameworks", "AI app makers"];
const COMPARE: [string, ...boolean[]][] = [
  ["A working CRM from a description", true, false, true],
  ["Change it later without code", true, false, false],
  ["Pipelines, linked records and roles", true, true, false],
  ["Security pack on every paid plan", true, false, false],
  ["Hosted on your own domain", true, true, true],
  ["API and webhooks", true, true, true],
];

export default async function Landing({ searchParams }: { searchParams: Promise<{ account?: string }> }) {
  const user = await getUser();
  const { india, sure } = await market();
  const deleted = (await searchParams).account === "deleted";
  return (
    <div className="site bg-white text-ink antialiased">
      {deleted && <p role="status" className="bg-[#ddf5e8] text-[#0a5c40] text-[15px] text-center px-4 py-3">Your account was deleted and you&rsquo;ve been signed out. Thanks for trying BeyonCRM.</p>}

      <SiteNav signedIn={!!user} />
      <div className="relative isolate overflow-clip bg-[linear-gradient(180deg,#afc0fd,#b3c3fc_52%,#c6d5fc_70%,#d3e0fd)] pt-[84px] sm:pt-[108px] lg:pt-[120px] pb-4 sm:pb-10 lg:pb-7">
        <div className={clsx(wrap, "lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-center lg:min-h-[min(700px,calc(100svh-148px))]")}>
          <main id="main" className="relative z-10 text-center lg:text-left">
            <h1 className="arrive text-home pt-8 lg:pt-0 text-[min(8.7vw,54px)] max-sm:leading-[1.12] sm:text-[54px] md:text-[60px] lg:text-[55px] xl:text-[68px] leading-[1.06] tracking-[-0.052em] whitespace-nowrap">Describe your business. <br /><span className="text-[#2443d6]">Get the CRM it needs.</span></h1>
            <p className="arrive [--wait:50ms] mt-3 sm:mt-5 mx-auto lg:mx-0 max-w-[480px] xl:max-w-[540px] text-[17px] sm:text-[20px] xl:text-[22px] leading-[1.42] tracking-[-0.01em] text-[#263468] text-balance">Type one sentence and try it. <span className="max-sm:hidden">Your CRM is ready to use on your laptop and phone.</span></p>
            <div className="arrive [--wait:100ms] mt-5 sm:mt-[30px] max-w-[600px] lg:max-w-[560px] xl:max-w-[680px] mx-auto lg:mx-0"><SitePrompt signedIn={!!user} /></div>
          </main>
          {/* The picture has soft, empty edges: these offsets line the stands up with the menu bar and the middle of the text. On phones it is a little wider than the screen. */}
          <div className="max-sm:w-[112.8vw] max-sm:ml-[calc(50%-56.4vw)] sm:max-lg:mt-4 lg:-ml-[34px] lg:-mr-2.5 lg:translate-y-[6.2%]"><SiteDevices india={india} /></div>
        </div>
        {/* The floor fades into the white page below. */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-16 sm:h-24 bg-[linear-gradient(transparent,#fff)]" />
      </div>

      <section className={clsx(wrap, "pt-5 sm:pt-6 lg:pt-9")}>
        <h2 className={clsx(h2, "reveal")}>Whatever you run, there is a CRM for it</h2>
        <SiteBusinesses />
      </section>

      <section id="how" className={clsx(wrap, "scroll-mt-20 pt-16 sm:pt-20 lg:pt-24")}>
        <h2 className={clsx(h2, "reveal max-w-[760px]")}>From a sentence to a working CRM in three steps</h2>
        <SiteSteps india={india} />
      </section>

      <section id="security" className="mt-16 sm:mt-20 lg:mt-24 bg-home text-white">
        <div className={clsx(wrap, "py-14 sm:py-[72px] lg:pt-[84px] lg:pb-[88px]")}>
          <div className="reveal grid md:grid-cols-[minmax(0,1fr)_300px] lg:grid-cols-[minmax(0,1fr)_470px] items-center gap-x-10 lg:gap-x-20 gap-y-6">
            <div>
              <h2 className={h2}>Your customer data is locked by default</h2>
              <p className="mt-3 sm:mt-[18px] max-w-[560px] text-[17px] sm:text-[20px] leading-[1.45] text-[#ccd6fb]">Encryption, two-factor sign-in and the change record come with every paid plan.</p>
            </div>
            <img src={lock.src} width={lock.width} height={lock.height} alt="" loading="lazy" decoding="async" draggable={false} className="w-full h-[250px] sm:h-[280px] md:h-[230px] lg:h-[310px] rounded-[26px] lg:rounded-[36px] object-cover object-[50%_58%]" />
          </div>
          <ul className="reveal mt-[30px] sm:mt-11 lg:mt-[52px] grid sm:grid-cols-2 lg:grid-cols-3 gap-x-9 gap-y-[22px] sm:gap-y-8 lg:gap-y-10">
            {security(india).map(({ icon: I, t, b, tag }) => (
              <li key={t} className="flex gap-4">
                <span className="size-12 shrink-0 rounded-[15px] bg-white/[.12] grid place-items-center"><I aria-hidden className="size-[23px]" /></span>
                <div>
                  <h3 className="text-[18px] sm:text-[19px] leading-[1.3] tracking-[-0.03em]">{t}{tag && <span className="ml-2.5 inline-flex h-6 items-center rounded-full bg-white/[.14] px-2.5 align-[2px] text-[13px] font-normal tracking-normal text-[#dbe3ff] whitespace-nowrap">{tag}</span>}</h3>
                  <p className="mt-1 text-[16px] leading-[1.45] text-[#b9c5f2]">{b}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={clsx(wrap, "pt-16 sm:pt-20 lg:pt-24")}>
        <h2 className={clsx(h2, "reveal max-w-[800px]")}>More than an AI demo, easier than a developer project</h2>
        <table className="reveal mt-9 max-sm:mt-7 lg:mt-11 w-full border-collapse table-fixed text-left text-[17px] max-sm:text-[15.5px] sm:text-[18px]">
          <caption className="sr-only">BeyonCRM compared with other ways to get a CRM</caption>
          <thead><tr>
            <th className="w-[40%] max-sm:w-[37%]"><span className="sr-only">What you get</span></th>
            {COMPARED.map((c, i) => <th key={c} scope="col" className={clsx("px-3 py-5 text-center align-middle max-sm:px-0.5 max-sm:py-3 max-sm:!text-[min(3.2vw,12.5px)] max-sm:leading-[1.25] max-sm:tracking-[-0.01em]", !i && "rounded-t-[18px] sm:rounded-t-[24px] bg-[#e4e9ff]", i ? "font-normal text-[16px] text-muted" : "font-medium")}>{c}</th>)}
          </tr></thead>
          <tbody>
            {COMPARE.map(([label, ...cols], row) => (
              <tr key={label} className="border-t border-[#dbe2f6]">
                <th scope="row" className="py-[19px] max-sm:py-3.5 pr-3 font-normal max-sm:leading-[1.35]">{label}</th>
                {cols.map((yes, i) => (
                  <td key={COMPARED[i]} className={clsx("p-0 text-center", !i && "bg-[#e4e9ff]", !i && row === COMPARE.length - 1 && "rounded-b-[18px] sm:rounded-b-[24px]")}>
                    {yes ? <Check aria-hidden strokeWidth={2.4} className={clsx("mx-auto", i ? "size-[22px] text-ink-2" : "size-[28px] sm:size-[30px] rounded-full bg-[#2f4fe0] p-1.5 text-white")} /> : <Minus aria-hidden className="mx-auto size-[22px] text-[#8f9bc4]" />}
                    <span className="sr-only">{yes ? "Yes" : "No"}</span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section id="pricing" className="scroll-mt-10 pt-16 sm:pt-20 lg:pt-24 max-sm:mt-16 max-sm:bg-[#f1f4ff] max-sm:pt-14 max-sm:pb-14">
        <div className={wrap}>
          <h2 className={clsx(h2, "reveal")}>Pay for each CRM, not for each person</h2>
          <div className="mt-4 max-sm:mt-3 mb-9 max-sm:mb-6 lg:mb-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-5">
            <p className="text-[18px] sm:text-[19px] text-muted">Change plan or cancel any time.</p>
            <MarketSwitch india={india} sure={sure} />
          </div>
          <PricingGrid signedIn={!!user} india={india} />
        </div>
      </section>

      <section className="site-night relative isolate overflow-clip sm:mt-20 lg:mt-24 bg-[linear-gradient(180deg,#2434bd,#1d30bc_55%,#223ad2_75%,#2139d4)] text-white">
        <div className={clsx(wrap, "pt-[60px] pb-12 sm:pt-20 sm:pb-16 lg:py-[84px] lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-center")}>
          <div className="relative z-10 text-center lg:text-left">
            <h2 className="text-[min(8.4vw,46px)] lg:text-[42px] xl:text-[51px] leading-[1.1] tracking-[-0.05em]">Your business is <br className="sm:hidden" />one of a kind. <br />Your CRM can be too.</h2>
            <div className="mt-6 lg:mt-9 flex max-sm:flex-col justify-center lg:justify-start items-center gap-x-6 gap-y-3">
              <Link href={user ? "/build" : "/signup"} className="h-[58px] max-sm:w-full justify-center px-7 rounded-full bg-white text-home text-[17px] font-medium inline-flex items-center gap-2.5 hover:bg-[#e4e9ff]">Start building free <ArrowRight aria-hidden className="size-[18px]" /></Link>
              <span className="text-[16px] sm:text-[17px] text-[#dbe3ff]">No card needed</span>
            </div>
          </div>
          <div className="mt-3 sm:mt-6 lg:mt-0 max-sm:-mx-3 sm:max-lg:mx-auto sm:max-lg:max-w-[600px] lg:-ml-[34px] lg:-mr-2.5"><SiteDevicesNight india={india} /></div>
        </div>
      </section>

      <footer className="bg-white">
        <div className={clsx(wrap, "py-8 max-sm:pt-6 max-sm:pb-[calc(20px+env(safe-area-inset-bottom))] sm:py-9 flex flex-wrap items-center gap-x-6 gap-y-3 text-[16px] text-ink-2")}>
          <Link href="/" aria-label="BeyonCRM home" className="mr-auto rounded-lg"><Logo className="sm:!text-[25px]" /></Link>
          <Link href={user ? "/app" : "/login"} className="sm:hidden h-11 px-5 rounded-full bg-[#e4e9ff] text-home font-medium inline-flex items-center">{user ? "Dashboard" : "Sign in"}</Link>
          <nav aria-label="Footer" className="-mx-3.5 flex flex-wrap gap-x-1 max-sm:mx-0 max-sm:mt-2 max-sm:w-full max-sm:justify-between max-sm:border-t max-sm:border-[#dbe2f6] max-sm:pt-2.5">{[["#security", "Security"], ["#pricing", "Pricing"], ["/privacy", "Privacy"], ["/terms", "Terms"], user ? ["/app", "Dashboard"] : ["/login", "Sign in"]].map(([href, label], i) => (
            <Link key={href} href={href} className={clsx("h-10 px-3.5 rounded-full inline-flex items-center hover:bg-[#eef2ff] hover:text-home max-sm:h-11 max-sm:px-1", i === 4 && "max-sm:hidden")}>{label}</Link>
          ))}</nav>
        </div>
      </footer>
    </div>
  );
}
