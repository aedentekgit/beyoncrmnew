import Link from "next/link";
import { Bot, CheckCircle2, CircleAlert, CreditCard, Globe, KeyRound, Mail, MailQuestion, PowerOff, TrendingUp } from "lucide-react";
import clsx from "clsx";
import { adminLocale, adminTwoFactor, requireAdmin } from "@/lib/admin";
import { settingStatus } from "@/lib/config";
import { demoBilling, paymentProvider } from "@/lib/billing";
import { read } from "@/lib/db";
import { formatDate, formatDayShort, todayIn } from "@/lib/format";
import { isOnline, plan, allPlans } from "@/lib/plans";
import { hasSubscription } from "@/lib/saas-core";
import { ago } from "@/components/crm-card";
import { crmState } from "@/components/admin-crm-detail";
import { Chip, Letter, PageTitle, Panel, softBtn } from "@/components/admin-ui";

export const metadata = { title: { absolute: "Home · Admin · BeyonCRM" } };

const DAYS = 14;
type Tone = "red" | "amber" | "blue";
type Item = { tone: Tone; icon: React.ReactNode; title: string; text: string; button: string; href: string };

export default async function AdminHome() {
  await requireAdmin();
  const db = read();
  const loc = adminLocale();
  const week = Date.now() - 7 * 864e5;
  const s = (n: number) => (n === 1 ? "" : "s");

  // Only CRMs with a running subscription bring in money; plans given by hand are counted apart.
  const paying = db.crms.filter((c) => c.plan !== "free" && hasSubscription(c));
  const given = db.crms.filter((c) => c.plan !== "free" && !hasSubscription(c)).length;
  const mrr = paying.reduce((a, c) => a + plan(c.plan).priceUsd, 0);
  const mrrInr = paying.reduce((a, c) => a + plan(c.plan).priceInr, 0);
  const recordsOf = (id: string) => Object.values(db.records[id] ?? {}).reduce((a, r) => a + r.length, 0);
  const records = db.crms.reduce((a, c) => a + recordsOf(c.id), 0);
  const live = db.crms.filter((c) => isOnline(c) && !c.suspended).length;
  const newThisWeek = db.users.filter((u) => new Date(u.createdAt).getTime() > week).length;
  const active = new Set(db.sessions.filter((x) => new Date(x.lastSeenAt).getTime() > week).map((x) => x.userId)).size;
  const storageMb = db.files.reduce((a, f) => a + f.size, 0) / 1048576;

  // Sign-ups per day, in the admin's time zone
  const today = todayIn(loc.timeZone);
  const days = Array.from({ length: DAYS }, (_, i) => { const d = new Date(`${today}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - (DAYS - 1 - i)); return d.toISOString().slice(0, 10); });
  const perDay = new Map(days.map((d) => [d, 0]));
  for (const u of db.users) { const k = formatDate(u.createdAt, { dateFormat: "ymd", timeZone: loc.timeZone }); if (perDay.has(k)) perDay.set(k, perDay.get(k)! + 1); }
  const series = days.map((d) => ({ day: d, n: perDay.get(d)! }));

  // What needs the owner, most urgent first
  const items: Item[] = [];
  const add = (tone: Tone, icon: React.ReactNode, title: string, text: string, button: string, href: string) => items.push({ tone, icon, title, text, button, href });
  if (!adminTwoFactor()) add("red", <KeyRound />, "Protect this console", "Two-factor is off, and this login opens every customer's data.", "See how", "/admin/system");
  const pastDue = db.crms.filter((c) => c.billing?.status === "past_due");
  for (const c of pastDue) add("red", <CreditCard />, `Card failed: ${c.name}`, "The payment provider is retrying it.", "View", `/admin/crms?view=${c.id}`);
  if (!settingStatus("RESEND_API_KEY").source) add("amber", <Mail />, "Email isn't connected", "Invites, confirmations and password resets can't be sent.", "Connect", "/admin/integrations?service=resend");
  if (!paymentProvider()) add("amber", <CreditCard />, "Payments aren't connected", demoBilling() ? "Demo billing is on: anyone can upgrade for free." : "Customers can't upgrade by themselves yet.", "Connect", "/admin/integrations?service=paddle");
  if (!settingStatus("GEMINI_API_KEY").source && !settingStatus("ANTHROPIC_API_KEY").source) add("amber", <Bot />, "No AI is connected", "The builder picks a template instead of designing.", "Connect", "/admin/integrations?service=gemini");
  const failed = db.audit.filter((e) => (e.action === "login.failed" || e.action === "admin.login_failed") && new Date(e.at).getTime() > week).length;
  if (failed >= 10) add("amber", <CircleAlert />, `${failed} failed sign-ins`, "In the last 7 days. Check they're from people you know.", "Review", "/admin/activity?kind=failed");
  const offline = db.crms.filter((c) => c.status === "live" && !isOnline(c) && !c.suspended).length;
  if (offline) add("amber", <PowerOff />, `${offline} CRM${s(offline)} offline`, "Published, but without a paid plan.", "View", "/admin/crms?status=offline");
  const near = db.crms.filter((c) => c.plan !== "business" && recordsOf(c.id) >= plan(c.plan).limits.records * 0.8);
  for (const c of near.slice(0, 2)) add("blue", <TrendingUp />, `${c.name} is nearly full`, `${recordsOf(c.id).toLocaleString("en-US")} of ${plan(c.plan).limits.records.toLocaleString("en-US")} records. A good time to offer an upgrade.`, "View", `/admin/crms?view=${c.id}`);
  const dns = db.crms.flatMap((c) => c.domains.filter((d) => d.status !== "verified")).length;
  if (dns) add("blue", <Globe />, `${dns} domain${s(dns)} waiting for DNS`, "The customer still has to add the records.", "View", "/admin/crms?domain=pending");
  const unconfirmed = db.users.filter((u) => u.emailVerified === false).length;
  if (unconfirmed) add("blue", <MailQuestion />, `${unconfirmed} email${s(unconfirmed)} not confirmed`, "They can't join a CRM they're invited to until they confirm.", "View", "/admin/users?email=unconfirmed");
  const tones = { red: "bg-[#fde5e2] text-[#a3231a]", amber: "bg-[#fff0d6] text-[#7a4b00]", blue: "bg-[#e4ebff] text-home-link" };

  const newest = <T extends { createdAt: string }>(l: T[]) => [...l].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
  const emailOf = (id: string) => db.users.find((u) => u.id === id)?.email ?? "Deleted account";
  const byPlan = allPlans().map((p) => ({ p, n: db.crms.filter((c) => c.plan === p.id).length }));

  return (
    <>
      <PageTitle title="Your platform today" sub={formatDate(new Date().toISOString(), { dateFormat: "long", timeZone: loc.timeZone })} />

      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] gap-4">
        {/* The one loud thing on the page: money in, over the customers coming in. */}
        <section className="rounded-[28px] home-blue home-grid text-white p-6 sm:p-7 flex flex-col">
          <h2 className="text-[16px]">Coming in each month</h2>
          <div className="mt-1 text-[56px] sm:text-[72px] leading-[1.05] font-medium tracking-[-0.055em] tabular-nums">${mrr.toLocaleString("en-US")}</div>
          <p className="mt-1.5 text-[15px] text-[#e4eaff]">{paying.length ? `From ${paying.length} paying CRM${s(paying.length)}, ₹${mrrInr.toLocaleString("en-IN")} at India prices` : "No paying CRMs yet"}{given ? `. ${given} more ${given === 1 ? "has" : "have"} a plan you gave.` : "."}</p>
          <SignupChart series={series} fmt={(d) => formatDayShort(d, "long")} />
        </section>

        <Panel title={items.length ? `${items.length} thing${s(items.length)} need${items.length === 1 ? "s" : ""} you` : "Nothing needs you"} className="!rounded-[28px]">
          {items.length === 0 ? (
            <p className="flex items-center gap-2.5 text-[15px] text-[#0a5c40]"><CheckCircle2 className="size-5" /> All set. New jobs show up here.</p>
          ) : (
            <ul className="-my-1.5">
              {items.map((it) => (
                <li key={it.title} className="flex items-center gap-3.5 py-3 border-t border-[#edf0fb] first:border-0">
                  <span className={clsx("size-11 shrink-0 rounded-[15px] grid place-items-center [&>svg]:size-5", tones[it.tone])}>{it.icon}</span>
                  <span className="min-w-0 flex-1"><span className="block text-[15px] font-medium leading-snug">{it.title}</span><span className="block text-[13.5px] leading-snug text-[#55608a]">{it.text}</span></span>
                  <Link href={it.href} aria-label={`${it.button}: ${it.title}`} className={clsx(softBtn, "shrink-0", it.tone === "red" && "!bg-home !text-white hover:!bg-home-hover")}>{it.button}</Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <dl className="mt-4 grid grid-cols-2 lg:grid-cols-4 rounded-[24px] bg-white overflow-hidden">
        {([
          ["Customers", db.users.length, `${newThisWeek} new this week, ${active} active`, "/admin/users"],
          ["CRMs live", live, `of ${db.crms.length} in total`, "/admin/crms?status=live"],
          ["Records stored", records, `across ${db.crms.length} CRM${s(db.crms.length)}`, "/admin/crms?sort=records"],
          ["Files", db.files.length, storageMb < 1 ? "under 1 MB" : `${storageMb.toFixed(1)} MB`, "/admin/system"],
        ] as const).map(([k, v, d, href]) => (
          <Link key={k} href={href} className="p-5 sm:px-6 hover:bg-[#f7f9ff] outline-offset-[-3px]">
            <dt className="text-[14px] text-[#55608a]">{k}</dt>
            <dd className="mt-0.5 text-[28px] font-medium tracking-[-0.03em] tabular-nums">{v.toLocaleString("en-US")}</dd>
            <dd className="text-[13.5px] text-[#55608a]">{d}</dd>
          </Link>
        ))}
      </dl>

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] md:grid-cols-2 xl:grid-cols-[1.15fr_1.15fr_.8fr] gap-4">
        <Panel title="Newest CRMs" action={<Link href="/admin/crms" className={softBtn}>See all</Link>}>
          <ul className="-mx-2.5 -mb-2">
            {newest(db.crms).map((c) => (
              <li key={c.id}><Link href={`/admin/crms?view=${c.id}`} className="flex items-center gap-3.5 px-2.5 py-2.5 rounded-2xl hover:bg-[#f3f6ff]">
                <Letter name={c.name} color={c.color} size={42} />
                <span className="min-w-0 flex-1"><span className="block text-[15px] font-medium truncate">{c.name}</span><span className="block text-[13.5px] text-[#55608a] truncate">{emailOf(c.ownerId)}</span></span>
                <Chip tone={crmState(c).tone}>{crmState(c).label}</Chip>
              </Link></li>
            ))}
            {!db.crms.length && <li className="px-2.5 pb-2 text-[14.5px] text-[#55608a]">No CRMs yet.</li>}
          </ul>
        </Panel>
        <Panel title="Newest customers" action={<Link href="/admin/users" className={softBtn}>See all</Link>}>
          <ul className="-mx-2.5 -mb-2">
            {newest(db.users).map((u) => (
              <li key={u.id}><Link href={`/admin/users?view=${u.id}`} className="flex items-center gap-3.5 px-2.5 py-2.5 rounded-2xl hover:bg-[#f3f6ff]">
                <Letter name={u.name} size={42} />
                <span className="min-w-0 flex-1"><span className="block text-[15px] font-medium truncate">{u.name}</span><span className="block text-[13.5px] text-[#55608a] truncate">{u.email}</span></span>
                <span className="text-[13.5px] text-[#55608a] whitespace-nowrap">{ago(u.createdAt)}</span>
              </Link></li>
            ))}
            {!db.users.length && <li className="px-2.5 pb-2 text-[14.5px] text-[#55608a]">No customers yet.</li>}
          </ul>
        </Panel>
        <Panel title="CRMs by plan" action={<Link href="/admin/plans" className={softBtn}>Edit plans</Link>} className="md:max-xl:col-span-2">
          <ul className="space-y-1 -mx-2.5">
            {byPlan.map(({ p, n }) => (
              <li key={p.id}><Link href={`/admin/crms?plan=${p.id}`} className="flex items-baseline gap-2 px-2.5 py-2 rounded-xl hover:bg-[#f3f6ff]">
                <span className="text-[15px]">{p.name}</span><span className="text-[13.5px] text-[#55608a]">{p.priceUsd ? `$${p.priceUsd}` : "free"}</span>
                <span className="ml-auto text-[20px] font-medium tabular-nums tracking-[-0.02em]">{n}</span>
              </Link></li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}

/** New customers per day: white bars on the blue card, with a hover label and a table for screen readers. */
function SignupChart({ series, fmt }: { series: { day: string; n: number }[]; fmt: (d: string) => string }) {
  const max = Math.max(1, ...series.map((x) => x.n)), total = series.reduce((a, x) => a + x.n, 0);
  return (
    <figure className="flex-1 flex flex-col pt-8">
      <figcaption className="flex justify-between gap-3 text-[14px] text-[#e4eaff] mb-3"><span>New customers, last {series.length} days</span><span className="tabular-nums font-medium text-white">{total}</span></figcaption>
      <div aria-hidden className="flex items-end gap-1 sm:gap-1.5 flex-1 min-h-[120px]">
        {series.map((x, i) => (
          <div key={x.day} title={`${fmt(x.day)}: ${x.n}`} className="group flex-1 h-full flex flex-col justify-end items-center">
            {x.n > 0 && <span className="text-[12px] tabular-nums mb-1">{x.n}</span>}
            <span className={clsx("w-full rounded-[7px] group-hover:bg-white", x.n ? (i === series.length - 1 ? "bg-white" : "bg-[#a9baff]") : "bg-[#5a75ff]")} style={{ height: x.n ? `${Math.max(12, (x.n / max) * 84)}%` : 6 }} />
          </div>
        ))}
      </div>
      <div aria-hidden className="mt-2 flex justify-between text-[13px] text-[#e4eaff]"><span>{fmt(series[0].day)}</span><span>Today</span></div>
      <table className="sr-only"><caption>New customers per day</caption><tbody>{series.map((x) => <tr key={x.day}><th scope="row">{fmt(x.day)}</th><td>{x.n}</td></tr>)}</tbody></table>
    </figure>
  );
}
