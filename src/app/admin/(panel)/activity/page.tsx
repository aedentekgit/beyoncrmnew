import { adminLocale, requireAdmin } from "@/lib/admin";
import { read } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { AdminHeader, inDateRange, paginate, Pagination } from "@/components/admin-ui";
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

const LABELS: Record<string, string> = {
  "admin.login": "Admin signed in", "admin.login_failed": "Admin sign-in failed", "admin.crm.opened": "Admin opened a CRM", "admin.crm.plan_set": "Admin set a plan",
  "login.success": "Signed in", "login.failed": "Sign-in failed", "login.suspended": "Sign-in blocked: suspended",
  "support.opened": "Opened by super admin", "schema.ai_edited": "AI changed the draft", "schema.saved": "Draft saved",
  "crm.published": "CRM published", "crm.created": "CRM created", "crm.deleted": "CRM deleted", "data.exported": "Data exported",
};
/** "record.stage_changed" → "Record: stage changed". The exact code stays in the tooltip. */
function actionLabel(a: string) {
  if (LABELS[a]) return LABELS[a];
  const [head, ...rest] = a.replace(/_/g, " ").split(".");
  const h = head[0].toUpperCase() + head.slice(1);
  return rest.length ? `${h}: ${rest.join(" ")}` : h;
}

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

  return (
    <>
      <AdminHeader eyebrow="Platform" title="Activity" description="Everything that happened on the platform. Admin actions are in red, failed sign-ins in amber." />
      <AdminFilters path="/admin/activity" values={sp} search="Search email, action, target or IP"
        fields={[
          { kind: "select", name: "kind", label: "Type", options: KINDS },
          { kind: "select", name: "who", label: "Done by", options: [{ value: "", label: "Anyone" }, { value: "people", label: "Customers" }, { value: "admin", label: "Super admin" }, { value: "system", label: "System and payments" }] },
          { kind: "select", name: "crm", label: "CRM", options: [{ value: "", label: "Any" }, { value: "none", label: "Not tied to a CRM" }, ...db.crms.map((c) => ({ value: c.id, label: c.name }))] },
          { kind: "dates", from: "from", to: "to", label: "When" },
        ]}
        sort={[{ value: "newest", label: "Newest first" }, { value: "oldest", label: "Oldest first" }]} />

      <div className="@container rounded-2xl bg-white border border-[#e3e7ef] shadow-[0_1px_2px_rgba(15,23,48,.04)] overflow-hidden">
        {rows.length === 0 ? <p className="px-5 py-16 text-center text-[14px] text-[#5b647a]">No events match. Clear the filters or try another search.</p> : (
          <table className="w-full text-[14px] table-fixed @max-4xl:block">
            <colgroup className="@max-4xl:hidden">
              <col className="w-[166px]" /><col className="w-[24%]" /><col className="w-[200px]" /><col /><col className="w-[15%]" /><col className="w-[132px] @max-5xl:hidden" />
            </colgroup>
            <thead className="text-left text-[12.5px] text-[#5b647a] bg-[#f7f8fb] border-b border-[#eef1f6] @max-4xl:hidden">
              <tr>{["When", "Who", "Action", "Target", "CRM", "IP address"].map((h, i) => <th key={h} className={`py-3 font-medium ${i ? "px-3" : "pl-5 pr-3"} ${i === 5 ? "@max-5xl:hidden" : ""}`}>{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-[#eef1f6] @max-4xl:block">
              {rows.map((e) => {
                const failed = /login_failed|login\.failed/.test(e.action);
                const tone = failed ? "text-[#8a5a00]" : byAdmin(e) ? "text-[#b3261e]" : "text-[#1f2a44]";
                const crm = e.crmId ? crmName.get(e.crmId) ?? "Deleted CRM" : "";
                return (
                  <tr key={e.id} className="hover:bg-[#fafbfd] @max-4xl:block @max-4xl:px-4 @max-4xl:py-3 [&>td]:@max-4xl:block">
                    <td className="@4xl:pl-5 @4xl:pr-3 @4xl:py-3 whitespace-nowrap text-[#5b647a] tabular-nums @max-4xl:text-[12.5px]">{formatDateTime(e.at, loc)}</td>
                    <td className="@4xl:px-3 @4xl:py-3 truncate text-[#1f2a44]" title={e.actor}>{e.actor}</td>
                    <td className={`@4xl:px-3 @4xl:py-3 truncate font-medium ${tone}`} title={e.action}>{actionLabel(e.action)}</td>
                    <td className="@4xl:px-3 @4xl:py-3 truncate text-[#3b455e]" title={e.target}>{e.target}</td>
                    <td className="@4xl:px-3 @4xl:py-3 truncate text-[#3b455e]" title={crm}>{crm}</td>
                    <td className="@4xl:px-3 @4xl:py-3 truncate text-[#667085] tabular-nums @max-5xl:hidden" title={e.ip}>{e.ip === "::1" || e.ip === "127.0.0.1" ? "This server" : e.ip}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        <Pagination path="/admin/activity" params={{ ...sp, page: undefined }} page={page} pages={pages} size={size} total={total} noun="events" />
      </div>
    </>
  );
}
