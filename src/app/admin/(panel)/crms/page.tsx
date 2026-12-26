import Link from "next/link";
import { Ban, RotateCcw, Settings2, Trash2 } from "lucide-react";
import { adminLocale, requireAdmin } from "@/lib/admin";
import { read } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { isOnline, PLANS } from "@/lib/plans";
import type { Crm } from "@/lib/types";
import { hasSubscription } from "@/lib/saas-core";
import { IconSubmit } from "@/components/form";
import { AdminHeader, Chip, iconBtn, inDateRange, paginate, Pagination, StatusTabs } from "@/components/admin-ui";
import { AdminFilters } from "@/components/admin-filters";
import { AdminPlanSelect } from "@/components/admin-plan-select";
import { deleteCrmNow, openCrmAsSuperAdmin, setCrmPlan, suspendCrmNow, unsuspendCrm } from "@/app/admin/actions";

export const metadata = { title: "CRMs" };

type SP = { q?: string; plan?: string; status?: string; domain?: string; from?: string; to?: string; sort?: string; page?: string; size?: string };

const STATES = [
  { id: "live", label: "Live", tone: "green", hint: "Its team can use it" },
  { id: "draft", label: "Draft", tone: "grey", hint: "Not published yet" },
  { id: "offline", label: "Offline", tone: "amber", hint: "Published, but it has no paid plan. Set one to bring it back." },
  { id: "suspended", label: "Suspended", tone: "red", hint: "Closed by an admin" },
] as const;
const stateOf = (c: Crm): (typeof STATES)[number]["id"] => (c.suspended ? "suspended" : isOnline(c) ? "live" : c.status === "live" ? "offline" : "draft");

export default async function Crms({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin("/admin/crms");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().toLowerCase();
  const db = read();
  const loc = adminLocale();
  const ownerEmail = (id: string) => db.users.find((u) => u.id === id)?.email ?? "deleted account";
  const count = new Map(db.crms.map((c) => [c.id, Object.values(db.records[c.id] ?? {}).reduce((a, r) => a + r.length, 0)]));
  const priceOf = (id: string) => PLANS.find((p) => p.id === id)?.priceUsd ?? 0;

  let crms = db.crms.filter((c) => {
    if (q && !`${c.name} ${c.slug} ${ownerEmail(c.ownerId)} ${c.domains.map((d) => d.host).join(" ")}`.toLowerCase().includes(q)) return false;
    if (sp.plan && c.plan !== sp.plan) return false;
    if (sp.domain === "custom" && !c.domains.some((d) => d.status === "verified")) return false;
    if (sp.domain === "pending" && !c.domains.some((d) => d.status !== "verified")) return false;
    if (sp.domain === "none" && c.domains.length) return false;
    return inDateRange(c.createdAt, sp.from, sp.to, loc.timeZone);
  });
  const sorters: Record<string, (a: (typeof crms)[number], b: (typeof crms)[number]) => number> = {
    newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
    oldest: (a, b) => a.createdAt.localeCompare(b.createdAt),
    name: (a, b) => a.name.localeCompare(b.name),
    records: (a, b) => (count.get(b.id) ?? 0) - (count.get(a.id) ?? 0),
    team: (a, b) => b.members.length - a.members.length,
    revenue: (a, b) => priceOf(b.plan) - priceOf(a.plan),
    updated: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
  };
  // The tabs count what the other filters leave, then the open tab narrows it down.
  const counts = { live: 0, draft: 0, offline: 0, suspended: 0 };
  for (const c of crms) counts[stateOf(c)]++;
  const tabs = [{ value: "", label: "All", n: crms.length }, ...STATES.map((x) => ({ value: x.id, label: x.label, n: counts[x.id] }))];
  const tab = STATES.find((x) => x.id === sp.status)?.id;
  if (tab) crms = crms.filter((c) => stateOf(c) === tab);
  crms = [...crms].sort(sorters[sp.sort ?? "newest"] ?? sorters.newest);
  const { rows, page, pages, size, total } = paginate(crms, sp);
  const planList = PLANS.map((p) => ({ id: p.id, name: p.name, priceUsd: p.priceUsd }));

  return (
    <>
      <AdminHeader eyebrow="People" title="CRMs" description={`Every CRM built on BeyonCRM. ${db.crms.length.toLocaleString()} in total. Opening one gives you full access, and your visit is logged.`} />
      <AdminFilters path="/admin/crms" values={sp} keep={["status"]} search="Search name, link, owner or domain"
        fields={[
          { kind: "select", name: "plan", label: "Plan", options: [{ value: "", label: "Any" }, ...PLANS.map((p) => ({ value: p.id, label: p.name }))] },
          { kind: "select", name: "domain", label: "Domain", options: [{ value: "", label: "Any" }, { value: "custom", label: "Custom domain live" }, { value: "pending", label: "Waiting for DNS" }, { value: "none", label: "Free link only" }] },
          { kind: "dates", from: "from", to: "to", label: "Created" },
        ]}
        sort={[{ value: "newest", label: "Newest first" }, { value: "oldest", label: "Oldest first" }, { value: "updated", label: "Recently updated" }, { value: "name", label: "Name A–Z" }, { value: "records", label: "Most records" }, { value: "team", label: "Biggest team" }, { value: "revenue", label: "Highest plan" }]} />

      <div className="@container rounded-2xl bg-white border border-[#e3e7ef] shadow-[0_1px_2px_rgba(15,23,48,.04)] overflow-hidden">
        <StatusTabs path="/admin/crms" params={{ ...sp }} name="status" current={tab} tabs={tabs} />
        {rows.length === 0 ? <p className="px-5 py-16 text-center text-[14px] text-[#5b647a]">No CRMs match. Clear the filters or try another search.</p> : (
          // A table when there's room, stacked cards when there isn't: nothing scrolls sideways.
          <table className="w-full text-[14px] table-fixed @max-4xl:block">
            <colgroup className="@max-4xl:hidden">
              <col /><col className="w-[22%]" /><col className="w-[126px]" /><col className="w-[108px]" /><col className="w-[112px] @max-[1080px]:hidden" /><col className="w-[108px]" /><col className="w-[198px]" />
            </colgroup>
            <thead className="text-left text-[12.5px] text-[#5b647a] bg-[#f7f8fb] border-b border-[#eef1f6] @max-4xl:hidden">
              <tr>
                <th className="pl-5 pr-3 py-3 font-medium">CRM</th>
                <th className="px-3 py-3 font-medium">Owner</th>
                <th className="px-3 py-3 font-medium">Plan</th>
                <th className="px-3 py-3 font-medium">Usage</th>
                <th className="px-3 py-3 font-medium @max-[1080px]:hidden">Created</th>
                <th className="px-3 py-3 font-medium">Status</th>
                <th className="pl-3 pr-5 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef1f6] @max-4xl:block">
              {rows.map((c) => {
                const n = count.get(c.id) ?? 0;
                const team = c.members.length + 1;
                const domain = c.domains.find((d) => d.status === "verified")?.host;
                const owner = db.users.find((u) => u.id === c.ownerId);
                const state = STATES.find((x) => x.id === stateOf(c))!;
                return (
                  <tr key={c.id} className="hover:bg-[#fafbfd] @max-4xl:flex @max-4xl:flex-wrap @max-4xl:items-center @max-4xl:gap-3 @max-4xl:p-4">
                    <td className="@4xl:pl-5 @4xl:pr-3 @4xl:py-3.5 @max-4xl:w-0 @max-4xl:grow">
                      <Link href={`/admin/crms/${c.id}`} title={`Details of ${c.name}`} className="flex items-center gap-3 group">
                        <span className="size-10 rounded-[10px] grid place-items-center text-white text-[15px] font-semibold shrink-0" style={{ background: c.color }}>{c.name.slice(0, 1).toUpperCase()}</span>
                        <span className="min-w-0">
                          <span className="font-medium text-[#0f1730] group-hover:underline line-clamp-2 leading-snug break-words">{c.name}</span>
                          <span className="block text-[12.5px] text-[#667085] truncate">{domain ?? c.slug}{!domain && c.domains.length > 0 && <span className="text-[#8a5a00]"> · waiting for DNS</span>}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="@4xl:px-3 @4xl:py-3.5 @max-4xl:order-3 @max-4xl:w-full">
                      {owner ? <Link href={`/admin/users/${owner.id}`} title={owner.email} className="text-[#3b455e] hover:underline truncate block">{owner.email}</Link> : <span className="text-[#687085]">Deleted account</span>}
                      <span className="@4xl:hidden block mt-0.5 text-[12.5px] text-[#667085]">{n.toLocaleString()} record{n === 1 ? "" : "s"} · {team} {team === 1 ? "person" : "people"} · created {formatDate(c.createdAt, loc)}</span>
                    </td>
                    <td className="@4xl:px-3 @4xl:py-3.5 @max-4xl:order-4"><AdminPlanSelect crmName={c.name} plan={c.plan} plans={planList} action={setCrmPlan.bind(null, c.id)} /></td>
                    <td className="px-3 py-3.5 tabular-nums whitespace-nowrap @max-4xl:hidden">
                      <span className="block text-[#1f2a44]">{n.toLocaleString()} record{n === 1 ? "" : "s"}</span>
                      <span className="block text-[12.5px] text-[#667085]">{team.toLocaleString()} {team === 1 ? "person" : "people"}</span>
                    </td>
                    <td className="px-3 py-3.5 text-[#3b455e] whitespace-nowrap tabular-nums @max-[1080px]:hidden">{formatDate(c.createdAt, loc)}</td>
                    <td className="@4xl:px-3 @4xl:py-3.5 @max-4xl:order-2"><span title={state.hint}><Chip tone={state.tone}>{state.label}</Chip></span></td>
                    <td className="@4xl:pl-3 @4xl:pr-5 @4xl:py-3 @max-4xl:order-5 @max-4xl:ml-auto">
                      <div className="flex items-center justify-end gap-1">
                        <form action={openCrmAsSuperAdmin.bind(null, c.id, "crm")}>
                          <button aria-label={`Open ${c.name} as super admin`} title="Open the CRM with full access" className="h-8 px-3 rounded-lg border border-[#d6dbe6] bg-white text-[13px] font-medium text-[#0f1730] hover:border-[#3355ff] hover:text-[#2a3fb8] cursor-pointer inline-flex items-center focus-visible:outline-2 focus-visible:outline-[#3355ff]">Open</button>
                        </form>
                        <form action={openCrmAsSuperAdmin.bind(null, c.id, "manage")}><button className={iconBtn} aria-label={`Manage ${c.name}'s settings`} title="Settings, team and billing"><Settings2 className="size-4" /></button></form>
                        {c.suspended ? (
                          <form action={unsuspendCrm.bind(null, c.id)}>
                            <IconSubmit label="Restore access" className={iconBtn}
                              confirm={{ title: `Restore ${c.name}?`, body: "Its team can open it again straight away.", confirmLabel: "Restore", tone: "default" }}>
                              <RotateCcw className="size-4" />
                            </IconSubmit>
                          </form>
                        ) : (
                          <form action={suspendCrmNow.bind(null, c.id)}>
                            <IconSubmit label="Suspend (revoke access)" className={iconBtn}
                              confirm={{ title: `Suspend ${c.name}?`, body: "Nobody on its team can open it until you restore it. Its data is kept.", confirmLabel: "Suspend" }}>
                              <Ban className="size-4" />
                            </IconSubmit>
                          </form>
                        )}
                        <form action={deleteCrmNow.bind(null, c.id)}>
                          <IconSubmit label="Delete CRM" className={`${iconBtn} hover:!bg-[#fdecea] hover:!text-[#c2362b]`}
                            confirm={{ title: `Delete ${c.name}?`, body: `This deletes the CRM, its ${n.toLocaleString()} record${n === 1 ? "" : "s"}, notes, files and audit log, and its link stops working for the whole team.${hasSubscription(c) ? " Its paid subscription is cancelled now." : ""} It can't be undone.`, confirmLabel: "Delete CRM" }}>
                            <Trash2 className="size-4" />
                          </IconSubmit>
                        </form>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        <Pagination path="/admin/crms" params={{ ...sp, page: undefined }} page={page} pages={pages} size={size} total={total} noun="CRMs" />
      </div>
    </>
  );
}
