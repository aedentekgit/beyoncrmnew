import Link from "next/link";
import { Logo } from "./ui";
import "./admin-font";

/** Who runs this service, for the legal pages. Set these before taking customers (see .env.example). */
export const operator = {
  name: process.env.BEYONCRM_LEGAL_NAME || "BeyonCRM",
  address: process.env.BEYONCRM_LEGAL_ADDRESS || "",
  country: process.env.BEYONCRM_LEGAL_COUNTRY || "",
  email: process.env.BEYONCRM_SUPPORT_EMAIL || "support@beyoncrm.app",
};

export function LegalPage({ title, updated, sections }: { title: string; updated: string; sections: { h: string; p: React.ReactNode[] }[] }) {
  return (
    <div className="day antialiased pb-16">
      <header>
        <div className="max-w-[920px] mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          <Link href="/" aria-label="BeyonCRM home"><Logo /></Link>
          <nav aria-label="Legal" className="flex gap-0.5 text-[15px] text-ink-2">{[["/privacy", "Privacy"], ["/terms", "Terms"]].map(([href, label]) => <Link key={href} href={href} aria-current={title.startsWith(label) ? "page" : undefined} className="h-10 px-4 rounded-full inline-flex items-center hover:bg-white/70 aria-[current=page]:bg-home aria-[current=page]:text-white">{label}</Link>)}</nav>
        </div>
      </header>
      <main id="main" className="max-w-[920px] mx-auto px-4 sm:px-6 pt-4"><div className="rounded-[32px] bg-white px-5 py-9 sm:px-14 sm:py-14">
        <h1 className="text-[34px] sm:text-[42px] leading-tight tracking-[-0.04em]">{title}</h1>
        <p className="mt-2 text-sm text-muted">Last updated {updated}</p>
        {sections.map((s) => (
          <section key={s.h} className="mt-9">
            <h2 className="text-[20px] font-medium tracking-[-0.02em]">{s.h}</h2>
            {s.p.map((x, i) => <div key={i} className="mt-3 text-[16px] leading-relaxed text-ink-2 max-w-[72ch]">{x}</div>)}
          </section>
        ))}
        <p className="mt-12 pt-6 border-t border-line text-sm text-muted">{operator.name}{operator.address ? `, ${operator.address}` : ""}. <a href={`mailto:${operator.email}`} className="text-brand underline underline-offset-2">{operator.email}</a></p>
      </div></main>
    </div>
  );
}
