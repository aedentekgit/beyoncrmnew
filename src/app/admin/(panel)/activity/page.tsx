import Link from "next/link";
import clsx from "clsx";
import { Fragment } from "react";
import { adminLocale, adminTime, requireAdmin } from "@/lib/admin";
import { actionLabel } from "@/lib/action-label";
import { read } from "@/lib/db";
import { formatDate, todayIn } from "@/lib/format";
import { inDateRange, NoRows, PageTitle, paginate, Pagination } from "@/components/admin-ui";
import { AdminFilters } from "@/components/admin-filters";

export const metadata = { title: "Activity" };

type SP = { q?: string; kind?: string; crm?: string; who?: string; from?: string; to?: string; sort?: string; page?: string; size?: string };

const KINDS = [
  { value: "", label: "Any" },
  { value: "admin.", label: "Admin actions" },
  { value: "login.", label: "Sign-ins" },
  { value: "failed", label: "Failed sign-ins" },
  { value: "account.", label: "Accounts" },
  { value: "password.", label: "Passwords" },
  { value: "record.", label: "Records" },
  { value: "plan.", label: "Plan changes" },
  { value: "crm.", label: "CRM changes" },
  { value: "data.", label: "Exports" },
];

export default async function Activity({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin("/admin/activity");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().toLowerCase();
  const db = read();
  const loc = adminLocale();
  const crmName = new Map(db.crms.map((c) => [c.id, c.name]));

  const byAdmin = (e: { action: string; actor: string }) => e.action.startsWith("admin.") || e.actor.endsWith("(super admin)");

  let events = db.audit.filter((e) => {
    if (sp.kind === "failed" ? !/login\.failed|login_failed/.test(e.action) : sp.kind && !e.action.startsWith(sp.kind)) return false;
    if (sp.crm === "none" ? !!e.crmId : sp.crm && e.crmId !== sp.crm) return false;
    if (sp.who === "admin" && !byAdmin(e)) return false;
    if (sp.who === "system" && !["system", "stripe", "paddle", "automation"].includes(e.actor)) return false;
    if (sp.who === "people" && (byAdmin(e) || ["system", "stripe", "paddle", "automation"].includes(e.actor))) return false;
    if (q && !`${e.actor} ${e.action} ${actionLabel(e.action)} ${e.target ?? ""} ${e.ip ?? ""}`.toLowerCase().includes(q)) return false;
    return inDateRange(e.at, sp.from, sp.to, loc.timeZone);
  });
  events = sp.sort === "oldest" ? events : [...events].reverse();
  const { rows, page, pages, size, total } = paginate(events, sp);

  const dayOf = (iso: string) => formatDate(iso, { dateFormat: "ymd", timeZone: loc.timeZone });
  const today = todayIn(loc.timeZone);

  return (
    <>
      <PageTitle title="Activity" sub="Everything that happened on the platform, newest first. What a super admin did is marked in blue, failed sign-ins in amber." />
      <AdminFilters path="/admin/activity" values={sp} search="Search email, action, target or IP"
        fields={[
          { kind: "select", name: "kind", label: "Type", options: KINDS },
          { kind: "select", name: "who", label: "Done by", options: [{ value: "", label: "Anyone" }, { value: "people", label: "Customers" }, { value: "admin", label: "Super admin" }, { value: "system", label: "System and payments" }] },
          { kind: "select", name: "crm", label: "CRM", options: [{ value: "", label: "Any" }, { value: "none", label: "Not tied to a CRM" }, ...db.crms.map((c) => ({ value: c.id, label: c.name }))] },
          { kind: "dates", from: "from", to: "to", label: "When" },
        ]}
        sort={[{ value: "newest", label: "Newest first" }, { value: "oldest", label: "Oldest first" }]} />

      <div className="@container rounded-[24px] bg-white overflow-hidden">
        {rows.length === 0 ? <NoRows>No events match. Clear the filters or try another search.</NoRows> : (
          <ol className="py-2">
            {rows.map((e, i) => {
              const failed = /login_failed|login\.failed/.test(e.action);
              const crm = e.crmId ? crmName.get(e.crmId) : undefined;
              const day = dayOf(e.at);
              const at = adminTime(e.at);
              return (
                <Fragment key={e.id}>
                  {(i === 0 || dayOf(rows[i - 1].at) !== day) && <li className="px-5 sm:px-6 pt-5 pb-2 text-[15.5px] font-medium">{day === today ? "Today" : formatDate(e.at, { ...loc, dateFormat: "long" })}</li>}
                  <li className="grid grid-cols-[14px_minmax(0,1fr)_auto] @4xl:grid-cols-[14px_minmax(0,1.2fr)_minmax(0,1.3fr)_minmax(0,1fr)_112px] items-start gap-x-4 gap-y-0.5 px-5 sm:px-6 py-3 hover:bg-[#f7f9ff] text-[14.5px]">
                    <span aria-hidden className={clsx("mt-[7px] size-2.5 rounded-full", failed ? "bg-[#f0a020]" : byAdmin(e) ? "bg-home" : "bg-[#c5cfec]")} />
                    <span className="min-w-0" title={e.action}><span className="font-medium">{actionLabel(e.action)}</span>{e.target && <span className="block text-[13.5px] text-[#55608a] truncate" title={e.target}>{e.target}</span>}</span>
                    <span className="min-w-0 @max-4xl:col-start-2 @max-4xl:row-start-2 @max-4xl:text-[13.5px] @max-4xl:text-[#55608a]"><span className="block truncate" title={e.actor}>{e.actor}</span><span className="block text-[13.5px] text-[#55608a] @max-4xl:hidden">{e.ip === "::1" || e.ip === "127.0.0.1" ? "From this server" : e.ip ? `From ${e.ip}` : ""}</span></span>
                    <span className="min-w-0 truncate @max-4xl:col-start-2 @max-4xl:text-[13.5px]">{crm ? <Link href={`/admin/crms?view=${e.crmId}`} className="text-home-link hover:underline">{crm}</Link> : e.crmId ? <span className="text-[#55608a]">Deleted CRM</span> : null}</span>
                    <time dateTime={e.at} className="text-right tabular-nums whitespace-nowrap @max-4xl:row-start-1 @max-4xl:row-span-2 @max-4xl:col-start-3"><span className="block">{at.time}</span><span className="block text-[13.5px] text-[#55608a]">{at.date}</span></time>
                  </li>
                </Fragment>
              );
            })}
          </ol>
        )}
        <Pagination path="/admin/activity" params={{ ...sp }} page={page} pages={pages} size={size} total={total} noun="events" />
      </div>
    </>
  );
}
