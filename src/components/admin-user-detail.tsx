import Link from "next/link";
import clsx from "clsx";
import { ArrowUpRight, Monitor, Smartphone } from "lucide-react";
import { confirmUserEmail, deleteUserAccount, resetUserMfa, sendPasswordLink, signOutDevice, signOutUser, suspendUser, suspendUserNow, unsuspendUser, updateUserAccount } from "@/app/admin/actions";
import { actionLabel } from "@/lib/action-label";
import { adminTime } from "@/lib/admin";
import { read } from "@/lib/db";
import { device, isHandheld } from "@/lib/device";
import { hasSubscription, memberMatches } from "@/lib/saas-core";
import type { User } from "@/lib/types";
import { Chip, DetailColumns, inlineForm, Letter } from "./admin-ui";
import { crmState } from "./admin-crm-detail";
import { RowMenu } from "./admin-row-menu";
import { ago } from "./crm-card";
import { ActionForm, Submit } from "./form";
import { Notice } from "./ui";

/** What "more" offers for an account, in its row and in its details. */
export function UserMenu({ user: u, sessions, viewHref }: { user: User; sessions: number; viewHref?: string }) {
  const owned = read().crms.filter((c) => c.ownerId === u.id);
  return (
    <RowMenu label={`More for ${u.name}`} items={[
      ...(viewHref ? [{ label: "See details", icon: "details" as const, href: viewHref }] : []),
      ...(u.emailVerified === false ? [{ label: "Mark email as confirmed", icon: "confirm" as const, action: confirmUserEmail.bind(null, u.id), confirm: { title: `Mark ${u.email} as confirmed?`, body: "Only do this when you know the address really is theirs, e.g. they wrote to you from it. It lets them into every CRM that address is invited to.", confirmLabel: "Mark as confirmed", tone: "default" as const } }] : []),
      ...(sessions ? [{ label: "Sign out everywhere", icon: "signout" as const, action: signOutUser.bind(null, u.id), confirm: { title: `Sign ${u.name} out everywhere?`, body: `Ends ${sessions} active session${sessions === 1 ? "" : "s"}. They can sign in again with their password.`, confirmLabel: "Sign out" } }] : []),
      ...(u.mfaEnabled ? [{ label: "Reset two-factor", icon: "twofactor" as const, action: resetUserMfa.bind(null, u.id), confirm: { title: `Turn off ${u.name}'s two-factor?`, body: "Only after confirming who's asking, e.g. by a call. They sign in with just their password and set it up again. They get an email about it.", confirmLabel: "Turn it off" } }] : []),
      u.suspended
        ? { label: "Lift suspension", icon: "restore", action: unsuspendUser.bind(null, u.id), confirm: { title: `Restore ${u.name}?`, body: "They can sign in again straight away.", confirmLabel: "Restore", tone: "default" } }
        : { label: "Suspend", icon: "ban", action: suspendUserNow.bind(null, u.id), confirm: { title: `Suspend ${u.name}?`, body: "They're signed out everywhere and can't sign in until you lift it. Their CRMs keep working for their team.", confirmLabel: "Suspend" } },
      { label: "Delete account", icon: "trash", danger: true, action: deleteUserAccount.bind(null, u.id), confirm: { title: `Delete ${u.email}?`, body: owned.length ? `This deletes their account and the ${owned.length} CRM${owned.length === 1 ? "" : "s"} they own (${owned.map((c) => c.name).join(", ")}), with every record, file and team.${owned.some(hasSubscription) ? " Their subscriptions are cancelled now." : ""} It can't be undone.` : "This deletes their account and removes them from every team. It can't be undone.", confirmLabel: "Delete account" } },
    ]} />
  );
}

export function UserChips({ user: u }: { user: User }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {u.suspended ? <Chip tone="red">Suspended</Chip> : <Chip tone="green">Active</Chip>}
      {u.emailVerified === false && <Chip tone="amber">Email not confirmed</Chip>}
      {u.mfaEnabled && <Chip tone="blue">Two-factor</Chip>}
    </span>
  );
}

/** Everything about one account. Used beside the list and as its own page. */
export function UserDetail({ user: u, page, problem }: { user: User; page?: boolean; problem?: string }) {
  const db = read();
  const crms = [...db.crms.filter((c) => c.ownerId === u.id).map((c) => ({ c, role: "Owner" })), ...db.crms.flatMap((c) => c.members.filter((m) => memberMatches(m, u)).map((m) => ({ c, role: m.role })))];
  const devices = db.sessions.filter((s) => s.userId === u.id && new Date(s.expiresAt) > new Date()).sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt)), sessions = devices.length;
  const events = db.audit.filter((e) => e.actor === u.email).slice(-8).reverse();
  const h = "text-[15.5px] font-medium tracking-[-0.01em] mb-3";
  const Title = page ? "h1" : "h2";
  return (
    <div className="@container p-5 sm:p-6">
      <div className={page ? "flex flex-wrap items-center justify-between gap-x-8 gap-y-5" : ""}>
      <div className={page ? "flex items-center gap-4 min-w-0" : "flex items-start gap-4 pr-10"}>
        <Letter name={u.name} size={56} />
        <div className="min-w-0">
          <Title className="text-[24px] leading-[1.15] font-medium tracking-[-0.025em] break-words">{u.name}</Title>
          <p className="mt-1 text-[14px] text-[#55608a] break-all">{u.email}</p>
          <div className="mt-2.5"><UserChips user={u} /></div>
        </div>
      </div>
      <div className={clsx("flex flex-wrap items-center gap-2", page ? "sm:max-w-[460px] sm:justify-end" : "mt-5")}>
        <ActionForm action={sendPasswordLink.bind(null, u.id)} submit="Send password link" variant="primary" className="contents [&>p]:order-last [&>p]:basis-full [&>p]:!mt-0.5" />
        <span className="h-10 shrink-0 flex items-center"><UserMenu user={u} sessions={sessions} /></span>
        {!page && <Link href={`/admin/users/${u.id}`} className="ml-auto h-10 shrink-0 text-[13.5px] text-home-link inline-flex items-center gap-1 hover:underline">Full page <ArrowUpRight className="size-4" /></Link>}
      </div>
      </div>

      {problem === "subscription" && <div className="mt-5"><Notice tone="coral">One of their subscriptions couldn&rsquo;t be cancelled at the payment provider, so nothing was deleted. Try again in a minute, or cancel it in Paddle or Stripe first.</Notice></div>}
      {u.suspended && <div className="mt-5"><Notice tone="coral">Suspended {adminTime(u.suspended.at).full} by {u.suspended.by}{u.suspended.reason ? `: “${u.suspended.reason}”` : ""}. They can&rsquo;t sign in.<form action={unsuspendUser.bind(null, u.id)} className="mt-3"><button className="h-9 px-4 rounded-full bg-white border border-[#e9c4bd] text-[#10193f] text-[14px] font-medium cursor-pointer hover:bg-[#fff7f5]">Lift suspension</button></form></Notice></div>}

      <DetailColumns
        facts={<>
        <section className="order-1">
          <h3 className={h}>CRMs</h3>
          {crms.length === 0 ? <p className="text-[14px] text-[#55608a]">Not part of any CRM.</p> : (
            <ul className="space-y-1">
              {crms.map(({ c, role }) => (
                <li key={`${c.id}${role}`}><Link href={`/admin/crms?view=${c.id}`} className="flex items-center gap-3 -mx-2 px-2 py-2 rounded-2xl hover:bg-[#f3f6ff]">
                  <Letter name={c.name} color={c.color} size={36} /><span className="min-w-0 flex-1"><span className="block text-[14.5px] font-medium truncate">{c.name}</span><span className="block text-[13px] text-[#55608a] capitalize">{role}</span></span><Chip tone={crmState(c).tone}>{crmState(c).label}</Chip>
                </Link></li>
              ))}
            </ul>
          )}
        </section>
        <section className="order-3">
          <h3 className={h}>Signed in on {sessions > 0 && <span className="font-normal text-[#55608a]">{sessions} device{sessions === 1 ? "" : "s"}</span>}</h3>
          {sessions === 0 ? <p className="text-[14px] text-[#55608a]">Not signed in anywhere.</p> : (
            <ul>
              {devices.map((s) => {
                const I = isHandheld(s.userAgent) ? Smartphone : Monitor;
                return (
                  <li key={s.id} className="flex items-center gap-3 py-2.5 border-t border-[#e3e9fb] first:border-0 first:pt-0">
                    <span aria-hidden className="size-9 shrink-0 rounded-[12px] bg-[#e4ebff] text-home-link grid place-items-center"><I className="size-[18px]" /></span>
                    <span className="min-w-0 flex-1"><span className="block text-[14.5px] font-medium">{device(s.userAgent)}</span><span className="block text-[13px] text-[#55608a]">Active {ago(s.lastSeenAt)}{s.ip && <>, <span className="inline-block">IP {s.ip}</span></>}</span><span className="block text-[13px] text-[#55608a]">Signed in <span className="inline-block">{adminTime(s.createdAt).full}</span></span></span>
                    <form action={signOutDevice.bind(null, u.id, s.id)} className="shrink-0"><Submit variant="secondary" confirm={{ title: `Sign ${u.name} out of ${device(s.userAgent)}?`, body: "They'll need their password to sign in there again. Their other devices stay signed in.", confirmLabel: "Sign out" }}>Sign out</Submit></form>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        <section className="order-3">
          <h3 className={h}>Latest activity</h3>
          {events.length === 0 ? <p className="text-[14px] text-[#55608a]">Nothing recorded.</p> : (
            <ul className="space-y-2.5 text-[14px]">{events.map((e) => <li key={e.id} className="flex gap-3" title={e.action}><span className="flex-1 min-w-0 truncate">{actionLabel(e.action)}</span><span className="text-[#55608a] shrink-0 tabular-nums">{adminTime(e.at).full}</span></li>)}</ul>
          )}
          <Link href={`/admin/activity?q=${encodeURIComponent(u.email)}`} className="mt-3 inline-block text-[14px] text-home-link hover:underline">See all activity</Link>
        </section>
        </>}
        settings={<>
        <section className="order-2">
          <h3 className={h}>Name and email</h3>
          <ActionForm key={`${u.name}${u.email}`} action={updateUserAccount.bind(null, u.id)} submit="Save" variant="secondary" className="[&_button[type=submit]]:h-11">
            <div><label className="label" htmlFor="u-name">Name</label><input id="u-name" name="name" defaultValue={u.name} required minLength={2} maxLength={80} className="field" /></div>
            <div><label className="label" htmlFor="u-email">Email</label><input id="u-email" name="email" type="email" defaultValue={u.email} required className="field" /></div>
          </ActionForm>
        </section>
        {!u.suspended && (
          <section className="order-4">
            <h3 className={h}>Suspend with a reason</h3>
            <ActionForm action={suspendUser.bind(null, u.id)} submit="Suspend" variant="secondary" inline className={inlineForm}
              confirm={{ title: `Suspend ${u.name}?`, body: "They're signed out everywhere and can't sign in until you lift it. Their CRMs keep working for their team.", confirmLabel: "Suspend" }}>
              <input name="reason" maxLength={200} aria-label="Reason, only admins see this" placeholder="Reason, only admins see this" className="field" />
            </ActionForm>
          </section>
        )}
        </>} />
      <p className="mt-8 text-[13px] text-[#55608a]">Signed up {adminTime(u.createdAt).full}.</p>
    </div>
  );
}
