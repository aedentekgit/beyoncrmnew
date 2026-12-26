import Link from "next/link";
import clsx from "clsx";
import { ArrowRight, Check, CheckSquare, Database, ExternalLink, Users } from "lucide-react";
import type { Crm, User } from "@/lib/types";
import { countRecords, crmHref, listRecords, liveSchema } from "@/lib/crm";
import { read } from "@/lib/db";
import { isOnline, plan } from "@/lib/plans";
import { CrmMark, logoUrl } from "./crm-mark";
import { PublishNow } from "./publish-now";

/** The CRM to show under the banner: the newest draft that isn't published yet, or else the live one worked on last. */
export function nextCrm(user: User, crms: Crm[]): Crm | undefined {
  if (user.superAdmin) return; // Every customer's CRMs are in that list, not their own.
  const mine = crms.filter((c) => !c.suspended && crmHref(c, user).startsWith("/app/"));
  return mine.find((c) => c.status !== "live") ?? mine.find((c) => isOnline(c));
}

const main = "h-[50px] px-6 rounded-full bg-home text-white text-[16px] font-medium inline-flex items-center justify-center gap-2.5 whitespace-nowrap hover:bg-home-hover cursor-pointer disabled:opacity-70 max-sm:flex-1 max-sm:px-4";
const soft = "h-[50px] px-6 rounded-full bg-[#eaf0ff] text-home text-[16px] font-medium inline-flex items-center justify-center gap-2.5 whitespace-nowrap hover:bg-[#dbe4ff] max-sm:flex-1 max-sm:px-4";
const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : more}`;

/** One CRM and what comes next for it: built, published, team invited. Once that's done, how it's doing. */
export function NextStep({ crm }: { crm: Crm }) {
  const live = crm.status === "live", base = `/app/crm/${crm.id}`, custom = crm.kind === "custom", paid = plan(crm.plan).canPublish;
  // Working alone is fine too, so the invite step is only suggested in the first two weeks.
  const invite = live && crm.members.length === 0 && Date.now() - Date.parse(crm.versions[0]?.publishedAt ?? crm.createdAt) < 14 * 864e5;
  const at = !live ? 1 : invite ? 2 : 3;
  const fields = crm.schema.modules.reduce((n, m) => n + m.fields.length, 0);
  const sub = !live ? (custom ? "Publish it from its builder when you're happy with it" : paid ? "One step from your team using it" : "Pick a plan to put it live for your team") : invite ? "It's live. Bring your team in" : `Live for ${many(crm.members.length + 1, "person", "people")}`;

  return (
    <section aria-label={`Next for ${crm.name}`} className="rounded-[26px] sm:rounded-[30px] bg-white p-4 sm:p-6 shadow-[0_24px_50px_-34px_rgba(19,29,79,.5)]">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-4">
        <div className="flex-1 min-w-0 basis-[260px] flex items-center gap-3.5 sm:gap-4">
          <CrmMark name={crm.name} color={crm.color} src={logoUrl(crm)} className="size-[52px] sm:size-14 shrink-0 rounded-[18px] text-[23px]" />
          <div className="min-w-0"><h2 className="text-[19px] sm:text-[22px] leading-[1.25] tracking-[-0.025em] line-clamp-2 text-balance">{crm.name}</h2><p className="mt-0.5 text-[15px] text-muted">{sub}</p></div>
        </div>
        <div className="flex flex-wrap gap-2.5 max-sm:w-full">
          {live ? <Link href={invite ? `/s/${crm.slug}` : base} target={invite ? "_blank" : undefined} className={soft}>{invite ? "Open CRM" : "Manage"}</Link> : <Link href={`/build/${crm.id}`} className={soft}><span>Open <span className="max-sm:hidden">the </span>builder</span></Link>}
          {live ? (invite ? <Link href={`${base}/team`} className={main}>Invite team <ArrowRight className="size-[18px]" /></Link> : <Link href={`/s/${crm.slug}`} target="_blank" className={main}>Open CRM <ExternalLink className="size-[17px]" /></Link>)
            : custom || !paid ? <Link href={paid ? `/build/${crm.id}` : `${base}/billing?need=publish`} className={main}>Publish <ArrowRight className="size-[18px]" /></Link>
            : <PublishNow crmId={crm.id} className={main} />}
        </div>
      </div>
      {at === 3 ? <Totals crm={crm} /> : (
        <ol className="mt-4 sm:mt-5 grid gap-2 sm:gap-2.5 md:grid-cols-3">
          {([["Built", custom ? "Your own app" : `${many(crm.schema.modules.length, "module")}, ${many(fields, "field")}`], [live ? "Published" : "Publish", live ? "Your team has its own link" : "Your team gets its own link"], ["Invite your team", "They sign in with their email"]] as const).map(([t, s], i) => (
            <li key={t} aria-current={i === at ? "step" : undefined} className={clsx("min-w-0 rounded-[18px] sm:rounded-[20px] px-4 py-3 sm:py-[15px] flex items-center gap-3.5", i === at ? "bg-[#e0e8ff]" : "bg-paper")}>
              <span className={clsx("size-9 shrink-0 rounded-full grid place-items-center text-[16px] font-medium", i < at ? "bg-[#ddf5e8] text-[#0a5c40]" : i === at ? "bg-home text-white" : "bg-[#dfe6fb]")}>{i < at ? <Check aria-label="Done" className="size-[18px]" /> : i + 1}</span>
              <span className="min-w-0"><span className="block text-[16px] font-medium leading-snug">{t}</span><span className="block text-[14.5px] leading-snug text-muted">{s}</span></span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function Totals({ crm }: { crm: Crm }) {
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString(), base = `/s/${crm.slug}`;
  const fresh = liveSchema(crm).modules.reduce((n, m) => n + listRecords(crm.id, m.key).filter((r) => r.createdAt > weekAgo).length, 0);
  const open = (read().activities[crm.id] ?? []).filter((t) => t.kind === "task" && !t.done).length;
  const rows = [[Database, many(countRecords(crm.id), "record"), fresh ? `${fresh.toLocaleString("en-IN")} new this week` : "None new this week", base], [CheckSquare, many(open, "open task"), open ? "See them on the calendar" : "All done", `${base}/calendar`], [Users, many(crm.members.length + 1, "person", "people"), "Add or remove people", `/app/crm/${crm.id}/team`]] as const;
  return (
    <ul className="mt-4 sm:mt-5 grid gap-2 sm:gap-2.5 md:grid-cols-3">
      {rows.map(([I, t, s, href]) => (
        <li key={href} className="min-w-0"><Link href={href} target={href.startsWith("/s/") ? "_blank" : undefined} className="rounded-[18px] sm:rounded-[20px] bg-paper px-4 py-3 sm:py-[15px] flex items-center gap-3.5 hover:bg-[#e8eeff]">
          <span className="size-9 shrink-0 rounded-full bg-[#dfe6fb] text-home-link grid place-items-center"><I className="size-[18px]" /></span>
          <span className="min-w-0"><span className="block text-[16px] font-medium leading-snug">{t}</span><span className="block text-[14.5px] leading-snug text-muted">{s}</span></span>
        </Link></li>
      ))}
    </ul>
  );
}
