import type { CSSProperties } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ChevronRight, FileSpreadsheet, UserPlus } from "lucide-react";
import { canSee, crmLocale, liveSchema, listRecords, money, recordTitle } from "@/lib/crm";
import { formatDayShort, todayIn } from "@/lib/format";
import { read } from "@/lib/db";
import { canEdit, runtimeAccess } from "@/lib/runtime";
import { ago } from "@/components/crm-card";
import { Blocked, RuntimeShell } from "@/components/runtime-shell";
import { Icon } from "@/components/icon";

const box = "rounded-[24px] bg-white p-5 sm:p-6";
const head = "text-[18px] tracking-[-0.02em]";

export default async function RuntimeHome({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const a = await runtimeAccess(slug, "/");
  if (!a.ok) return <Blocked reason={a.reason} name={a.crm?.name} />;
  const { crm, base, user, role } = a;
  const mods = liveSchema(crm).modules;
  // The pipeline chart only uses a stage (and value) field this person is allowed to see.
  const pipe = mods.find((m) => m.fields.some((f) => f.key === m.pipelineField && canSee(f, role)));
  const pipeField = pipe?.fields.find((f) => f.key === pipe.pipelineField);
  const valueKey = pipe?.fields.find((f) => f.key === pipe.valueField && canSee(f, role))?.key;
  const pipeRecs = pipe ? listRecords(crm.id, pipe.key) : [];
  const stages = (pipeField?.options ?? []).map((o) => { const rs = pipeRecs.filter((r) => r.data[pipeField!.key] === o); return { o, n: rs.length, sum: valueKey ? rs.reduce((s, r) => s + (Number(r.data[valueKey]) || 0), 0) : null }; });
  const most = Math.max(1, ...stages.map((s) => s.n));
  const recent = mods.flatMap((m) => listRecords(crm.id, m.key).map((r) => ({ m, r }))).sort((x, y) => y.r.updatedAt.localeCompare(x.r.updatedAt)).slice(0, 8);
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();

  // Open tasks assigned to me, soonest first.
  const me = user.email.toLowerCase();
  const loc = crmLocale(crm);
  const today = todayIn(loc.timeZone);
  const tasks = (read().activities[crm.id] ?? [])
    .filter((t) => t.kind === "task" && !t.done && t.assignee === me)
    .sort((x, y) => (x.due ?? "9999").localeCompare(y.due ?? "9999"))
    .flatMap((t) => {
      const m = mods.find((x) => x.key === t.module);
      const r = m && listRecords(crm.id, m.key).find((x) => x.id === t.recordId);
      return m && r ? [{ t, m, r }] : [];
    });
  const due = tasks.filter(({ t }) => t.due && t.due <= today).length;
  const add = canEdit(role) ? pipe ?? mods[0] : undefined;
  // A brand new CRM: what to do first, instead of zeros and empty charts.
  const empty = recent.length === 0, first = canEdit(role) ? mods[0] : undefined;
  // On the customer's own domain the dashboard lives elsewhere, so the link needs the full address.
  const app = base ? "" : process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  const starts = first ? [
    { href: `${base}/m/${first.key}?new=1`, icon: <Icon name={first.icon} className="size-6" />, title: `Add your first ${first.singular.toLowerCase()}`, text: "Fill in a short form. You can change it any time." },
    { href: `${base}/m/${first.key}?import=1`, icon: <FileSpreadsheet className="size-6" />, title: "Import a spreadsheet", text: `Already have a list of ${first.name.toLowerCase()}? Bring it in from a CSV file.` },
    ...((role === "owner" || role === "admin") && app !== undefined ? [{ href: `${app}/app/crm/${crm.id}/team`, icon: <UserPlus className="size-6" />, title: "Invite your team", text: "Choose who can view, edit or manage records." }] : []),
  ] : [];

  return (
    <RuntimeShell a={a}>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
        <div>
          <h1 className="text-[30px] sm:text-[34px] leading-tight tracking-[-0.035em]">Hello, {user.name.split(" ")[0]}</h1>
          <p className="mt-1 text-[15.5px] text-muted">{empty ? (first ? "Your CRM is ready. Here's how to start." : "Your CRM is ready. Records will show here once they're added.") : due ? `${due} task${due === 1 ? " needs" : "s need"} you today.` : "Nothing is due today."}</p>
        </div>
        {add && !empty && <Link href={`${base}/m/${add.key}?new=1`} className="h-11 px-5 rounded-full bg-[var(--crm)] text-[var(--crm-ink)] text-[15px] font-medium inline-flex items-center hover:brightness-95">New {add.singular.toLowerCase()}</Link>}
      </div>

      {empty && starts.length > 0 && (
        <ul className={clsx("mb-4 grid gap-4", starts.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-2")}>
          {starts.map((s, i) => (
            <li key={s.title}>
              <Link href={s.href} className={clsx("group h-full flex lg:flex-col items-center lg:items-start gap-4 lg:gap-0 rounded-[24px] p-5 sm:p-6", i ? "bg-white hover:bg-paper" : "bg-[var(--crm)] text-[var(--crm-ink)] hover:brightness-95")}>
                <span className={clsx("size-12 shrink-0 rounded-[16px] grid place-items-center", i ? "bg-brand-soft text-[var(--crm-text)]" : "bg-white text-[var(--crm-text)]")}>{s.icon}</span>
                <span className="min-w-0 flex-1 lg:mt-5 lg:w-full"><span className="flex items-center justify-between gap-3 text-[18px] font-medium tracking-[-0.02em]">{s.title}<ChevronRight aria-hidden className="size-5 shrink-0" /></span><span className={clsx("mt-1 block text-[15px]", i && "text-muted")}>{s.text}</span></span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className={clsx("rounded-[24px] bg-white p-2 grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] sm:grid-cols-[repeat(auto-fit,minmax(190px,1fr))] max-sm:grid-cols-2 tab:!grid-cols-[repeat(var(--tiles),minmax(0,1fr))]", mods.length % 2 && "max-sm:!grid-cols-1 max-sm:divide-y max-sm:divide-line max-sm:!px-4 max-sm:!py-1")} style={{ "--tiles": mods.length <= 5 ? mods.length : Math.ceil(mods.length / 2) } as CSSProperties}>
        {mods.map((m) => {
          const rs = listRecords(crm.id, m.key), fresh = rs.filter((r) => r.createdAt > weekAgo).length;
          return (
            <Link key={m.key} href={`${base}/m/${m.key}`} className={clsx("rounded-[18px] p-3.5 sm:p-4 hover:bg-paper min-w-0", mods.length > 4 && "tab:!px-2.5 tab:[&_svg]:hidden tab:[&>span:last-child]:text-[13px]", mods.length % 2 && "max-sm:rounded-none max-sm:px-0 max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:items-center max-sm:gap-x-4")}>
              <span className={clsx("flex items-center gap-2 text-[14.5px] text-muted", mods.length % 2 && "max-sm:text-[16.5px] max-sm:font-medium max-sm:text-ink")}><Icon name={m.icon} className="size-[17px] shrink-0 text-[var(--crm-text)]" /> <span className="truncate">{m.name}</span></span>
              <span className={clsx("mt-1 block text-[30px] leading-tight font-medium tracking-[-0.035em] tabular-nums", mods.length % 2 && "max-sm:mt-0 max-sm:col-start-2 max-sm:row-start-1 max-sm:row-span-2")}>{rs.length.toLocaleString("en-US")}</span>
              <span className={clsx("block text-[14px] text-muted", mods.length % 2 && "max-sm:pl-[25px]")}>{fresh ? `${fresh} new this week` : rs.length ? "none new this week" : "none yet"}</span>
            </Link>
          );
        })}
      </div>

      {!empty && <div className="mt-4 grid grid-cols-[minmax(0,1fr)] xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-4">
        <section className={box}>
          <h2 className={head}>My tasks</h2>
          {tasks.length === 0 ? <p className="mt-3 text-[15px] text-muted">No tasks for you. You can add one on any record.</p> : (
            <ul className="mt-2">
              {tasks.slice(0, 8).map(({ t, m, r }) => {
                const overdue = t.due && t.due < today;
                return (
                  <li key={t.id} className="border-t border-line first:border-0">
                    <Link href={`${base}/m/${m.key}/${r.id}`} className="flex items-start gap-4 -mx-2 px-2 py-3 rounded-2xl hover:bg-paper">
                      <span className="min-w-0 flex-1"><span className="block text-[15.5px] font-medium truncate">{t.body}</span><span className="block text-[14px] text-muted truncate">{recordTitle(crm, m, r)}</span></span>
                      {t.due && <span className={clsx("shrink-0 text-[14.5px]", overdue ? "text-[#a3261c] font-medium" : "text-muted")}>{t.due === today ? "Today" : `${overdue ? "Late, " : ""}${formatDayShort(t.due, loc.dateFormat)}`}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className={clsx(box, pipe && "xl:row-span-2")}>
          <h2 className={head}>Latest changes</h2>
          {recent.length === 0 ? <p className="mt-3 text-[15px] text-muted">Nothing yet. Add your first record from the menu.</p> : (
            <ul className="mt-2">
              {recent.map(({ m, r }) => (
                <li key={r.id} className="border-t border-line first:border-0">
                  <Link href={`${base}/m/${m.key}/${r.id}`} className="flex items-center gap-3.5 -mx-2 px-2 py-2.5 rounded-2xl hover:bg-paper">
                    <span className="size-10 shrink-0 rounded-[13px] bg-brand-soft text-[var(--crm-text)] grid place-items-center"><Icon name={m.icon} className="size-[18px]" /></span>
                    <span className="min-w-0 flex-1"><span className="block text-[15px] font-medium truncate">{recordTitle(crm, m, r)}</span><span className="block text-[13.5px] text-muted">{m.singular}</span></span>
                    <span className="shrink-0 text-[14px] text-muted">{ago(r.updatedAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {pipe && pipeField && pipeRecs.length === 0 && (
          <section className={box}>
            <h2 className={head}>{pipe.name} by stage</h2>
            <p className="mt-3 text-[15px] text-muted">No {pipe.name.toLowerCase()} yet. Add one to see where each stands.</p>
          </section>
        )}
        {pipe && pipeField && pipeRecs.length > 0 && (
          <section className={box}>
            <div className="flex items-baseline justify-between gap-4"><h2 className={head}>{pipe.name} by stage</h2><Link href={`${base}/m/${pipe.key}`} className="hit text-[14.5px] text-[var(--crm-text)] hover:underline">Open board</Link></div>
            <table className="mt-4 w-full text-[15px]">
              <caption className="sr-only">{pipe.name} in each stage</caption>
              <tbody>
                {stages.map((s) => (
                  <tr key={s.o}>
                    <th scope="row" className="py-1.5 pr-3 text-left font-normal w-[1%] whitespace-nowrap">{s.o}</th>
                    <td className="py-1.5"><span className={clsx("block h-7 rounded-[9px]", s.n ? "bg-[var(--crm)]" : "bg-brand-soft")} style={{ width: s.n ? `${Math.max(4, (s.n / most) * 100)}%` : 6 }} /></td>
                    <td className="py-1.5 pl-3 text-right tabular-nums w-[1%] whitespace-nowrap">{s.n}{s.sum != null && s.n > 0 && <span className="text-muted">, {money(crm, s.sum)}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </div>}
    </RuntimeShell>
  );
}
