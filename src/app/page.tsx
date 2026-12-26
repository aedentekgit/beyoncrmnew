import type { Viewport } from "next";
import Link from "next/link";
import clsx from "clsx";
import {
  ArrowRight, Building2, CalendarDays, ChartColumn, Check, FileCheck, Fingerprint, LayoutDashboard, Lock, Minus, Plus, Receipt, ScrollText, Search, Shield, ShoppingCart, Sparkles, Users,
} from "lucide-react";
import { Logo } from "@/components/ui";
import { PricingGrid } from "@/components/pricing";
import { SiteNav } from "@/components/site-nav";
import { SitePrompt } from "@/components/site-prompt";
import "@/components/admin-font";
import { getUser } from "@/lib/auth";

export const viewport: Viewport = { themeColor: "#cdd8ff" };

const wrap = "max-w-[1248px] mx-auto px-5 sm:px-6";
const h2 = "text-[36px] sm:text-[46px] lg:text-[52px] leading-[1.06] tracking-[-0.045em] text-balance";

const SECURITY = [
  { icon: Lock, t: "Encrypted fields", b: "Phone, tax and ID numbers are encrypted, with a separate key for each CRM." },
  { icon: Fingerprint, t: "Two-factor sign-in", b: "Ask everyone on your team for a code from their phone." },
  { icon: ScrollText, t: "A record of every change", b: "See who edited, exported or published, and when." },
  { icon: Shield, t: "Office-only access", b: "Allow sign-in only from your office network or VPN, from the Pro plan." },
  { icon: FileCheck, t: "GDPR and DPDP tools", b: "Export a person's data or erase it when they ask." },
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
  const deleted = (await searchParams).account === "deleted";
  return (
    <div className="site bg-white text-ink antialiased">
      {deleted && <p role="status" className="bg-[#ddf5e8] text-[#0a5c40] text-[15px] text-center px-4 py-3">Your account was deleted and you&rsquo;ve been signed out. Thanks for trying BeyonCRM.</p>}

      <SiteNav signedIn={!!user} />
      <div className="bg-[linear-gradient(180deg,#cdd8ff_0%,#e2e9ff_52%,#fff_100%)] pt-[84px] sm:pt-[108px] pb-[330px] sm:pb-[420px]">
        <div className={wrap}>
          <main id="main" className="text-center">
            <h1 className="text-home pt-10 sm:pt-[70px] text-[42px] sm:text-[64px] lg:text-[80px] leading-[1.03] tracking-[-0.055em] text-balance">Describe your business. <br className="max-sm:hidden" />Get the CRM it needs.</h1>
            <p className="mt-5 sm:mt-[26px] text-[18px] sm:text-[21px] leading-[1.5] text-ink-2 max-w-[620px] mx-auto text-balance">Write a sentence or two. BeyonCRM builds it, <br className="max-sm:hidden" />and you change anything by asking.</p>
            <div className="mt-8 sm:mt-[38px] max-w-[930px] mx-auto"><SitePrompt signedIn={!!user} /></div>
          </main>
        </div>
      </div>

      <div className={clsx(wrap, "-mt-[274px] sm:-mt-[368px]")}><ProductPicture /></div>

      <section id="how" className={clsx(wrap, "scroll-mt-0 pt-24 lg:pt-[130px]")}>
        <h2 className={clsx(h2, "max-w-[760px]")}>From a sentence to a working CRM in three steps</h2>
        <ol className="mt-10 lg:mt-[52px] grid gap-10 md:grid-cols-3 md:gap-6 lg:gap-11">
          <Step title="Describe it" body="Say what you sell and how your team works, or start from a template.">
            <p className="rounded-[14px] bg-white px-4 py-3.5 text-[16px] leading-snug">&ldquo;We run a dental clinic with two doctors&hellip;&rdquo;</p>
            <p className="mt-3.5 flex items-center gap-2 text-[15.5px] text-home-link"><Sparkles aria-hidden className="size-[18px] shrink-0" /> Patients, Appointments, Invoices</p>
          </Step>
          <Step title="Shape it" body="Add a field, a stage or a list by asking. Or change it by hand.">
            {[["Phone", "Encrypted"], ["Next visit", "Date"], ["Doctor", "Person"]].map(([a, b]) => <p key={a} className="mb-[7px] last:mb-0 rounded-[11px] bg-white px-[15px] py-2.5 flex justify-between text-[15.5px]">{a}<span className="text-muted">{b}</span></p>)}
          </Step>
          <Step title="Publish it" body="Your team signs in at your own web address. Undo a publish any time.">
            <p className="h-[50px] rounded-full bg-white px-5 flex items-center gap-2.5 text-[16px]"><Lock aria-hidden className="size-4 text-[#0a7a5a]" /> crm.yourclinic.in</p>
            <p className="mt-4 flex items-center gap-2 text-[15.5px] text-[#0a5c40]"><Check aria-hidden strokeWidth={2.4} className="size-[18px]" /> Live for 6 people</p>
          </Step>
        </ol>
      </section>

      <div className="max-w-[1248px] mx-auto px-2.5 sm:px-6 pt-24 lg:pt-[130px]">
        <section id="security" className="scroll-mt-28 rounded-[30px] sm:rounded-[36px] bg-[#e4e9ff] px-5 py-12 sm:px-12 lg:px-16 lg:py-[68px] grid gap-12 lg:grid-cols-[1fr_1.15fr] lg:gap-[72px]">
          <div>
            <h2 className={h2}>Your customers&rsquo; data is locked by default</h2>
            <p className="mt-5 text-[18px] sm:text-[19px] text-ink-2">Encryption, two-factor sign-in and the change record come with every paid plan.</p>
            <div className="mt-9 rounded-[20px] bg-white px-6 py-5 text-[16px]">
              <p className="font-medium mb-2">Kavya Iyer</p>
              <dl>{[["Phone", "•••• 2345"], ["PAN", "•••• 821F"], ["Last opened by", "Priya, 3:04 PM"]].map(([a, b]) => <div key={a} className="flex justify-between gap-4 py-2.5 border-t border-[#e3e9fb]"><dt className="text-muted">{a}</dt><dd>{b}</dd></div>)}</dl>
            </div>
          </div>
          <ul className="grid gap-x-9 gap-y-9 sm:grid-cols-2 content-center">
            {SECURITY.map(({ icon: I, t, b }) => <li key={t}><I aria-hidden className="size-[26px] text-home-link" /><h3 className="mt-3 text-[18.5px] tracking-[-0.015em]">{t}</h3><p className="mt-1 text-[16px] text-ink-2">{b}</p></li>)}
          </ul>
        </section>
      </div>

      <section className={clsx(wrap, "pt-24 lg:pt-[130px]")}>
        <h2 className={clsx(h2, "max-w-[800px]")}>More than an AI demo, easier than a developer project</h2>
        <table className="mt-9 lg:mt-11 w-full border-collapse text-left text-[17px] sm:text-[18px] max-sm:block">
          <caption className="sr-only">BeyonCRM compared with other ways to get a CRM</caption>
          <thead className="max-sm:sr-only"><tr>
            <th className="w-[44%]"><span className="sr-only">What you get</span></th>
            {COMPARED.map((c, i) => <th key={c} scope="col" className={clsx("pb-[18px] px-3 lg:px-6", i ? "font-normal text-[16px] text-muted" : "font-medium")}>{c}</th>)}
          </tr></thead>
          <tbody className="max-sm:block">
            {COMPARE.map(([label, ...cols]) => (
              <tr key={label} className="max-sm:block max-sm:py-4 border-t border-[#dbe2f6]">
                <th scope="row" className="sm:py-[19px] pr-3 font-normal max-sm:block max-sm:pb-2">{label}</th>
                {cols.map((yes, i) => (
                  <td key={COMPARED[i]} className={clsx("sm:px-3 lg:px-6 max-sm:inline-flex max-sm:items-center max-sm:gap-1.5 max-sm:mr-4 max-sm:text-[13.5px] max-sm:text-muted", !i && "sm:bg-[#e4e9ff]")}>
                    {yes ? <Check aria-hidden strokeWidth={2.4} className={clsx("size-[18px] sm:size-[22px]", i ? "text-ink-2" : "text-home-link")} /> : <Minus aria-hidden className="size-[18px] sm:size-[22px] text-[#8f9bc4]" />}
                    <span className="sr-only">{yes ? "Yes" : "No"}</span><span aria-hidden className="sm:hidden">{["BeyonCRM", "Frameworks", "AI apps"][i]}</span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section id="pricing" className="scroll-mt-8 mt-24 lg:mt-[130px] bg-[#f3f5fe] py-20 lg:py-[110px]">
        <div className={wrap}>
          <h2 className={h2}>Pay for each CRM, not for each person</h2>
          <p className="mt-4 mb-10 lg:mb-[46px] text-[18px] sm:text-[19px] text-muted">Change plan or cancel any time.</p>
          <PricingGrid signedIn={!!user} />
        </div>
      </section>

      <div className="bg-home text-white">
        <div className={clsx(wrap, "py-20 lg:py-[110px]")}>
          <h2 className="text-[44px] sm:text-[60px] lg:text-[72px] leading-[1.02] lg:leading-none tracking-[-0.055em] max-w-[900px]">Your business is one of a kind. Your CRM can be too.</h2>
          <div className="mt-9 lg:mt-10 flex flex-wrap items-center gap-x-6 gap-y-4">
            <Link href={user ? "/build" : "/signup"} className="h-[60px] px-7 rounded-full bg-white text-home text-[16.5px] font-medium inline-flex items-center gap-2.5 hover:bg-[#e4e9ff]">Start building free <ArrowRight aria-hidden className="size-[18px]" /></Link>
            <span className="text-[17px] text-[#d5dcf7]">No card needed</span>
          </div>
        </div>
      </div>

      <footer className="bg-[#e4e9ff]">
        <div className={clsx(wrap, "py-8 sm:py-9 flex flex-wrap items-center gap-x-6 gap-y-3 text-[16px] text-ink-2")}>
          <Link href="/" aria-label="BeyonCRM home" className="mr-auto max-sm:w-full rounded-lg"><Logo className="sm:!text-[25px]" /></Link>
          <nav aria-label="Footer" className="-mx-3.5 flex flex-wrap gap-x-1">{[["#security", "Security"], ["#pricing", "Pricing"], ["/privacy", "Privacy"], ["/terms", "Terms"], user ? ["/app", "Dashboard"] : ["/login", "Sign in"]].map(([href, label]) => (
            <Link key={href} href={href} className="h-10 px-3.5 rounded-full inline-flex items-center hover:bg-white hover:text-home">{label}</Link>
          ))}</nav>
        </div>
      </footer>
    </div>
  );
}

function Step({ title, body, children }: { title: string; body: string; children: React.ReactNode }) {
  return (
    <li>
      <div aria-hidden className="rounded-[24px] bg-[#e4e9ff] min-h-[206px] p-5 lg:p-[26px] flex flex-col justify-center">{children}</div>
      <h3 className="mt-6 text-[22px] tracking-[-0.025em]">{title}</h3>
      <p className="mt-1.5 text-[17px] text-muted">{body}</p>
    </li>
  );
}

const MENU = [[LayoutDashboard, "Dashboard"], [Building2, "Contractors"], [Receipt, "Quotes"], [ShoppingCart, "Orders"], [CalendarDays, "Calendar"], [ChartColumn, "Reports"]] as const;
const BOARD: [string, string, string, [string, string, string][]][] = [
  ["Draft", "#3355ff", "₹1,57,000", [["Quote #101", "Acme Traders", "₹1,24,000"], ["Quote #105", "Nova Labs", "₹33,000"]]],
  ["Sent", "#7c4dff", "₹3,72,500", [["Quote #102", "Metro Works", "₹2,18,000"], ["Quote #104", "Coastal Homes", "₹77,500"], ["Quote #108", "Sunrise Foods", "₹77,000"]]],
  ["Accepted", "#0f9d7a", "₹5,17,000", [["Quote #103", "Silver Line", "₹3,35,000"], ["Quote #106", "Green Leaf", "₹1,82,000"]]],
  ["Rejected", "#c5352a", "₹48,000", [["Quote #107", "Blue Ocean", "₹48,000"]]],
];

/** What the sentence in the box turns into: the same menu and board as the real thing, with example records. */
function ProductPicture() {
  return (
    <div role="img" aria-label="Example of a finished CRM: a building materials company's quotes on a board with four stages" className="rounded-[22px] sm:rounded-[26px] border border-[#c5d0f5] bg-white shadow-[0_36px_70px_-46px_rgba(35,57,167,.55)] p-3 sm:p-[18px] grid md:grid-cols-[210px_minmax(0,1fr)] lg:grid-cols-[232px_minmax(0,1fr)] gap-[18px] overflow-hidden">
      <div className="max-md:hidden rounded-[18px] bg-[#f3f5fe] px-3 pt-4 pb-10">
        <div className="flex items-center gap-[11px] px-1.5 pb-4 text-[15.5px] leading-[1.2] font-medium"><span className="size-9 shrink-0 rounded-[11px] bg-home text-white grid place-items-center">B</span> Building Materials CRM</div>
        {MENU.map(([I, t]) => <div key={t} className={clsx("h-[42px] px-[13px] rounded-[11px] flex items-center gap-[11px] text-[15px]", t === "Quotes" ? "bg-home text-white font-medium" : "text-ink-2", t === "Calendar" && "mt-3")}><I className="size-[18px]" /> {t}</div>)}
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-2.5 px-1 pt-1.5 pb-[18px]">
          <span className="text-[26px] sm:text-[30px] leading-none font-medium tracking-[-0.035em]">Quotes</span><span className="text-muted">8</span>
          <span className="max-lg:hidden ml-auto w-[220px] h-[42px] px-[18px] rounded-full bg-[#f3f5fe] flex items-center gap-2 text-[14.5px] text-muted"><Search className="size-4" /> Search quotes</span>
          <span className="max-lg:ml-auto h-[42px] px-[18px] rounded-full bg-home text-white text-[14.5px] font-medium flex items-center gap-2 whitespace-nowrap"><Plus className="size-4" /> New quote</span>
        </div>
        <div className="grid grid-cols-[repeat(4,minmax(212px,1fr))] xl:grid-cols-4 gap-3">
          {BOARD.map(([stage, dot, sum, cards]) => (
            <div key={stage} className="rounded-[16px] bg-[#edf1ff] p-[11px] space-y-2">
              <div className="flex items-center gap-2 px-[3px] pb-0.5 text-[14.5px]"><span className="size-[9px] rounded-full" style={{ background: dot }} /><span className="font-medium">{stage}</span><span className="ml-auto text-[13.5px] text-muted tabular-nums">{sum}</span></div>
              {cards.map(([t, who, v]) => <div key={t} className="rounded-[12px] border border-[#e0e6f8] bg-white px-3.5 py-3 text-[14.5px]"><div className="font-medium">{t}</div><div className="mt-0.5 flex justify-between gap-2 text-[13.5px] text-muted"><span className="truncate">{who}</span><span className="text-ink tabular-nums">{v}</span></div></div>)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
