import { requireCrmOwner } from "@/lib/auth";
import { userLocale } from "@/lib/crm";
import { formatDateTime } from "@/lib/format";
import { read } from "@/lib/db";
import { actionLabel } from "@/lib/action-label";
import { Empty } from "@/components/ui";
import { ScrollText } from "lucide-react";

export const metadata = { title: "Activity" };

export default async function Audit({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { crm, user } = await requireCrmOwner(id);
  const loc = userLocale(user);
  const events = read().audit.filter((a) => a.crmId === crm.id).slice(-300).reverse();
  if (!events.length) return <Empty icon={<ScrollText className="size-5" />} title="No activity yet" body="Every sign-in, edit, export and publish will be listed here." />;
  return (
    <div className="card overflow-hidden">
      <div className="px-5 sm:px-6 pt-5 pb-4"><h2 className="text-[17px]">Activity</h2><p className="text-[14.5px] text-muted mt-0.5">Who did what in this CRM, newest first. The last 300 entries.</p></div>
      <div className="overflow-x-auto">
        <table className="phone-cards w-full text-[14.5px] min-w-[760px]">
          <thead className="text-left text-[13.5px] text-muted"><tr>{["What", "Who", "When"].map((h) => <th key={h} className="px-5 sm:px-6 py-2.5 font-normal">{h}</th>)}</tr></thead>
          <tbody>
            {events.map((e) => (
              <tr key={e.id} className="border-t border-line align-top">
                <td className="px-5 sm:px-6 py-3 max-md:!block" title={e.action}><span className="block font-medium max-md:text-[16px]">{actionLabel(e.action)}</span>{e.target && <span className="block text-[13.5px] text-muted truncate max-w-[420px]">{e.target}</span>}</td>
                <td data-l="Who" className="px-5 sm:px-6 py-3"><span className="min-w-0 break-words"><span className="block">{e.actor}</span>{e.ip && <span className="block text-[13.5px] text-muted">From {e.ip}</span>}</span></td>
                <td data-l="When" className="px-5 sm:px-6 py-3 whitespace-nowrap tabular-nums text-muted">{formatDateTime(e.at, loc)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
