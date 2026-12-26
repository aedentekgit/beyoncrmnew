import Link from "next/link";
import { Ban, Fingerprint, LogOut, RotateCcw, Trash2, UserPlus } from "lucide-react";
import { adminLocale, requireAdmin } from "@/lib/admin";
import { read } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { ActionForm, IconSubmit } from "@/components/form";
import { AdminHeader, Chip, iconBtn, inDateRange, paginate, Pagination, StatusTabs } from "@/components/admin-ui";
import { AdminFilters } from "@/components/admin-filters";
import { ago } from "@/components/crm-card";
import { createUserAccount, deleteUserAccount, resetUserMfa, signOutUser, suspendUserNow, unsuspendUser } from "@/app/admin/actions";

export const metadata = { title: "Users" };

type SP = { q?: string; status?: string; security?: string; email?: string; crms?: string; from?: string; to?: string; sort?: string; page?: string; size?: string };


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

  return (
    <>
      <AdminHeader eyebrow="People" title="Users" description={`Every account on BeyonCRM. ${db.users.length.toLocaleString()} in total.`} />
      <details className="mb-4 rounded-2xl bg-white border border-[#e3e7ef] px-5 py-4 group">
        <summary className="cursor-pointer text-[14px] font-medium text-[#0f1730] flex items-center gap-2 list-none"><UserPlus className="size-4 text-[#3355ff]" /> Create an account for a customer</summary>
        <ActionForm action={createUserAccount} submit="Create account" inline className="mt-4">
          <div><label className="label" htmlFor="new-name">Name</label><input id="new-name" name="name" required minLength={2} maxLength={80} autoComplete="off" className="field !w-56" /></div>
          <div><label className="label" htmlFor="new-email">Email</label><input id="new-email" name="email" type="email" required autoComplete="off" className="field !w-72" /></div>
        </ActionForm>
        <p className="mt-3 text-[12.5px] text-[#5b647a]">They get a link to choose their own password.</p>
      </details>
      <AdminFilters path="/admin/users" values={sp} keep={["status"]} search="Search name or email"
        fields={[
          { kind: "select", name: "security", label: "Two-factor", options: [{ value: "", label: "Any" }, { value: "on", label: "On" }, { value: "off", label: "Off" }] },
          { kind: "select", name: "email", label: "Email", options: [{ value: "", label: "Any" }, { value: "confirmed", label: "Confirmed" }, { value: "unconfirmed", label: "Not confirmed" }] },
          { kind: "select", name: "crms", label: "CRMs", options: [{ value: "", label: "Any" }, { value: "owner", label: "Owns a CRM" }, { value: "none", label: "Owns none" }] },
          { kind: "dates", from: "from", to: "to", label: "Signed up" },
        ]}
        sort={[{ value: "newest", label: "Newest first" }, { value: "oldest", label: "Oldest first" }, { value: "name", label: "Name A–Z" }, { value: "active", label: "Recently active" }, { value: "crms", label: "Most CRMs" }]} />

      <div className="@container rounded-2xl bg-white border border-[#e3e7ef] shadow-[0_1px_2px_rgba(15,23,48,.04)] overflow-hidden">
        <StatusTabs path="/admin/users" params={{ ...sp }} name="status" current={tab} tabs={tabs} />
        {rows.length === 0 ? <p className="px-5 py-16 text-center text-[14px] text-[#5b647a]">No accounts match. Clear the filters or try another search.</p> : (
          <table className="w-full text-[14px] table-fixed @max-4xl:block">
            <colgroup className="@max-4xl:hidden">
              <col /><col className="w-[120px]" /><col className="w-[130px]" /><col className="w-[72px]" /><col className="w-[92px]" /><col className="w-[212px]" /><col className="w-[262px]" />
            </colgroup>
            <thead className="text-left text-[12.5px] text-[#5b647a] bg-[#f7f8fb] border-b border-[#eef1f6] @max-4xl:hidden">
              <tr>
                <th className="pl-5 pr-3 py-3 font-medium">Person</th>
                <th className="px-3 py-3 font-medium">Signed up</th>
                <th className="px-3 py-3 font-medium">Last active</th>
                <th className="px-3 py-3 font-medium text-right">CRMs</th>
                <th className="px-3 py-3 font-medium text-right">Sessions</th>
                <th className="px-3 py-3 font-medium">Status</th>
                <th className="pl-3 pr-5 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef1f6] @max-4xl:block">
              {rows.map((u) => {
                const owned = db.crms.filter((c) => c.ownerId === u.id);
                const seen = lastSeen.get(u.id);
                const sessions = sessionCount.get(u.id) ?? 0;
                return (
                  <tr key={u.id} className="hover:bg-[#fafbfd] @max-4xl:flex @max-4xl:flex-col @max-4xl:gap-3 @max-4xl:p-4">
                    <td className="@4xl:pl-5 @4xl:pr-3 @4xl:py-3.5">
                      <Link href={`/admin/users/${u.id}`} title={u.email} className="flex items-center gap-3 group">
                        <span className="size-10 rounded-full bg-[#e8ecff] text-[#2a3fb8] grid place-items-center text-[15px] font-semibold shrink-0">{u.name.slice(0, 1).toUpperCase()}</span>
                        <span className="min-w-0">
                          <span className="block font-medium text-[#0f1730] group-hover:underline truncate">{u.name}</span>
                          <span className="block text-[12.5px] text-[#667085] truncate">{u.email}</span>
                          <span className="@4xl:hidden block text-[12.5px] text-[#667085]">{owned.length} CRM{owned.length === 1 ? "" : "s"} · active {seen ? ago(seen) : "never"}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-3 py-3.5 text-[#3b455e] whitespace-nowrap tabular-nums @max-4xl:hidden">{formatDate(u.createdAt, loc)}</td>
                    <td className="px-3 py-3.5 text-[#3b455e] whitespace-nowrap @max-4xl:hidden">{seen ? ago(seen) : <span className="text-[#687085]">Never</span>}</td>
                    <td className="px-3 py-3.5 text-right tabular-nums text-[#1f2a44] @max-4xl:hidden">{owned.length}</td>
                    <td className="px-3 py-3.5 text-right tabular-nums text-[#1f2a44] @max-4xl:hidden">{sessions}</td>
                    <td className="@4xl:px-3 @4xl:py-3.5">
                      <span className="flex flex-wrap gap-1">
                        {u.suspended ? <Chip tone="red">Suspended</Chip> : <Chip tone="green">Active</Chip>}
                        {u.mfaEnabled && <Chip tone="blue">2FA</Chip>}
                        {u.emailVerified === false && <Chip tone="amber">Unconfirmed</Chip>}
                      </span>
                    </td>
                    <td className="@4xl:pl-3 @4xl:pr-5 @4xl:py-3">
                      <div className="flex items-center @4xl:justify-end gap-1">
                        <Link href={`/admin/users/${u.id}`} aria-label={`Manage ${u.name}`} title="Details, password link and email" className="h-8 px-3 rounded-lg border border-[#d6dbe6] bg-white text-[13px] font-medium text-[#0f1730] hover:border-[#3355ff] hover:text-[#2a3fb8] inline-flex items-center focus-visible:outline-2 focus-visible:outline-[#3355ff]">Manage</Link>
                        {u.suspended ? (
                          <form action={unsuspendUser.bind(null, u.id)}>
                            <IconSubmit label="Restore access" className={iconBtn}
                              confirm={{ title: `Restore ${u.name}?`, body: "They can sign in again straight away.", confirmLabel: "Restore", tone: "default" }}>
                              <RotateCcw className="size-4" />
                            </IconSubmit>
                          </form>
                        ) : (
                          <form action={suspendUserNow.bind(null, u.id)}>
                            <IconSubmit label="Suspend (revoke access)" className={iconBtn}
                              confirm={{ title: `Suspend ${u.name}?`, body: "They're signed out everywhere and can't sign in until you restore them. Their CRMs keep working for their team.", confirmLabel: "Suspend" }}>
                              <Ban className="size-4" />
                            </IconSubmit>
                          </form>
                        )}
                        <form action={signOutUser.bind(null, u.id)}>
                          <IconSubmit label={sessions ? `Sign out everywhere (${sessions} session${sessions === 1 ? "" : "s"})` : "Sign out everywhere"} className={iconBtn}
                            confirm={{ title: `Sign ${u.name} out everywhere?`, body: sessions ? `Ends ${sessions} active session${sessions === 1 ? "" : "s"}. They can sign in again with their password.` : "They have no active sessions right now.", confirmLabel: "Sign out" }}>
                            <LogOut className="size-4" />
                          </IconSubmit>
                        </form>
                        {u.mfaEnabled ? (
                          <form action={resetUserMfa.bind(null, u.id)}>
                            <IconSubmit label="Reset two-factor" className={iconBtn}
                              confirm={{ title: `Turn off ${u.name}'s two-factor?`, body: "Only after confirming who's asking, e.g. by a call. They sign in with just their password and set it up again. They get an email about it.", confirmLabel: "Turn it off" }}>
                              <Fingerprint className="size-4" />
                            </IconSubmit>
                          </form>
                        ) : (
                          <button type="button" disabled className={iconBtn} title="Two-factor is already off" aria-label="Two-factor is already off"><Fingerprint className="size-4" /></button>
                        )}
                        <form action={deleteUserAccount.bind(null, u.id)}>
                          <IconSubmit label="Delete account" className={`${iconBtn} hover:!bg-[#fdecea] hover:!text-[#c2362b]`}
                            confirm={{
                              title: `Delete ${u.email}?`,
                              body: owned.length
                                ? `This deletes their account and the ${owned.length} CRM${owned.length === 1 ? "" : "s"} they own (${owned.map((c) => c.name).join(", ")}), with every record, file and team. It can't be undone.`
                                : "This deletes their account and removes them from every team. It can't be undone.",
                              confirmLabel: "Delete account",
                            }}>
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
        <Pagination path="/admin/users" params={{ ...sp, page: undefined }} page={page} pages={pages} size={size} total={total} noun="accounts" />
      </div>
    </>
  );
}

