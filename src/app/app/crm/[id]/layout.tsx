import Link from "next/link";
import { Blocks, ExternalLink, Globe } from "lucide-react";
import { requireCrmOwner } from "@/lib/auth";
import { crmHref, crmsFor, PLATFORM_DOMAIN } from "@/lib/crm";
import { isOnline, plan } from "@/lib/plans";
import { codeStudioOn, totalumEnabled } from "@/lib/totalum";
import { crmStatus, StatusChip } from "@/components/crm-card";
import { CrmSwitcher } from "@/components/crm-switcher";
import { CrmHead, CrmTabs } from "@/components/crm-tabs";
import { CrmMark, logoUrl } from "@/components/crm-mark";

export default async function CrmLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { crm, user } = await requireCrmOwner(id);
  const host = crm.domains.find((d) => d.status === "verified")?.host ?? `${crm.slug}.${PLATFORM_DOMAIN}`;
  const others = crmsFor(user).filter((c) => crmHref(c, user).startsWith("/app/")).map((c) => ({ id: c.id, name: c.name, color: c.color, state: crmStatus(c).label }));
  const pill = "h-11 px-5 rounded-full text-[15px] font-medium inline-flex items-center gap-2 whitespace-nowrap";
  return (
    <div className="page-w pt-3 pb-16 max-md:pt-3 max-md:pb-8">
      {crm.suspended && (
        <div role="alert" className="mb-4 rounded-[20px] bg-[#fde5e2] text-[#8c1d15] text-[14.5px] px-5 py-3.5">
          This CRM is suspended, so your team can&rsquo;t open it. Contact BeyonCRM support to restore it.
        </div>
      )}
      {!crm.suspended && crm.status === "live" && !isOnline(crm) && (
        <div role="status" className="mb-4 rounded-[20px] bg-[#fff0d2] text-[#6b4200] text-[14.5px] px-5 py-3.5">
          This CRM is offline for your team because its paid plan ended. Nothing was deleted. <Link href={`/app/crm/${crm.id}/billing?need=publish`} className="font-medium underline underline-offset-2">Pick a plan</Link> to bring it back.
        </div>
      )}
      <CrmHead id={crm.id} name={crm.name}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-4 mb-5 max-md:mb-3.5 max-md:rounded-[24px] max-md:bg-white max-md:p-4">
        <div className="flex items-center gap-4 min-w-0 max-w-full max-md:w-full max-md:gap-3.5">
        <CrmMark name={crm.name} color={crm.color} src={logoUrl(crm)} className="size-14 shrink-0 rounded-[18px] text-[23px]" />
        <div className="min-w-0 max-md:flex-1">
          <div className="flex items-center gap-1.5 max-md:justify-between">
            <h1 className="text-[26px] sm:text-[30px] leading-tight tracking-[-0.035em] md:truncate max-md:text-[22px] max-md:leading-[1.2] max-md:line-clamp-2 max-md:text-balance">{crm.name}</h1>
            {others.length > 1 && <CrmSwitcher current={crm.id} crms={others} />}
          </div>
          <div className="mt-1 max-md:mt-2 flex flex-wrap items-center gap-2 text-[14px]">
            <StatusChip crm={crm} />
            <span className="inline-flex items-center h-6 px-2.5 rounded-full text-[14px] font-medium bg-[#d9e3ff] text-[#1c36b0]">{plan(crm.plan).name}</span>
            <a href={`https://${host}`} target="_blank" rel="noreferrer" className="text-muted hover:text-ink hover:underline break-all max-md:hidden">{host}</a>
          </div>
        </div>
        </div>
        {/* Its own full line on phones. A long address breaks before ".beyoncrm.app", never in the middle of a word. */}
        <a href={`https://${host}`} target="_blank" rel="noreferrer" className="md:hidden w-full -my-1 min-h-11 flex items-center gap-2.5 border-t border-line pt-2 text-[14.5px] leading-snug text-ink-2"><Globe aria-hidden className="size-[17px] shrink-0 text-home-link" /><span className="min-w-0 [overflow-wrap:anywhere]">{host.endsWith(PLATFORM_DOMAIN) ? <>{host.slice(0, -PLATFORM_DOMAIN.length - 1)}<wbr />.{PLATFORM_DOMAIN}</> : host}</span></a>
        <div className="sm:ml-auto flex gap-2 max-md:w-full max-md:gap-2.5 max-md:[&>a]:flex-1 max-md:[&>a]:justify-center max-md:[&>a]:h-[52px] max-md:[&>a]:rounded-[18px] max-md:[&>a:last-child]:order-first">
          <Link href={`/build/${crm.id}`} className={`${pill} bg-white max-md:bg-[#eaf0ff] text-ink hover:bg-[#f3f6ff]`}><Blocks className="size-[18px]" /> Edit</Link>
          <Link href={`/s/${crm.slug}`} target="_blank" className={`${pill} bg-home text-white hover:bg-home-hover`}>Open CRM <ExternalLink className="size-[17px]" /></Link>
        </div>
      </div>
      </CrmHead>
      <CrmTabs id={crm.id} studio={codeStudioOn() || (totalumEnabled() && !!(crm.studio?.length || crm.totalum))} />
      <div className="mt-4 max-md:mt-0">{children}</div>
    </div>
  );
}
