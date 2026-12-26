import Link from "next/link";
import { Logo } from "./ui";

/** Who runs this service, for the legal pages. Set these before taking customers (see .env.example). */
export const operator = {
  name: process.env.BEYONCRM_LEGAL_NAME || "BeyonCRM",
  address: process.env.BEYONCRM_LEGAL_ADDRESS || "",
  country: process.env.BEYONCRM_LEGAL_COUNTRY || "",
  email: process.env.BEYONCRM_SUPPORT_EMAIL || "support@beyoncrm.app",
};

export function LegalPage({ title, updated, sections }: { title: string; updated: string; sections: { h: string; p: React.ReactNode[] }[] }) {
  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-line">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" aria-label="BeyonCRM home"><Logo /></Link>
          <nav className="flex gap-5 text-[14px] text-muted"><Link href="/privacy" className="hover:text-ink">Privacy</Link><Link href="/terms" className="hover:text-ink">Terms</Link></nav>
        </div>
      </header>
      <main id="main" className="max-w-3xl mx-auto px-4 sm:px-6 py-14">
        <h1 className="text-[34px] font-semibold tracking-[-0.03em]">{title}</h1>
        <p className="mt-2 text-sm text-muted">Last updated {updated}</p>
        {sections.map((s) => (
          <section key={s.h} className="mt-9">
            <h2 className="text-[19px] font-semibold tracking-tight">{s.h}</h2>
            {s.p.map((x, i) => <div key={i} className="mt-3 text-[15.5px] leading-relaxed text-ink-2">{x}</div>)}
          </section>
        ))}
        <p className="mt-12 pt-6 border-t border-line text-sm text-muted">{operator.name}{operator.address ? `, ${operator.address}` : ""} · <a href={`mailto:${operator.email}`} className="text-brand underline underline-offset-2">{operator.email}</a></p>
      </main>
    </div>
  );
}
