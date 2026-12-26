import Link from "next/link";
import clsx from "clsx";
import { Plus } from "lucide-react";
import { adminLocale, adminTime, requireAdmin } from "@/lib/admin";
import { read } from "@/lib/db";
import { ActionForm } from "@/components/form";
import { hrefWith, inDateRange, Letter, NoRows, PageTitle, paginate, Pagination, SplitView, StatusTabs } from "@/components/admin-ui";
import { AdminFilters } from "@/components/admin-filters";
import { UserChips, UserDetail, UserMenu } from "@/components/admin-user-detail";
import { ago } from "@/components/crm-card";
import { createUserAccount } from "@/app/admin/actions";

export const metadata = { title: "Users" };

type SP = { q?: string; status?: string; security?: string; email?: string; crms?: string; from?: string; to?: string; sort?: string; page?: string; size?: string; view?: string };

export default async function Users({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin("/admin/users");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().toLowerCase();
  const db = read();
  const loc = adminLocale();
  const lastSeen = new Map<string, string>();
  const sessionCount = new Map<string, number>();
  for (const s of db.sessions) {
    if ((lastSeen.get(s.userId) ?? "") < s.lastSeenAt) lastSeen.set(s.userId, s.lastSeenAt);
    if (new Date(s.expiresAt) > new Date()) sessionCount.set(s.userId, (sessionCount.get(s.userId) ?? 0) + 1);
  }
  const ownedCount = new Map<string, number>();
  for (const c of db.crms) ownedCount.set(c.ownerId, (ownedCount.get(c.ownerId) ?? 0) + 1);

  let users = db.users.filter((u) => {
    if (q && !`${u.name} ${u.email}`.toLowerCase().includes(q)) return false;
    if (sp.security === "on" && !u.mfaEnabled) return false;
    if (sp.security === "off" && u.mfaEnabled) return false;
    if (sp.email === "confirmed" && u.emailVerified === false) return false;
    if (sp.email === "unconfirmed" && u.emailVerified !== false) return false;
    if (sp.crms === "owner" && !ownedCount.get(u.id)) return false;
    if (sp.crms === "none" && ownedCount.get(u.id)) return false;
    return inDateRange(u.createdAt, sp.from, sp.to, loc.timeZone);
  });
  const nSuspended = users.filter((u) => u.suspended).length;
  const tabs = [{ value: "", label: "All", n: users.length }, { value: "active", label: "Active", n: users.length - nSuspended }, { value: "suspended", label: "Suspended", n: nSuspended }];
  const tab = sp.status === "active" || sp.status === "suspended" ? sp.status : undefined;
  if (tab) users = users.filter((u) => !!u.suspended === (tab === "suspended"));
  const sorters: Record<string, (a: (typeof users)[number], b: (typeof users)[number]) => number> = {
    newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
    oldest: (a, b) => a.createdAt.localeCompare(b.createdAt),
    name: (a, b) => a.name.localeCompare(b.name),
    active: (a, b) => (lastSeen.get(b.id) ?? "").localeCompare(lastSeen.get(a.id) ?? ""),
    crms: (a, b) => (ownedCount.get(b.id) ?? 0) - (ownedCount.get(a.id) ?? 0),
  };
  users = [...users].sort(sorters[sp.sort ?? "newest"] ?? sorters.newest);
  const { rows, page, pages, size, total } = paginate(users, sp);

  const viewed = sp.view ? db.users.find((u) => u.id === sp.view) : undefined;
  const listHref = hrefWith("/admin/users", { ...sp }, { view: undefined });
  const split = !!viewed;

  return (
    <>
      <PageTitle title="Users" sub="Everyone with a BeyonCRM account. Pick one to see their CRMs and settings beside the list."
        action={
          <details className="relative max-sm:w-full">
            <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer w-fit h-11 px-5 rounded-full bg-home text-white text-[14.5px] font-medium inline-flex items-center gap-2 hover:bg-home-hover"><Plus className="size-[18px]" /> New account</summary>
            <div className="sm:absolute z-30 right-0 max-sm:mt-3 sm:top-[52px] w-full sm:w-[380px] rounded-[24px] bg-white border border-[#dbe4ff] p-5 shadow-[0_24px_48px_-20px_rgba(16,25,63,.35)]">
              <ActionForm action={createUserAccount} submit="Create account">
                <div><label className="label" htmlFor="new-name">Customer&rsquo;s name</label><input id="new-name" name="name" required minLength={2} maxLength={80} autoComplete="off" className="field" /></div>
                <div><label className="label" htmlFor="new-email">Email</label><input id="new-email" name="email" type="email" required autoComplete="off" className="field" /></div>
              </ActionForm>
              <p className="mt-3 text-[13.5px] text-[#55608a]">They get a link to choose their own password.</p>
            </div>
          </details>
        } />
      <AdminFilters path="/admin/users" values={sp} keep={["status"]} search="Search name or email"
        fields={[
          { kind: "select", name: "security", label: "Two-factor", options: [{ value: "", label: "Any" }, { value: "on", label: "On" }, { value: "off", label: "Off" }] },
          { kind: "select", name: "email", label: "Email", options: [{ value: "", label: "Any" }, { value: "confirmed", label: "Confirmed" }, { value: "unconfirmed", label: "Not confirmed" }] },
          { kind: "select", name: "crms", label: "CRMs", options: [{ value: "", label: "Any" }, { value: "owner", label: "Owns a CRM" }, { value: "none", label: "Owns none" }] },
          { kind: "dates", from: "from", to: "to", label: "Signed up" },
        ]}
        sort={[{ value: "newest", label: "Newest first" }, { value: "oldest", label: "Oldest first" }, { value: "name", label: "Name A–Z" }, { value: "active", label: "Recently active" }, { value: "crms", label: "Most CRMs" }]} />

      <SplitView label={viewed ? `Details of ${viewed.name}` : ""} closeHref={listHref} panelKey={viewed?.id} panel={viewed && <UserDetail user={viewed} />}>
        <div className="@container rounded-[24px] bg-white overflow-hidden">
          <StatusTabs path="/admin/users" params={{ ...sp }} name="status" current={tab} tabs={tabs} />
          {rows.length === 0 ? <NoRows>No accounts match. Clear the filters or try another search.</NoRows> : (
            <table className={clsx("w-full text-[14.5px] table-fixed", split ? "block" : "@max-4xl:block")}>
              {!split && (
                <>
                  <colgroup className="@max-4xl:hidden"><col /><col className="w-[330px]" /><col className="w-[86px]" /><col className="w-[150px]" /><col className="w-[126px] @max-[1080px]:hidden" /><col className="w-[72px]" /></colgroup>
                  <thead className="text-left text-[13.5px] text-[#55608a] border-b border-[#edf0fb] @max-4xl:hidden">
                    <tr><th className="pl-6 pr-3 py-2.5 font-normal">Person</th><th className="px-3 py-2.5 font-normal">Status</th><th className="px-3 py-2.5 font-normal">CRMs</th><th className="px-3 py-2.5 font-normal">Last active</th><th className="px-3 py-2.5 font-normal @max-[1080px]:hidden">Signed up</th><th className="py-2.5"><span className="sr-only">Actions</span></th></tr>
                  </thead>
                </>
              )}
              <tbody className={split ? "block" : "@max-4xl:block"}>
                {rows.map((u) => {
                  const owned = ownedCount.get(u.id) ?? 0;
                  const seen = lastSeen.get(u.id);
                  const view = hrefWith("/admin/users", { ...sp }, { view: u.id });
                  const on = viewed?.id === u.id;
                  const name = (
                    <Link href={view} scroll={false} aria-current={on ? "true" : undefined} className="flex items-center gap-3.5 after:absolute after:inset-0 after:content-['']">
                      <Letter name={u.name} size={42} />
                      <span className="min-w-0"><span className="block font-medium truncate">{u.name}</span><span className="block text-[13.5px] text-[#55608a] truncate" title={u.email}>{u.email}</span></span>
                    </Link>
                  );
                  return (
                    <tr key={u.id} className={clsx("relative border-t border-[#edf0fb] first:border-0", on ? "bg-[#eef2ff]" : "hover:bg-[#f7f9ff]", split ? "flex items-center gap-3 px-4 sm:px-5 py-3.5" : "@max-4xl:flex @max-4xl:flex-wrap @max-4xl:items-center @max-4xl:gap-3 @max-4xl:px-4 @max-4xl:py-4")}>
                      <td className={split ? "w-0 grow" : "@4xl:pl-6 @4xl:pr-3 @4xl:py-3.5 @max-4xl:w-0 @max-4xl:grow"}>{name}</td>
                      {split ? <td className="text-[13.5px] text-[#55608a] whitespace-nowrap">{u.suspended ? "Suspended" : `${owned} CRM${owned === 1 ? "" : "s"}`}</td> : (
                        <>
                          <td className="@4xl:px-3 @4xl:py-3.5 @max-4xl:order-3 @max-4xl:w-full"><UserChips user={u} /></td>
                          <td className="px-3 py-3.5 tabular-nums @max-4xl:hidden">{owned}</td>
                          <td className="px-3 py-3.5 whitespace-nowrap @max-4xl:hidden">{seen ? ago(seen) : <span className="text-[#55608a]">Never</span>}</td>
                          <td className="px-3 py-3.5 whitespace-nowrap tabular-nums @max-[1080px]:hidden"><span className="block">{adminTime(u.createdAt).date}</span><span className="block text-[13.5px] text-[#55608a]">{adminTime(u.createdAt).time}</span></td>
                          <td className="@4xl:pr-5 @4xl:py-3 @max-4xl:order-2"><div className="relative z-[1] flex justify-end"><UserMenu user={u} sessions={sessionCount.get(u.id) ?? 0} viewHref={view} /></div></td>
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          <Pagination path="/admin/users" params={{ ...sp }} page={page} pages={pages} size={size} total={total} noun="accounts" />
        </div>
      </SplitView>
    </>
  );
}
