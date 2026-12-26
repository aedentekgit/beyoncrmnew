import { Trash2 } from "lucide-react";
import { requireCrmOwner } from "@/lib/auth";
import { read } from "@/lib/db";
import { plan } from "@/lib/plans";
import { Badge } from "@/components/ui";
import { ActionForm, Submit } from "@/components/form";
import { memberMatches } from "@/lib/saas-core";
import { addMember, removeMember, resendInvite, setMemberRole } from "../../../actions";

export const metadata = { title: "Team" };

export default async function Team({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { crm } = await requireCrmOwner(id);
  const owner = read().users.find((u) => u.id === crm.ownerId);
  const users = read().users;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
      <div className="space-y-6">
      <section className="card p-6">
        <h2 className="font-semibold">Invite a teammate</h2>
        <p className="text-[14.5px] text-muted mt-1 mb-4">We email them a link. They sign up or sign in with this email, then the CRM opens. {crm.members.length + 1} of {plan(crm.plan).limits.seats} seats used.</p>
        <ActionForm action={addMember} hidden={{ crmId: crm.id }} submit="Add member" inline>
          <input name="email" type="email" required placeholder="teammate@company.com" aria-label="Teammate's email" className="field !w-72" />
          <select name="role" aria-label="Role" className="field !w-36" defaultValue="editor">
            <option value="admin">Admin</option><option value="editor">Editor</option><option value="viewer">Viewer</option>
          </select>
        </ActionForm>
      </section>
      <section className="card">
        <ul className="divide-y divide-line">
          <li className="px-6 py-4 max-md:px-4 flex items-center gap-3"><span className="font-medium min-w-0 break-all">{owner?.email ?? "Deleted account"}</span><Badge tone="dark">Owner</Badge></li>
          {crm.members.map((m) => {
            const u = users.find((x) => x.email === m.email);
            const joined = !!u && memberMatches(m, u);
            return (
              <li key={m.email} className="px-6 py-4 max-md:px-4 flex flex-wrap items-center gap-3">
                <span className="font-medium min-w-0 break-all">{m.email}</span>
                {!u ? <Badge tone="amber">Not signed up yet</Badge> : !joined ? <Badge tone="amber">Email not confirmed</Badge> : u.mfaEnabled ? <Badge tone="mint">MFA on</Badge> : crm.security.requireMfa ? <Badge tone="coral">Needs MFA</Badge> : null}
                <div className="ml-auto flex gap-1 max-md:ml-0 max-md:w-full max-md:justify-between max-md:items-start">
                  <ActionForm action={setMemberRole.bind(null, crm.id, m.email)} submit="Save role" variant="secondary" inline compact className="max-md:[&>div]:flex-nowrap [&_button]:!h-9 max-md:[&_button]:!h-11 max-md:[&_select]:!h-11 [&_button]:!px-3 [&_button]:!text-[14px]">
                    <select name="role" defaultValue={m.role} aria-label={`Role of ${m.email}`} className="field !h-9 !w-28 !text-[14px]">
                      <option value="admin">Admin</option><option value="editor">Editor</option><option value="viewer">Viewer</option>
                    </select>
                  </ActionForm>
                  <form action={removeMember.bind(null, crm.id, m.email)}><Submit variant="ghost" confirm={{ title: `Remove ${m.email}?`, body: `They lose access to ${crm.name} straight away. Records they created stay. You can invite them again later.`, confirmLabel: "Remove member" }}><Trash2 className="size-3.5" /> Remove</Submit></form>
                </div>
                {!joined && <ActionForm action={resendInvite.bind(null, crm.id, m.email)} submit="Send a new invite" variant="secondary" className="w-full [&_button]:!h-9 [&_button]:!text-[14px]" />}
              </li>
            );
          })}
        </ul>
      </section>
      </div>
      <section className="card p-6 text-[14.5px] text-ink-2 space-y-2">
        <div className="font-semibold">Roles</div>
        <p><b>Admin</b> can change the builder, domains, security and team, but not the plan.</p>
        <p><b>Editor</b> can create, edit{crm.security.editorsCanDelete === false ? "" : " and delete"} records.</p>
        <p><b>Viewer</b> can only read.</p>
      </section>
    </div>
  );
}
