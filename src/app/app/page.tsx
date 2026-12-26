import Link from "next/link";
import clsx from "clsx";
import { CalendarClock, ChevronRight, CreditCard, Inbox, Mail, Plus, PowerOff, Rocket } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { countRecords, crmHref, crmsFor } from "@/lib/crm";
import { TEMPLATES } from "@/lib/templates";
import { aiAvailable } from "@/lib/ai";
import { greeting, todayFor, type TodayItem } from "@/lib/today";
import { PromptBuilder } from "@/components/prompt-builder";
import { CrmCard } from "@/components/crm-card";
import { TemplateGallery, type GalleryTemplate } from "@/components/template-gallery";

export const metadata = { title: "Home" };

const LOOK: Record<TodayItem["kind"], [React.ComponentType<{ className?: string }>, string]> = {
  late: [CalendarClock, "bg-[#fde5e2] text-[#8c1d15]"], card: [CreditCard, "bg-[#fde5e2] text-[#8c1d15]"], offline: [PowerOff, "bg-[#fff0d2] text-[#7a4b00]"], email: [Mail, "bg-[#fff0d2] text-[#7a4b00]"],
  task: [CalendarClock, "bg-[#e4ebff] text-home-link"], new: [Inbox, "bg-[#ddf5e8] text-[#0a5c40]"], publish: [Rocket, "bg-[#e4ebff] text-home-link"],
};
const MAX = 6;

export default async function Home() {
  const user = await requireUser();
  const crms = [...crmsFor(user)].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const items = todayFor(user);
  const templates: GalleryTemplate[] = TEMPLATES.slice(0, 4).map((t) => ({ id: t.id, name: t.name, color: t.color, icon: t.icon, audience: t.audience, category: t.category, schema: t.build() }));

  return (
    <div className="page-w pt-5 pb-16">
      <h1 className="text-[30px] sm:text-[34px] leading-tight font-medium tracking-[-0.035em] mb-5">{greeting(user)}</h1>

      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-4">
        <section id="build" className="home-blue home-grid rounded-[28px] text-white p-5 sm:p-8 scroll-mt-24 flex flex-col">
          <h2 className="text-[24px] sm:text-[30px] leading-[1.15] tracking-[-0.03em]">What should we build next?</h2>
          <p className="mt-1.5 text-[15.5px] text-[#e4eaff]">Describe your business in your own words. You check everything before it goes live.</p>
          <div className="mt-6 flex-1 flex flex-col"><PromptBuilder aiOn={aiAvailable()} /></div>
        </section>

        <section className="rounded-[28px] bg-white p-5 sm:p-7">
          {crms.length === 0 ? <Start /> : (
            <>
              <h2 className="text-[19px] tracking-[-0.02em]">For you today</h2>
              {items.length === 0 ? <p className="mt-3 text-[15px] text-muted">Nothing is waiting for you. Tasks given to you and new records show up here.</p> : (
                <ul className="mt-2">
                  {items.slice(0, MAX).map((it) => {
                    const [I, tone] = LOOK[it.kind];
                    return (
                      <li key={it.id} className="border-t border-line first:border-0">
                        <Link href={it.href} target={it.newTab ? "_blank" : undefined} className="group flex items-center gap-3.5 -mx-2 px-2 py-3 rounded-2xl hover:bg-paper">
                          <span className={clsx("size-10 shrink-0 rounded-[13px] grid place-items-center", tone)}><I className="size-[18px]" /></span>
                          <span className="min-w-0 flex-1"><span className="block text-[15px] font-medium truncate">{it.title}</span><span className="block text-[13.5px] text-muted truncate">{it.sub}</span></span>
                          <ChevronRight className="size-[18px] shrink-0 text-[#8b97c2] group-hover:text-home-link" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
              {items.length > MAX && <p className="mt-2 text-[14px] text-muted">And {items.length - MAX} more. Open a CRM to see all its tasks.</p>}
            </>
          )}
        </section>
      </div>

      {crms.length > 0 && (
        <section className="mt-10">
          <Head title="My CRMs" action={crms.length > 4 && <Link href="/app/crms" className="hit text-[14.5px] font-medium text-home-link hover:underline">See all {crms.length}</Link>} />
          <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {crms.slice(0, 4).map((c) => <CrmCard key={c.id} crm={c} records={countRecords(c.id)} href={crmHref(c, user)} manage={crmHref(c, user).startsWith("/app/")} canDelete={user.superAdmin || c.ownerId === user.id} />)}
            {crms.length < 4 && (
              <Link href="/build" className="rounded-[24px] border-2 border-dashed border-[#b9c8ff] grid place-items-center min-h-[200px] text-center p-6 text-home-link hover:bg-white/60 transition-colors">
                <span><Plus className="mx-auto size-6" /><span className="mt-2 block font-medium text-[15.5px]">New CRM</span></span>
              </Link>
            )}
          </div>
        </section>
      )}

      <section className="mt-10">
        <Head title="Start from a template" action={<Link href="/app/templates" className="hit text-[14.5px] font-medium text-home-link hover:underline">See all {TEMPLATES.length}</Link>} />
        <TemplateGallery templates={templates} bare />
      </section>
    </div>
  );
}

/** What a new customer sees instead of today's list: the way from nothing to a working CRM. */
function Start() {
  return (
    <>
      <h2 className="text-[19px] tracking-[-0.02em]">Your first CRM in three steps</h2>
      <ol className="mt-4 space-y-5">
        {[["Describe your business", "Type a sentence or two, or pick a template below."], ["Check the draft", "See the modules and fields, and change anything by asking."], ["Publish and invite your team", "Everyone signs in at your own link."]].map(([t, b], i) => (
          <li key={t} className="flex gap-3.5">
            <span className="size-9 shrink-0 rounded-full bg-[#e4ebff] text-home-link text-[15px] font-medium grid place-items-center">{i + 1}</span>
            <span><span className="block text-[15.5px] font-medium">{t}</span><span className="block text-[14.5px] text-muted leading-snug mt-0.5">{b}</span></span>
          </li>
        ))}
      </ol>
    </>
  );
}

function Head({ title, action }: { title: string; action?: React.ReactNode }) {
  return <div className="flex items-end justify-between gap-4 mb-4 px-1"><h2 className="text-[20px] tracking-[-0.02em]">{title}</h2>{action}</div>;
}
