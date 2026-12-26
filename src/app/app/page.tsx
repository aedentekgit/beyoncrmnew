import Link from "next/link";
import clsx from "clsx";
import { CalendarClock, CreditCard, Inbox, Mail, Plus, PowerOff, Rocket } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { countRecords, crmHref, crmsFor } from "@/lib/crm";
import { TEMPLATES } from "@/lib/templates";
import { greeting, todayFor, type TodayItem } from "@/lib/today";
import { PromptBuilder } from "@/components/prompt-builder";
import { CrmCard } from "@/components/crm-card";
import { NextStep, nextCrm } from "@/components/next-step";
import { TemplateGallery, type GalleryTemplate } from "@/components/template-gallery";

export const metadata = { title: "Home" };

const LOOK: Record<TodayItem["kind"], [React.ComponentType<{ className?: string }>, string]> = {
  late: [CalendarClock, "bg-[#fde5e2] text-[#8c1d15]"], card: [CreditCard, "bg-[#fde5e2] text-[#8c1d15]"], offline: [PowerOff, "bg-[#fff0d2] text-[#7a4b00]"], email: [Mail, "bg-[#fff0d2] text-[#7a4b00]"],
  task: [CalendarClock, "bg-[#e4ebff] text-home-link"], new: [Inbox, "bg-[#ddf5e8] text-[#0a5c40]"], publish: [Rocket, "bg-[#e4ebff] text-home-link"],
};
/** What the button on each line does. */
const DO: Record<TodayItem["kind"], string> = { late: "Open", card: "Fix", offline: "Fix", email: "Confirm", task: "Open", new: "See", publish: "Publish" };
const MAX = 4;

export default async function Home() {
  const user = await requireUser();
  const crms = [...crmsFor(user)].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const next = nextCrm(user, crms);
  // The card under the banner already says "publish this one", so the list doesn't repeat it.
  const items = todayFor(user).filter((it) => it.id !== `pub-${next?.id}`);
  const lap = !!next || crms.length === 0;
  const templates: GalleryTemplate[] = TEMPLATES.slice(0, 4).map((t) => ({ id: t.id, name: t.name, color: t.color, icon: t.icon, audience: t.audience, category: t.category, schema: t.build() }));

  return (
    <div className="page-w pt-5 pb-16">
      <section id="build" className={clsx("build-hero relative overflow-hidden rounded-[30px] sm:rounded-[34px] text-white scroll-mt-24 px-4 sm:px-9 xl:px-[52px] pt-8 sm:pt-11 xl:pt-[52px]", lap ? "pb-[104px] sm:pb-[142px]" : "pb-7 sm:pb-11")}>
        <Board />
        <h1 className="relative max-sm:px-1.5 text-[33px] sm:text-[42px] xl:text-[50px] leading-[1.1] tracking-[-0.05em]"><span className="block">{greeting(user)}.</span> <span className="block text-balance">What should we build next?</span></h1>
        <div className="relative mt-6 sm:mt-[30px]"><PromptBuilder /></div>
      </section>

      <div className={clsx("relative space-y-3 sm:space-y-3.5", lap ? "mx-2 sm:mx-5 xl:mx-8 -mt-20 sm:-mt-[108px]" : "mt-3.5")}>
        {next ? <NextStep crm={next} /> : crms.length === 0 && <Start />}
        {items.length > 0 && (
          <section aria-label="For you today">
            <ul className="grid gap-3 sm:gap-3.5 lg:grid-cols-2">
              {items.slice(0, MAX).map((it) => {
                const [I, tone] = LOOK[it.kind];
                return (
                  <li key={it.id} className="min-w-0 lg:odd:last:col-span-2">
                    <Link href={it.href} target={it.newTab ? "_blank" : undefined} className="group flex items-center gap-3.5 sm:gap-4 rounded-[22px] sm:rounded-[26px] bg-white px-4 sm:px-6 py-3.5 sm:py-[22px]">
                      <span className={clsx("size-11 sm:size-[46px] shrink-0 rounded-[15px] grid place-items-center", tone)}><I className="size-5" /></span>
                      <span className="min-w-0 flex-1"><span className="block text-[16px] font-medium leading-snug sm:truncate max-sm:line-clamp-2">{it.title}</span><span className="block text-[14.5px] leading-snug sm:leading-normal text-muted sm:truncate max-sm:line-clamp-2 max-sm:mt-0.5">{it.sub}</span></span>
                      <span className="shrink-0 h-[38px] px-[18px] rounded-full bg-[#eaf0ff] text-[15px] font-medium text-home inline-flex items-center transition-colors group-hover:bg-home group-hover:text-white">{DO[it.kind]}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            {items.length > MAX && <p className="mt-3 px-2 text-[14.5px] text-muted">And {items.length - MAX} more. Open a CRM to see all its tasks.</p>}
          </section>
        )}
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

/** A faint CRM board in the corner of the blue banner: what the words in the box turn into. */
function Board() {
  return (
    <div aria-hidden className="build-board max-xl:hidden absolute -top-3 right-5 w-[340px] 2xl:w-[460px] grid grid-cols-3 gap-2.5">
      {[[46, 62, 50], [62, 40, 56], [50, 44, 60]].map((cards, i) => (
        <div key={i} className="rounded-[16px] bg-white/[.07] p-2 pt-6 space-y-2">{cards.map((w, k) => <div key={k} className="rounded-[10px] bg-white/[.13] p-2.5"><span className="block h-1.5 rounded-full bg-white/50" style={{ width: `${w}%` }} /><span className="mt-2 block h-1.5 w-4/5 rounded-full bg-white/20" /></div>)}</div>
      ))}
    </div>
  );
}

/** What a new customer sees first: the way from nothing to a working CRM. */
function Start() {
  return (
    <section className="rounded-[26px] sm:rounded-[30px] bg-white p-4 sm:p-6 shadow-[0_24px_50px_-34px_rgba(19,29,79,.5)]">
      <h2 className="px-1 text-[19px] sm:text-[22px] tracking-[-0.025em]">Your first CRM in three steps</h2>
      <ol className="mt-4 grid gap-2 sm:gap-2.5 md:grid-cols-3">
        {[["Describe your business", "In the box above, or pick a template"], ["Check the draft", "Change anything by asking"], ["Publish it", "Your team signs in at its own link"]].map(([t, b], i) => (
          <li key={t} className={clsx("min-w-0 rounded-[18px] sm:rounded-[20px] px-4 py-3 sm:py-[15px] flex items-center gap-3.5", i ? "bg-paper" : "bg-[#e0e8ff]")}>
            <span className={clsx("size-9 shrink-0 rounded-full grid place-items-center text-[16px] font-medium", i ? "bg-[#dfe6fb]" : "bg-home text-white")}>{i + 1}</span>
            <span className="min-w-0"><span className="block text-[16px] font-medium leading-snug">{t}</span><span className="block text-[14.5px] text-muted">{b}</span></span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Head({ title, action }: { title: string; action?: React.ReactNode }) {
  return <div className="flex items-end justify-between gap-4 mb-4 px-1"><h2 className="text-[20px] tracking-[-0.02em]">{title}</h2>{action}</div>;
}
