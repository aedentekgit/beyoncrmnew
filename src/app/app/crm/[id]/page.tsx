import { CrmSections } from "@/components/crm-tabs";
import { codeStudioOn, totalumEnabled } from "@/lib/totalum";
import { redirect } from "next/navigation";
import Link from "next/link";
import clsx from "clsx";
import { ArrowRight, Sparkles } from "lucide-react";
import { requireCrmOwner, roleFor } from "@/lib/auth";
import { canSee, countRecords, crmLocale, listRecords, liveSchema, money, recordTitle, userLocale } from "@/lib/crm";
import { formatDate, formatDayShort, todayIn } from "@/lib/format";
import { plan } from "@/lib/plans";
import { read } from "@/lib/db";
import { actionLabel } from "@/lib/action-label";
import { PublishButton } from "@/components/publish-button";
import { ago } from "@/components/crm-card";
import { rollback } from "../../actions";

export const metadata = { title: "Overview" };

const box = "rounded-[24px] bg-white p-5 sm:p-6";
const head = "text-[17px] tracking-[-0.015em]";

export default async function Overview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { crm, user } = await requireCrmOwner(id);
  // A Custom CRM's overview is its builder: chat, preview, versions and publish.
  if (crm.kind === "custom") redirect(`/build/${crm.id}`);
  const role = roleFor(crm, user) ?? "viewer";
  const db = read(), p = plan(crm.plan), loc = crmLocale(crm), mods = liveSchema(crm).modules;
  const live = crm.status === "live", last = crm.versions.at(-1);
  const dirty = live && JSON.stringify(crm.schema) !== JSON.stringify(crm.published);

  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
  const all = mods.flatMap((m) => listRecords(crm.id, m.key).map((r) => ({ m, r })));
  const total = countRecords(crm.id);

  // The pipeline: the first module with stages this person may see, and the money in it.
  const pipe = mods.find((m) => m.fields.some((f) => f.key === m.pipelineField && canSee(f, role)));
  const stage = pipe?.fields.find((f) => f.key === pipe.pipelineField);
  const value = pipe?.fields.find((f) => f.key === pipe.valueField && canSee(f, role))?.key;
  const deals = pipe ? listRecords(crm.id, pipe.key) : [];
  const worth = (rs: typeof deals) => rs.reduce((s, r) => s + (Number(r.data[value!]) || 0), 0);
  const stages = (stage?.options ?? []).map((o) => ({ o, rs: deals.filter((r) => r.data[stage!.key] === o) }));
  const most = Math.max(1, ...stages.map((s) => s.rs.length));

  const today = todayIn(loc.timeZone);
  const tasks = (db.activities[crm.id] ?? []).filter((t) => t.kind === "task" && !t.done).sort((a, b) => (a.due ?? "9999").localeCompare(b.due ?? "9999"))
    .flatMap((t) => { const x = all.find((y) => y.m.key === t.module && y.r.id === t.recordId); return x ? [{ t, ...x }] : []; });
  const late = tasks.filter(({ t }) => t.due && t.due < today).length;
  const who = (email?: string) => db.users.find((u) => u.email.toLowerCase() === email)?.name ?? email;
  const events = db.audit.filter((a) => a.crmId === crm.id).slice(-6).reverse();

  const sec = crm.security;
  const checks: [string, boolean][] = [
    ["Every change is logged", true], ["Private fields are encrypted", crm.schema.modules.some((m) => m.fields.some((f) => f.sensitive))], ["Private fields are hidden in lists", sec.maskSensitive],
    ["Two-factor for everyone", sec.requireMfa], ["Only allowed networks", sec.ipAllowlist.length > 0], ["Old records are cleaned up", sec.retentionDays > 0],
  ];

  const stats = [
    ["Records", total.toLocaleString("en-US"), `${all.filter(({ r }) => r.createdAt > weekAgo).length} new this week`],
    pipe && value ? [`Value of all ${pipe.name.toLowerCase()}`, money(crm, worth(deals)), `${deals.length} ${(deals.length === 1 ? pipe.singular : pipe.name).toLowerCase()}`] : ["Modules", String(mods.length), `of ${p.limits.modules} on ${p.name}`],
    ["Open tasks", String(tasks.length), late ? `${late} overdue` : "none overdue"],
    ["People", String(crm.members.length + 1), `of ${p.limits.seats} on ${p.name}`],
  ];

  return (
    <div className="space-y-4">
      {(!live || dirty) && (
        <section className="rounded-[24px] home-blue home-grid text-white p-5 sm:p-6 flex flex-wrap items-center gap-x-8 gap-y-4 [&_[role=alert]]:text-white [&_.text-mint]:text-white">
          <div className="flex-1 min-w-[240px]">
            <h2 className="text-[20px] tracking-[-0.02em]">{live ? "You have changes your team can't see yet" : "Ready to go live?"}</h2>
            <p className="mt-1 text-[15px] text-[#e4eaff]">{live ? "Publish them when you're happy with the draft." : "Publish it and your team can sign in at your own link. You can keep editing afterwards."}</p>
          </div>
          <div className="[&_button]:!bg-white [&_button]:!text-ink [&_button]:!h-11 [&_button]:!px-5"><PublishButton key={last?.version ?? 0} crmId={crm.id} live={live} label={live ? "Publish changes" : "Publish CRM"} /></div>
        </section>
      )}

      <CrmSections id={crm.id} studio={codeStudioOn() || (totalumEnabled() && !!(crm.studio?.length || crm.totalum))} />

      <dl className="rounded-[24px] bg-white grid grid-cols-2 lg:grid-cols-4 gap-y-5 p-5 sm:p-6">
        {stats.map(([k, v, sub]) => (
          <div key={k} className="min-w-0 pr-3"><dt className="text-[14.5px] text-muted truncate">{k}</dt><dd className="mt-0.5 text-[24px] sm:text-[28px] leading-tight font-medium tracking-[-0.03em] tabular-nums break-words">{v}</dd><dd className={clsx("text-[14px]", sub.includes("overdue") && !sub.startsWith("none") ? "text-[#a3261c]" : "text-muted")}>{sub}</dd></div>
        ))}
      </dl>

      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-4">
        {pipe && stage ? (
          <section className={box}>
            <Head title={`${pipe.name} pipeline`} href={`/s/${crm.slug}/m/${pipe.key}`} label={`Open ${pipe.name.toLowerCase()}`} />
            <table className="mt-4 w-full text-[14.5px]">
              <caption className="sr-only">How many {pipe.name.toLowerCase()} are in each stage</caption>
              <tbody>
                {stages.map(({ o, rs }) => (
                  <tr key={o}>
                    <th scope="row" className="py-1.5 pr-3 text-left font-normal w-[1%] whitespace-nowrap max-w-[150px] truncate">{o}</th>
                    <td className="py-1.5"><span className={clsx("block h-7 rounded-[9px]", rs.length ? "bg-home" : "bg-[#e4ebff]")} style={{ width: rs.length ? `${Math.max(4, (rs.length / most) * 100)}%` : 6 }} /></td>
                    <td className="py-1.5 pl-3 text-right tabular-nums w-[1%] whitespace-nowrap">{rs.length}{value && rs.length > 0 && <span className="text-muted">, {money(crm, worth(rs))}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ) : (
          <section className={box}>
            <h2 className={head}>What&rsquo;s inside</h2>
            <ul className="mt-3">{mods.map((m) => <li key={m.key} className="border-t border-line first:border-0"><Link href={`/s/${crm.slug}/m/${m.key}`} target="_blank" className="flex justify-between gap-4 py-3 text-[15px] hover:text-home-link"><span>{m.name}</span><span className="text-muted tabular-nums">{listRecords(crm.id, m.key).length.toLocaleString("en-US")}</span></Link></li>)}</ul>
          </section>
        )}

        <section className={box}>
          <h2 className={head}>Tasks to do</h2>
          {tasks.length === 0 ? <p className="mt-3 text-[15px] text-muted">No open tasks. Your team can add them to any record.</p> : (
            <ul className="mt-2">
              {tasks.slice(0, 6).map(({ t, m, r }) => {
                const over = t.due && t.due < today;
                return (
                  <li key={t.id} className="border-t border-line first:border-0">
                    <Link href={`/s/${crm.slug}/m/${m.key}/${r.id}`} target="_blank" className="flex items-start gap-4 py-3 -mx-2 px-2 rounded-2xl hover:bg-paper">
                      <span className="min-w-0 flex-1"><span className="block text-[15px] font-medium truncate">{t.body}</span><span className="block text-[13.5px] text-muted truncate">{recordTitle(crm, m, r)}{t.assignee ? `, ${who(t.assignee)}` : ""}</span></span>
                      {t.due && <span className={clsx("shrink-0 text-[14px]", over ? "text-[#a3261c] font-medium" : "text-muted")}>{t.due === today ? "Today" : `${over ? "Late, " : ""}${formatDayShort(t.due, loc.dateFormat)}`}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <Link href={`/build/${crm.id}`} className="group flex items-center gap-3.5 rounded-[24px] bg-white p-3 pl-5 text-[15.5px] text-muted hover:text-ink">
        <Sparkles className="size-5 shrink-0 text-home-link" /><span className="flex-1 min-w-0 truncate">Want to change something? Tell the AI, for example &ldquo;add a budget field&rdquo;.</span>
        <span className="h-11 px-5 rounded-full bg-ink text-white text-[15px] font-medium inline-flex items-center gap-2 group-hover:bg-[#1d2a5e]">Ask <ArrowRight className="size-4 max-sm:hidden" /></span>
      </Link>

      <div className="grid grid-cols-[minmax(0,1fr)] md:grid-cols-2 xl:grid-cols-3 gap-4">
        <section className={box}>
          <Head title="Latest activity" href={`/app/crm/${crm.id}/audit`} label="See all" same />
          <ul className="mt-3 space-y-3 text-[14.5px]">
            {events.map((a) => <li key={a.id} className="flex gap-4" title={a.action}><span className="min-w-0 flex-1"><span className="block truncate">{actionLabel(a.action)}</span><span className="block text-[13.5px] text-muted truncate">{a.actor}</span></span><span className="shrink-0 text-[13.5px] text-muted">{ago(a.at)}</span></li>)}
          </ul>
        </section>

        <section className={box}>
          <h2 className={head}>Versions</h2>
          {crm.versions.length === 0 ? <p className="mt-3 text-[15px] text-muted">Each time you publish, a version is kept. You can go back to any of them.</p> : (
            <ul className="mt-3 space-y-3 text-[14.5px]">
              {crm.versions.slice(-5).reverse().map((v, i) => (
                <li key={v.version} className="flex items-center gap-4">
                  <span className="min-w-0 flex-1"><span className="block truncate">Version {v.version}{v.restoredFrom ? `, same as ${v.restoredFrom}` : ""}</span><span className="block text-[13.5px] text-muted truncate">{formatDate(v.publishedAt, userLocale(user))}, {v.publishedBy}</span></span>
                  {i === 0 ? <span className="text-[13.5px] font-medium text-[#0a5c40]">Current</span> : <form action={rollback.bind(null, crm.id, v.version)}><button className="h-9 px-3.5 rounded-full bg-[#eaf0ff] text-[13.5px] font-medium cursor-pointer hover:bg-[#dbe4ff]">Go back to this</button></form>}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={box}>
          <Head title={`Security, ${checks.filter(([, ok]) => ok).length} of ${checks.length} on`} href={`/app/crm/${crm.id}/security`} label="Change" same />
          <ul className="mt-3 space-y-2.5 text-[14.5px]">
            {checks.map(([t, ok]) => <li key={t} className="flex justify-between gap-4"><span className={ok ? "" : "text-muted"}>{t}</span><span className={ok ? "text-[#0a5c40] font-medium" : "text-muted"}>{ok ? "On" : "Off"}</span></li>)}
          </ul>
        </section>
      </div>
    </div>
  );
}

function Head({ title, href, label, same }: { title: string; href: string; label: string; same?: boolean }) {
  return <div className="flex items-baseline justify-between gap-4"><h2 className={`${head} min-w-0 truncate`}>{title}</h2><Link href={href} target={same ? undefined : "_blank"} className="hit shrink-0 text-[14.5px] text-home-link hover:underline">{label}</Link></div>;
}
