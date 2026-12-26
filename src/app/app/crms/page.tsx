import { Boxes, Search } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { countRecords, createProblem, crmHref, crmsFor } from "@/lib/crm";
import { Empty, LinkButton, Notice, PageHeader } from "@/components/ui";
import { CrmCard } from "@/components/crm-card";

export const metadata = { title: "My CRMs" };

export default async function AllCrms({ searchParams }: { searchParams: Promise<{ q?: string; notice?: string }> }) {
  const user = await requireUser("/app/crms");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().toLowerCase();
  // Only our own sentence is shown, never text from the address bar.
  const problem = sp.notice ? createProblem(user) : null;
  const all = [...crmsFor(user)].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const crms = q ? all.filter((c) => `${c.name} ${c.slug} ${c.description}`.toLowerCase().includes(q)) : all;
  return (
    <div className="page-w pt-5 pb-16">
      <PageHeader title="My CRMs"
        description={q ? `${crms.length} of ${all.length} match “${q}”` : "Each one has its own link, team, plan and settings."} />
      {(all.length > 4 || q) && (
        <form role="search" className="relative mb-5 max-w-[520px]">
          <Search className="absolute left-4 top-[13px] size-[18px] text-home-link pointer-events-none" />
          <input key={q} name="q" type="search" defaultValue={sp.q} placeholder="Search your CRMs by name" aria-label="Search your CRMs by name" className="w-full h-11 rounded-full bg-white border border-transparent hover:border-[#b9c8ff] pl-11 pr-4 text-[15px] placeholder:text-faint outline-none focus:border-home-link focus:ring-4 focus:ring-home-link/15" />
        </form>
      )}
      {problem && <div className="mb-5"><Notice tone="amber">{problem}</Notice></div>}
      {crms.length === 0 ? (
        q
          ? <Empty icon={<Boxes className="size-5" />} title="No matches" body="Try another name, or clear the search." action={<LinkButton href="/app/crms" variant="secondary">Clear search</LinkButton>} />
          : <Empty icon={<Boxes className="size-5" />} title="Build your first CRM" body="Describe your business or start from a template. You can change everything later." action={<LinkButton href="/build">Start building</LinkButton>} />
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {crms.map((c) => <CrmCard key={c.id} crm={c} records={countRecords(c.id)} href={crmHref(c, user)} manage={crmHref(c, user).startsWith("/app/")} canDelete={user.superAdmin || c.ownerId === user.id} />)}
        </div>
      )}
    </div>
  );
}
