import Link from "next/link";
import type { Crm } from "@/lib/types";
import { isOnline } from "@/lib/plans";
import { CrmMark, logoUrl } from "./crm-mark";
import { CrmCardMenu } from "./crm-card-menu";

const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
export function ago(iso: string) {
  const s = (new Date(iso).getTime() - Date.now()) / 1000;
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]];
  for (const [unit, sec] of steps) if (Math.abs(s) >= sec) return rtf.format(Math.round(s / sec), unit);
  return "just now";
}

const STATUS = {
  suspended: { label: "Suspended", cls: "bg-[#fde5e2] text-[#8c1d15]" },
  live: { label: "Live", cls: "bg-[#ddf5e8] text-[#0a5c40]" },
  offline: { label: "Offline", cls: "bg-[#fff0d2] text-[#7a4b00]" },
  draft: { label: "Draft", cls: "bg-[#edf0fb] text-[#47527d]" },
};
export const crmStatus = (c: Crm) => STATUS[c.suspended ? "suspended" : isOnline(c) ? "live" : c.status === "live" ? "offline" : "draft"];
export function StatusChip({ crm }: { crm: Crm }) {
  const s = crmStatus(crm);
  return <span className={`inline-flex items-center h-6 px-2.5 rounded-full text-[13px] font-medium whitespace-nowrap ${s.cls}`}>{s.label}</span>;
}

/** manage: they run this CRM (owners and admins). canDelete: owner only. */
export function CrmCard({ crm, records, href, manage, canDelete }: { crm: Crm; records: number; href: string; manage?: boolean; canDelete?: boolean }) {
  const people = crm.members.length + 1;
  const draft = crm.status !== "live";
  const main = "flex-1 h-10 rounded-full text-[14px] font-medium inline-flex items-center justify-center";
  return (
    <div className="group relative rounded-[24px] bg-white p-5 flex flex-col hover:shadow-[0_18px_40px_-24px_rgba(16,25,63,.45)] transition-shadow">
      <div className="flex items-center gap-2.5 pr-10">
        <CrmMark name={crm.name} color={crm.color} src={logoUrl(crm)} className="size-11 rounded-[14px] text-[18px]" />
        <StatusChip crm={crm} />
      </div>
      {/* The name covers the card, so clicking anywhere but a button opens it. */}
      <Link href={href} target={manage ? undefined : "_blank"} className="mt-4 text-[17px] font-medium tracking-[-0.015em] truncate after:absolute after:inset-0 after:rounded-[24px] after:content-['']">{crm.name}</Link>
      <p className="mt-0.5 text-[14px] text-muted">{records.toLocaleString("en-US")} record{records === 1 ? "" : "s"}, {people} {people === 1 ? "person" : "people"}</p>
      <p className="text-[14px] text-muted">Edited {ago(crm.updatedAt)}</p>
      <div className="relative mt-5 flex gap-2">
        {draft && manage
          ? <Link href={`/build/${crm.id}`} className={`${main} bg-home text-white hover:bg-home-hover`}>Keep building</Link>
          : <Link href={`/s/${crm.slug}`} target="_blank" className={`${main} bg-home text-white hover:bg-home-hover`}>Open</Link>}
        {manage && <Link href={href} className={`${main} bg-[#eaf0ff] text-ink hover:bg-[#dbe4ff]`}>Manage</Link>}
      </div>
      {manage && <CrmCardMenu id={crm.id} name={crm.name} slug={crm.slug} canDelete={!!canDelete} />}
    </div>
  );
}
