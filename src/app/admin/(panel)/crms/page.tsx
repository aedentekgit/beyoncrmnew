import { adminLocale, adminTime, requireAdmin } from "@/lib/admin";
import { read } from "@/lib/db";
import { allPlans } from "@/lib/plans";
import Link from "next/link";
import clsx from "clsx";
import { Chip, hrefWith, inDateRange, Letter, NoRows, PageTitle, paginate, Pagination, SplitView, StatusTabs } from "@/components/admin-ui";
import { AdminFilters } from "@/components/admin-filters";
import { AdminPlanSelect } from "@/components/admin-plan-select";
import { CRM_STATES, CrmDetail, CrmMenu, crmState } from "@/components/admin-crm-detail";
import { openCrmAsSuperAdmin, setCrmPlan } from "@/app/admin/actions";

export const metadata = { title: "CRMs" };

type SP = { q?: string; plan?: string; status?: string; domain?: string; from?: string; to?: string; sort?: string; page?: string; size?: string; view?: string };

export default async function Crms({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin("/admin/crms");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().toLowerCase();
  const db = read();
  const loc = adminLocale();
  const ownerEmail = (id: string) => db.users.find((u) => u.id === id)?.email ?? "deleted account";
  const count = new Map(db.crms.map((c) => [c.id, Object.values(db.records[c.id] ?? {}).reduce((a, r) => a + r.length, 0)]));
  const priceOf = (id: string) => allPlans().find((p) => p.id === id)?.priceUsd ?? 0;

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
  for (const c of crms) counts[crmState(c).id]++;
  const tabs = [{ value: "", label: "All", n: crms.length }, ...CRM_STATES.map((x) => ({ value: x.id, label: x.label, n: counts[x.id] }))];
  const tab = CRM_STATES.find((x) => x.id === sp.status)?.id;
  if (tab) crms = crms.filter((c) => crmState(c).id === tab);
  crms = [...crms].sort(sorters[sp.sort ?? "newest"] ?? sorters.newest);
  const { rows, page, pages, size, total } = paginate(crms, sp);
  const planList = allPlans().map((p) => ({ id: p.id, name: p.name, priceUsd: p.priceUsd }));

  const viewed = sp.view ? db.crms.find((c) => c.id === sp.view) : undefined;
  const listHref = hrefWith("/admin/crms", { ...sp }, { view: undefined });
  const split = !!viewed;

  return (
    <>
      <PageTitle title="CRMs" sub="Pick one to see its details beside the list. Opening it gives you full access, and the visit is logged." />
      <AdminFilters path="/admin/crms" values={sp} keep={["status"]} search="Search name, link, owner or domain"
        fields={[
          { kind: "select", name: "plan", label: "Plan", options: [{ value: "", label: "Any" }, ...allPlans().map((p) => ({ value: p.id, label: p.name }))] },
          { kind: "select", name: "domain", label: "Domain", options: [{ value: "", label: "Any" }, { value: "custom", label: "Custom domain live" }, { value: "pending", label: "Waiting for DNS" }, { value: "none", label: "Free link only" }] },
          { kind: "dates", from: "from", to: "to", label: "Created" },
        ]}
        sort={[{ value: "newest", label: "Newest first" }, { value: "oldest", label: "Oldest first" }, { value: "updated", label: "Recently updated" }, { value: "name", label: "Name A–Z" }, { value: "records", label: "Most records" }, { value: "team", label: "Biggest team" }, { value: "revenue", label: "Highest plan" }]} />

      <SplitView label={viewed ? `Details of ${viewed.name}` : ""} closeHref={listHref} panelKey={viewed?.id} panel={viewed && <CrmDetail crm={viewed} />}>
        <div className="@container rounded-[24px] bg-white overflow-hidden">
          <StatusTabs path="/admin/crms" params={{ ...sp }} name="status" current={tab} tabs={tabs} />
          {rows.length === 0 ? <NoRows>No CRMs match. Clear the filters or try another search.</NoRows> : (
            // A table when there's room; stacked rows when there isn't, or when details are open.
            <table className={clsx("w-full text-[14.5px] table-fixed", split ? "block" : "@max-4xl:block")}>
              {!split && (
                <>
                  <colgroup className="@max-4xl:hidden"><col /><col className="w-[23%]" /><col className="w-[138px]" /><col className="w-[118px]" /><col className="w-[122px] @max-[1080px]:hidden" /><col className="w-[124px]" /><col className="w-[158px]" /></colgroup>
                  <thead className="text-left text-[13.5px] text-[#55608a] border-b border-[#edf0fb] @max-4xl:hidden">
                    <tr><th className="pl-6 pr-3 py-2.5 font-normal">CRM</th><th className="px-3 py-2.5 font-normal">Owner</th><th className="px-3 py-2.5 font-normal">Plan</th><th className="px-3 py-2.5 font-normal">Usage</th><th className="px-3 py-2.5 font-normal @max-[1080px]:hidden">Created</th><th className="px-3 py-2.5 font-normal">Status</th><th className="py-2.5"><span className="sr-only">Actions</span></th></tr>
                  </thead>
                </>
              )}
              <tbody className={split ? "block" : "@max-4xl:block"}>
                {rows.map((c) => {
                  const n = count.get(c.id) ?? 0;
                  const team = c.members.length + 1;
                  const domain = c.domains.find((d) => d.status === "verified")?.host;
                  const owner = ownerEmail(c.ownerId);
                  const state = crmState(c);
                  const view = hrefWith("/admin/crms", { ...sp }, { view: c.id });
                  const on = viewed?.id === c.id;
                  const stack = "flex flex-wrap items-center gap-x-3 gap-y-2.5 px-4 sm:px-5 py-3.5";
                  const name = (
                    <Link href={view} scroll={false} aria-current={on ? "true" : undefined} className="flex items-center gap-3.5 after:absolute after:inset-0 after:content-['']">
                      <Letter name={c.name} color={c.color} size={42} />
                      <span className="min-w-0">
                        <span className="font-medium leading-snug line-clamp-2 break-words">{c.name}</span>
                        <span className="block text-[13.5px] text-[#55608a] truncate">{split ? owner : domain ?? c.slug}{!split && !domain && c.domains.length > 0 && ", waiting for DNS"}</span>
                      </span>
                    </Link>
                  );
                  if (split) return (
                    <tr key={c.id} className={clsx("relative border-t border-[#edf0fb] first:border-0", stack, on ? "bg-[#eef2ff]" : "hover:bg-[#f7f9ff]")}>
                      <td className="w-0 grow">{name}</td>
                      <td><span title={state.hint}><Chip tone={state.tone}>{state.label}</Chip></span></td>
                    </tr>
                  );
                  return (
                    <tr key={c.id} className="relative border-t border-[#edf0fb] first:border-0 hover:bg-[#f7f9ff] @max-4xl:flex @max-4xl:flex-wrap @max-4xl:items-center @max-4xl:gap-x-3 @max-4xl:gap-y-2.5 @max-4xl:px-4 @max-4xl:py-4">
                      <td className="@4xl:pl-6 @4xl:pr-3 @4xl:py-3.5 @max-4xl:w-0 @max-4xl:grow">{name}</td>
                      <td className="@4xl:px-3 @4xl:py-3.5 @max-4xl:order-3 @max-4xl:w-full">
                        <span className="block truncate" title={owner}>{owner}</span>
                        <span className="@4xl:hidden block text-[13.5px] text-[#55608a]">{n.toLocaleString("en-US")} record{n === 1 ? "" : "s"}, {team} {team === 1 ? "person" : "people"}</span>
                      </td>
                      <td className="@4xl:px-3 @4xl:py-3.5 @max-4xl:order-4"><span className="relative z-[1]"><AdminPlanSelect key={c.plan} crmName={c.name} plan={c.plan} plans={planList} action={setCrmPlan.bind(null, c.id)} /></span></td>
                      <td className="px-3 py-3.5 tabular-nums whitespace-nowrap @max-4xl:hidden"><span className="block">{n.toLocaleString("en-US")} record{n === 1 ? "" : "s"}</span><span className="block text-[13.5px] text-[#55608a]">{team} {team === 1 ? "person" : "people"}</span></td>
                      <td className="px-3 py-3.5 whitespace-nowrap tabular-nums @max-[1080px]:hidden"><span className="block">{adminTime(c.createdAt).date}</span><span className="block text-[13.5px] text-[#55608a]">{adminTime(c.createdAt).time}</span></td>
                      <td className="@4xl:px-3 @4xl:py-3.5 @max-4xl:order-2"><span title={state.hint}><Chip tone={state.tone}>{state.label}</Chip></span></td>
                      <td className="@4xl:pr-5 @4xl:py-3 @max-4xl:order-5 @max-4xl:ml-auto">
                        <div className="relative z-[1] flex items-center justify-end gap-1.5">
                          <form action={openCrmAsSuperAdmin.bind(null, c.id, "crm")}><button aria-label={`Open ${c.name} with full access`} className="h-9 px-4 rounded-full bg-home text-white text-[13.5px] font-medium hover:bg-home-hover cursor-pointer">Open</button></form>
                          <CrmMenu crm={c} records={n} viewHref={view} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          <Pagination path="/admin/crms" params={{ ...sp }} page={page} pages={pages} size={size} total={total} noun="CRMs" />
        </div>
      </SplitView>
    </>
  );
}
