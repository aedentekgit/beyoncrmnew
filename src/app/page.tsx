import type { Viewport } from "next";
import Link from "next/link";
import clsx from "clsx";
import { ArrowRight, Check, FileCheck, Fingerprint, Lock, Minus, ScrollText, Shield, Sparkles, Users, type LucideIcon } from "lucide-react";
import { Logo } from "@/components/ui";
import { PricingGrid } from "@/components/pricing";
import { SiteNav } from "@/components/site-nav";
import { SitePrompt } from "@/components/site-prompt";
import { SiteDevices } from "@/components/site-devices";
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
  // The example customer: names and numbers a visitor recognises from home.
  const who = india ? { name: "Kavya Iyer", id: ["PAN", "•••• 821F"] } : { name: "Emma Wilson", id: ["Tax ID", "•••• 4821"] };
  const deleted = (await searchParams).account === "deleted";
  return (
    <div className="site bg-white text-ink antialiased">
      {deleted && <p role="status" className="bg-[#ddf5e8] text-[#0a5c40] text-[15px] text-center px-4 py-3">Your account was deleted and you&rsquo;ve been signed out. Thanks for trying BeyonCRM.</p>}

      <SiteNav signedIn={!!user} />
      <div className="relative isolate overflow-clip bg-[linear-gradient(180deg,#afc0fd,#b3c3fc_52%,#c6d5fc_70%,#d3e0fd)] pt-[84px] sm:pt-[108px] lg:pt-[120px] pb-4 sm:pb-10 lg:pb-7">
        <div className={clsx(wrap, "lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-center lg:min-h-[min(700px,calc(100svh-148px))]")}>
          <main id="main" className="relative z-10 text-center lg:text-left">
            <h1 className="arrive text-home pt-8 lg:pt-0 text-[min(8.7vw,54px)] max-sm:leading-[1.12] sm:text-[60px] lg:text-[55px] xl:text-[68px] leading-[1.06] tracking-[-0.052em] whitespace-nowrap">Describe your business. <br /><span className="text-[#2443d6]">Get the CRM it needs.</span></h1>
            <p className="arrive [--wait:50ms] mt-3 sm:mt-5 mx-auto lg:mx-0 max-w-[480px] xl:max-w-[540px] text-[17px] sm:text-[20px] xl:text-[22px] leading-[1.42] tracking-[-0.01em] text-[#263468] text-balance">Type one sentence and try it. <span className="max-sm:hidden">Your CRM is ready to use on your laptop and phone.</span></p>
            <div className="arrive [--wait:100ms] mt-5 sm:mt-[30px] max-w-[600px] lg:max-w-[560px] xl:max-w-[680px] mx-auto lg:mx-0"><SitePrompt signedIn={!!user} /></div>
          </main>
          {/* The picture has soft, empty edges: these offsets line the stands up with the menu bar and the middle of the text. On phones it is a little wider than the screen. */}
          <div className="max-sm:w-[112.8vw] max-sm:ml-[calc(50%-56.4vw)] sm:max-lg:mt-4 lg:-ml-[34px] lg:-mr-2.5 lg:translate-y-[6.2%]"><SiteDevices india={india} /></div>
        </div>
        {/* The floor fades into the white page below. */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-16 sm:h-24 bg-[linear-gradient(transparent,#fff)]" />
      </div>

      <section id="how" className={clsx(wrap, "scroll-mt-24 pt-10 lg:pt-14")}>
        <h2 className={clsx(h2, "reveal max-w-[760px]")}>From a sentence to a working CRM in three steps</h2>
        <ol className="mt-10 max-md:mt-7 lg:mt-[52px] grid gap-10 max-md:gap-3 md:grid-cols-3 md:gap-6 lg:gap-11">
          <Step n={1} title="Describe it" body="Say what you sell and how your team works, or start from a template.">
            <p className="rounded-[14px] bg-white px-4 py-3.5 text-[16px] leading-snug">&ldquo;We run a dental clinic with two doctors&hellip;&rdquo;</p>
            <p className="mt-3.5 flex items-center gap-2 text-[15.5px] text-home-link"><Sparkles aria-hidden className="size-[18px] shrink-0" /> Patients, Appointments, Invoices</p>
          </Step>
          <Step n={2} title="Shape it" body="Add a field, a stage or a list by asking. Or change it by hand.">
            {[["Phone", "Encrypted"], ["Next visit", "Date"], ["Doctor", "Person"]].map(([a, b]) => <p key={a} className="mb-[7px] last:mb-0 rounded-[11px] bg-white px-[15px] py-2.5 flex justify-between text-[15.5px]">{a}<span className="text-muted">{b}</span></p>)}
          </Step>
          <Step n={3} title="Publish it" body="Your team signs in at your own web address. Undo a publish any time.">
            <p className="h-[50px] rounded-full bg-white px-5 flex items-center gap-2.5 text-[16px]"><Lock aria-hidden className="size-4 text-[#0a7a5a]" /> {india ? "crm.yourclinic.in" : "crm.yourclinic.com"}</p>
            <p className="mt-4 flex items-center gap-2 text-[15.5px] text-[#0a5c40]"><Check aria-hidden strokeWidth={2.4} className="size-[18px]" /> Live for 6 people</p>
          </Step>
        </ol>
      </section>

      <div className="max-w-[1248px] mx-auto px-2.5 sm:px-6 pt-24 max-sm:pt-[76px] lg:pt-[130px]">
        <section id="security" className="reveal scroll-mt-28 rounded-[30px] sm:rounded-[36px] bg-[#e4e9ff] px-5 py-12 max-sm:px-2.5 max-sm:pt-10 max-sm:pb-2.5 sm:px-12 lg:px-12 xl:px-14 lg:py-14 grid gap-10 max-sm:gap-2.5 lg:grid-cols-[1fr_1.32fr] lg:gap-10 xl:gap-14">
          <div className="lg:flex lg:flex-col">
            <h2 className={clsx(h2, "max-sm:px-3")}>Your customer data is locked by default</h2>
            <p className="mt-5 max-sm:mt-3.5 max-sm:mb-4 max-sm:px-3 text-[18px] max-sm:text-[17px] sm:text-[19px] text-ink-2">Encryption, two-factor sign-in and the change record come with every paid plan.</p>
            {/* What the headline means in practice. Phones go straight to the list below. */}
            <figure className="max-sm:hidden mt-9 lg:mt-auto lg:pt-8">
              <figcaption className="mb-3 text-[16px] font-medium">What your team sees</figcaption>
              <div className="rounded-[22px] bg-white px-6 pt-5 pb-3 text-[16px]">
                <div className="flex items-center gap-3 pb-4"><span aria-hidden className="size-11 rounded-full bg-[#e4e9ff] text-home-link font-medium grid place-items-center">{who.name[0]}</span><div className="leading-snug"><p className="font-medium">{who.name}</p><p className="text-[14.5px] text-muted">Customer</p></div></div>
                <dl>
                  {[["Phone", "•••• 2345"], who.id].map(([t, v]) => <div key={t} className="flex items-center justify-between gap-4 py-3 border-t border-[#e3e9fb]"><dt className="text-muted">{t}</dt><dd className="flex items-center gap-2.5 tabular-nums">{v}<span className="h-7 pl-2 pr-2.5 rounded-full bg-[#ddf5e8] text-[#0a5c40] text-[13.5px] inline-flex items-center gap-1.5"><Lock aria-hidden className="size-[13px]" /> Hidden</span></dd></div>)}
                  <div className="flex items-center justify-between gap-4 py-3 border-t border-[#e3e9fb]"><dt className="text-muted">Last opened by</dt><dd>John, 3:04 PM</dd></div>
                </dl>
              </div>
            </figure>
          </div>
          {/* Even tiles beside the example; on phones one list. */}
          <ul className="grid sm:grid-cols-2 sm:auto-rows-fr sm:gap-3 max-sm:rounded-[22px] max-sm:bg-white max-sm:px-4 max-sm:py-1">
            {security(india).map(({ icon: I, t, b, tag }) => (
              <li key={t} className="sm:rounded-[22px] sm:bg-white sm:p-5 max-sm:grid max-sm:grid-cols-[46px_minmax(0,1fr)] max-sm:gap-x-3.5 max-sm:py-4 max-sm:border-t max-sm:border-[#e3e9fb] max-sm:first:border-0">
                <div className="max-sm:row-span-2 flex items-start justify-between"><span className="size-[46px] rounded-[15px] bg-[#e4e9ff] text-home-link grid place-items-center"><I aria-hidden className="size-[22px]" /></span>{tag && <span className="max-sm:hidden h-7 px-3 rounded-full bg-[#eef2ff] text-[13.5px] font-medium text-home-link inline-flex items-center">{tag}</span>}</div>
                <h3 className="sm:mt-4 text-[17px] sm:text-[17.5px] leading-[1.35] tracking-[-0.015em]">{t}{tag && <span className="sm:hidden font-normal text-[14px] tracking-normal text-muted"> {tag.toLowerCase().replace("pro", "Pro")}</span>}</h3>
                <p className="mt-0.5 sm:mt-1 text-[15px] sm:text-[15.5px] leading-[1.45] text-ink-2 sm:text-pretty">{b}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className={clsx(wrap, "pt-24 max-sm:pt-[76px] lg:pt-[130px]")}>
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
                    {yes ? <Check aria-hidden strokeWidth={2.4} className={clsx("mx-auto", i ? "size-[22px] text-ink-2" : "size-[28px] sm:size-[30px] rounded-full bg-home p-1.5 text-white")} /> : <Minus aria-hidden className="mx-auto size-[22px] text-[#8f9bc4]" />}
                    <span className="sr-only">{yes ? "Yes" : "No"}</span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section id="pricing" className="scroll-mt-8 mt-24 max-sm:mt-[76px] lg:mt-[130px] bg-[#f3f5fe] py-20 max-sm:pt-16 max-sm:pb-12 lg:py-[110px]">
        <div className={wrap}>
          <h2 className={clsx(h2, "reveal")}>Pay for each CRM, not for each person</h2>
          <div className="mt-4 max-sm:mt-3 mb-10 max-sm:mb-6 lg:mb-[46px] flex flex-wrap items-center justify-between gap-x-6 gap-y-5">
            <p className="text-[18px] sm:text-[19px] text-muted">Change plan or cancel any time.</p>
            <MarketSwitch india={india} sure={sure} />
          </div>
          <PricingGrid signedIn={!!user} india={india} />
        </div>
      </section>

      <div className="bg-home text-white max-sm:bg-[#f3f5fe] max-sm:px-2.5 max-sm:pb-2.5">
        <div className={clsx(wrap, "reveal site-end py-20 lg:py-[110px]")}>
          <h2 className="text-[44px] sm:text-[60px] lg:text-[72px] leading-[1.02] lg:leading-none tracking-[-0.055em] max-w-[900px] max-sm:text-[min(8.4vw,38px)] max-sm:leading-[1.12]"><span className="max-sm:block max-sm:text-balance">Your business is one of a kind.</span> <span className="max-sm:block">Your CRM can be too.</span></h2>
          <div className="mt-9 max-sm:mt-7 lg:mt-10 max-sm:justify-center flex flex-wrap items-center gap-x-6 gap-y-4">
            <Link href={user ? "/build" : "/signup"} className="h-[60px] max-sm:h-[54px] max-sm:w-full max-sm:justify-center px-7 rounded-full bg-white text-home text-[16.5px] font-medium inline-flex items-center gap-2.5 hover:bg-[#e4e9ff]">Start building free <ArrowRight aria-hidden className="size-[18px]" /></Link>
            <span className="text-[17px] max-sm:text-[15.5px] text-[#d5dcf7]">No card needed</span>
          </div>
        </div>
      </div>

      <footer className="bg-[#e4e9ff]">
        <div className={clsx(wrap, "py-8 max-sm:pt-6 max-sm:pb-[calc(20px+env(safe-area-inset-bottom))] sm:py-9 flex flex-wrap items-center gap-x-6 gap-y-3 text-[16px] text-ink-2")}>
          <Link href="/" aria-label="BeyonCRM home" className="mr-auto rounded-lg"><Logo className="sm:!text-[25px]" /></Link>
          <Link href={user ? "/app" : "/login"} className="sm:hidden h-11 px-5 rounded-full bg-white text-home font-medium inline-flex items-center">{user ? "Dashboard" : "Sign in"}</Link>
          <nav aria-label="Footer" className="-mx-3.5 flex flex-wrap gap-x-1 max-sm:mx-0 max-sm:mt-2 max-sm:w-full max-sm:justify-between max-sm:border-t max-sm:border-[#ccd6f8] max-sm:pt-2.5">{[["#security", "Security"], ["#pricing", "Pricing"], ["/privacy", "Privacy"], ["/terms", "Terms"], user ? ["/app", "Dashboard"] : ["/login", "Sign in"]].map(([href, label], i) => (
            <Link key={href} href={href} className={clsx("h-10 px-3.5 rounded-full inline-flex items-center hover:bg-white hover:text-home max-sm:h-11 max-sm:px-1", i === 4 && "max-sm:hidden")}>{label}</Link>
          ))}</nav>
        </div>
      </footer>
    </div>
  );
}

function Step({ n, title, body, children }: { n: number; title: string; body: string; children: React.ReactNode }) {
  return (
    <li className="reveal max-md:flex max-md:flex-col-reverse max-md:rounded-[26px] max-md:bg-[#eef2ff] max-md:p-5">
      <div aria-hidden className="rounded-[24px] bg-[#e4e9ff] min-h-[206px] p-5 lg:p-[26px] flex flex-col justify-center max-md:mt-5 max-md:min-h-0 max-md:rounded-none max-md:bg-transparent max-md:p-0">{children}</div>
      <div>
        <h3 className="mt-6 text-[22px] tracking-[-0.025em] max-md:mt-0 max-md:flex max-md:items-center max-md:gap-3"><span aria-hidden className="md:hidden size-8 rounded-full bg-home text-white text-[15px] tracking-normal grid place-items-center">{n}</span>{title}</h3>
        <p className="mt-1.5 max-md:mt-2.5 text-[17px] max-md:text-[16px] text-muted">{body}</p>
      </div>
    </li>
  );
}
