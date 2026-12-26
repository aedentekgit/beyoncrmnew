import Link from "next/link";
import { ArrowUpRight, LogIn } from "lucide-react";
import { deleteCrmNow, openCrmAsSuperAdmin, setCrmPlan, suspendCrm, suspendCrmNow, unsuspendCrm } from "@/app/admin/actions";
import { actionLabel } from "@/lib/action-label";
import { adminTime } from "@/lib/admin";
import { PLATFORM_DOMAIN } from "@/lib/crm";
import { read } from "@/lib/db";
import { isOnline, plan, allPlans } from "@/lib/plans";
import { hasSubscription, memberMatches } from "@/lib/saas-core";
import type { Crm } from "@/lib/types";
import { Chip, DetailColumns, inlineForm, Letter, softBtn, Usage } from "./admin-ui";
import { RowMenu } from "./admin-row-menu";
import { ActionForm, Submit } from "./form";
import { Notice } from "./ui";

export const CRM_STATES = [
  { id: "live", label: "Live", tone: "green", hint: "Its team can use it" },
  { id: "draft", label: "Draft", tone: "grey", hint: "Not published yet" },
  { id: "offline", label: "Offline", tone: "amber", hint: "Published, but it has no paid plan. Set one to bring it back." },
  { id: "suspended", label: "Suspended", tone: "red", hint: "Closed by an admin" },
] as const;
export const crmState = (c: Crm) => CRM_STATES.find((x) => x.id === (c.suspended ? "suspended" : isOnline(c) ? "live" : c.status === "live" ? "offline" : "draft"))!;

const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** What "more" offers for a CRM, in its row and in its details. */
export function CrmMenu({ crm, records, viewHref }: { crm: Crm; records: number; viewHref?: string }) {
  return (
    <RowMenu label={`More for ${crm.name}`} items={[
      ...(viewHref ? [{ label: "See details", icon: "details" as const, href: viewHref }] : []),
      { label: "Settings, team, billing", icon: "settings", action: openCrmAsSuperAdmin.bind(null, crm.id, "manage") },
      { label: "Open in the builder", icon: "builder", action: openCrmAsSuperAdmin.bind(null, crm.id, "builder") },
      crm.suspended
        ? { label: "Lift suspension", icon: "restore", action: unsuspendCrm.bind(null, crm.id), confirm: { title: `Restore ${crm.name}?`, body: "Its team can open it again straight away.", confirmLabel: "Restore", tone: "default" } }
        : { label: "Suspend", icon: "ban", action: suspendCrmNow.bind(null, crm.id), confirm: { title: `Suspend ${crm.name}?`, body: "Nobody on its team can open it until you lift it. Its data is kept.", confirmLabel: "Suspend" } },
      { label: "Delete", icon: "trash", danger: true, action: deleteCrmNow.bind(null, crm.id), confirm: { title: `Delete ${crm.name}?`, body: `This deletes the CRM, its ${count(records, "record")}, notes, files and audit log, and its link stops working for the whole team.${hasSubscription(crm) ? " Its paid subscription is cancelled now." : ""} It can't be undone.`, confirmLabel: "Delete CRM" } },
    ]} />
  );
}

/** Everything about one CRM. Used beside the list and as its own page. */
export function CrmDetail({ crm: c, page, problem }: { crm: Crm; page?: boolean; problem?: string }) {
  const db = read();
  const owner = db.users.find((u) => u.id === c.ownerId);
  const p = plan(c.plan);
  const state = crmState(c);
  const records = Object.values(db.records[c.id] ?? {}).reduce((a, r) => a + r.length, 0);
  const storage = db.files.filter((f) => f.crmId === c.id).reduce((a, f) => a + f.size, 0) / 1048576;
  const events = db.audit.filter((e) => e.crmId === c.id && !e.action.startsWith("record.")).slice(-8).reverse();
  const h = "text-[15.5px] font-medium tracking-[-0.01em] mb-3";
  const Title = page ? "h1" : "h2";

  return (
    <div className="@container p-5 sm:p-6">
      <div className={page ? "flex flex-wrap items-center justify-between gap-x-8 gap-y-5" : ""}>
      <div className={page ? "flex items-center gap-4 min-w-0" : "flex items-start gap-4 pr-10"}>
        <Letter name={c.name} color={c.color} size={56} />
        <div className="min-w-0">
          <Title className="text-[24px] leading-[1.15] font-medium tracking-[-0.025em] break-words">{c.name}</Title>
          <p className="mt-1 text-[14px] text-[#55608a] break-all">{c.domains.find((d) => d.status === "verified")?.host ?? `${c.slug}.${PLATFORM_DOMAIN}`}</p>
          <div className="mt-2.5 flex flex-wrap gap-1.5"><span title={state.hint}><Chip tone={state.tone}>{state.label}</Chip></span><Chip tone={c.plan === "free" ? "grey" : "blue"}>{p.name}</Chip></div>
        </div>
      </div>

      <div className={page ? "" : "mt-5"}>
      <div className="flex flex-wrap items-center gap-2">
        <form action={openCrmAsSuperAdmin.bind(null, c.id, "crm")}><Submit variant="primary" size="md"><LogIn className="size-4" /> Open CRM</Submit></form>
        <form action={openCrmAsSuperAdmin.bind(null, c.id, "manage")}><button className={`${softBtn} !h-10`}>Settings</button></form>
        <form action={openCrmAsSuperAdmin.bind(null, c.id, "builder")}><button className={`${softBtn} !h-10`}>Builder</button></form>
        <CrmMenu crm={c} records={records} />
        {!page && <Link href={`/admin/crms/${c.id}`} className="ml-auto text-[13.5px] text-home-link inline-flex items-center gap-1 hover:underline">Full page <ArrowUpRight className="size-4" /></Link>}
      </div>
      <p className="mt-3 text-[13px] text-[#55608a]">You get full access. The visit is logged and its owner can see it.</p>
      </div>
      </div>

      {problem === "subscription" && <div className="mt-5"><Notice tone="coral">Its subscription couldn&rsquo;t be cancelled at the payment provider, so nothing was deleted. Try again in a minute, or cancel it in Paddle or Stripe first.</Notice></div>}
      {c.suspended && <div className="mt-5"><Notice tone="coral">Suspended {adminTime(c.suspended.at).full} by {c.suspended.by}{c.suspended.reason ? `: “${c.suspended.reason}”` : ""}. Its team sees “This CRM is unavailable”.<form action={unsuspendCrm.bind(null, c.id)} className="mt-3"><button className="h-9 px-4 rounded-full bg-white border border-[#e9c4bd] text-[#10193f] text-[14px] font-medium cursor-pointer hover:bg-[#fff7f5]">Lift suspension</button></form></Notice></div>}
      {state.id === "offline" && <div className="mt-5"><Notice tone="amber">Its team can&rsquo;t open it because it has no paid plan. Set one below to bring it back. Nothing was deleted.</Notice></div>}

      <DetailColumns
        facts={<>
        <section className="order-1">
          <h3 className={h}>Usage on {p.name}</h3>
          <div className="space-y-4">
            <Usage label="Records" used={records} max={p.limits.records} />
            <Usage label="People" used={c.members.length + 1} max={p.limits.seats} />
            <Usage label="Modules" used={(c.published ?? c.schema).modules.length} max={p.limits.modules} />
            <Usage label="Files" used={storage} max={p.limits.storageMb} unit="MB" />
          </div>
        </section>
        <section className="order-3">
          <h3 className={h}>People</h3>
          <ul className="space-y-3 text-[14px]">
            <li className="flex items-center gap-3"><Letter name={owner?.name ?? "?"} size={32} /><span className="min-w-0 flex-1 truncate">{owner ? <Link href={`/admin/users?view=${owner.id}`} className="hover:underline" title={owner.email}>{owner.email}</Link> : "Deleted account"}</span><span className="text-[#55608a]">Owner</span></li>
            {c.members.map((m) => {
              const u = db.users.find((x) => x.email.toLowerCase() === m.email.toLowerCase());
              return (
                <li key={m.email} className="flex items-center gap-3"><Letter name={u?.name ?? m.email} size={32} />
                  <span className="min-w-0 flex-1 truncate">{u ? <Link href={`/admin/users?view=${u.id}`} className="hover:underline" title={m.email}>{m.email}</Link> : m.email}{!(u && memberMatches(m, u)) && <span className="text-[#7a4b00]"> (not joined)</span>}</span>
                  <span className="text-[#55608a] capitalize">{m.role}</span>
                </li>
              );
            })}
          </ul>
        </section>
        <section className="order-4">
          <h3 className={h}>Latest changes</h3>
          {events.length === 0 ? <p className="text-[14px] text-[#55608a]">Nothing yet.</p> : (
            <ul className="space-y-2.5 text-[14px]">
              {events.map((e) => <li key={e.id} className="flex gap-3" title={`${e.action} by ${e.actor}`}><span className="flex-1 min-w-0 truncate">{actionLabel(e.action)}</span><span className="text-[#55608a] shrink-0 tabular-nums">{adminTime(e.at).full}</span></li>)}
            </ul>
          )}
          <Link href={`/admin/activity?crm=${c.id}`} className="mt-3 inline-block text-[14px] text-home-link hover:underline">See all activity</Link>
        </section>
        </>}
        settings={<>
        <section className="order-2">
          <h3 className={h}>Plan</h3>
          {hasSubscription(c)
            ? <p className="text-[14px] text-[#33406f] mb-3">Pays through {c.billing!.provider === "paddle" ? "Paddle" : "Stripe"}: {c.billing!.status?.replace("_", " ")}{c.billing!.cancelsAt ? `, ends ${adminTime(c.billing!.cancelsAt).full}` : ""}. Changing the plan here doesn&rsquo;t change what they pay.</p>
            : <p className="text-[14px] text-[#55608a] mb-3">Give any plan by hand, for a trial or a deal made outside the checkout. Nobody is charged.</p>}
          <ActionForm action={setCrmPlan.bind(null, c.id)} submit="Set plan" variant="secondary" inline className={inlineForm}>
            <select name="plan" key={c.plan} defaultValue={c.plan} aria-label="Plan" className="field">
              {allPlans().map((x) => <option key={x.id} value={x.id}>{x.name} (${x.priceUsd} a month)</option>)}
            </select>
          </ActionForm>
        </section>
        {c.domains.length > 0 && (
          <section className="order-5">
            <h3 className={h}>Domains</h3>
            <ul className="space-y-2.5 text-[14px]">{c.domains.map((d) => <li key={d.host} className="flex items-center gap-3"><span className="flex-1 min-w-0 truncate">{d.host}</span>{d.status === "verified" ? <Chip tone="green">Live</Chip> : <Chip tone="amber">Waiting for DNS</Chip>}</li>)}</ul>
          </section>
        )}
        {!c.suspended && (
          <section className="order-6">
            <h3 className={h}>Suspend with a reason</h3>
            <ActionForm action={suspendCrm.bind(null, c.id)} submit="Suspend" variant="secondary" inline className={inlineForm}
              confirm={{ title: `Suspend ${c.name}?`, body: "Nobody on its team can open it until you lift it. Its data is kept, and the owner sees a notice.", confirmLabel: "Suspend" }}>
              <input name="reason" maxLength={200} aria-label="Reason, only admins see this" placeholder="Reason, only admins see this" className="field" />
            </ActionForm>
          </section>
        )}
        </>} />
      <p className="mt-8 text-[13px] text-[#55608a]">Created {adminTime(c.createdAt).full}{c.versions.length ? `. Version ${c.versions.at(-1)!.version} is published.` : "."}</p>
    </div>
  );
}
