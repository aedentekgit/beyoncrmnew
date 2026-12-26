import Link from "next/link";
import { Search } from "lucide-react";
import { display, listRecords, liveSchema, recordTitle, visibleFields } from "@/lib/crm";
import { runtimeAccess } from "@/lib/runtime";
import { Blocked, RuntimeShell } from "@/components/runtime-shell";
import { Empty } from "@/components/ui";
import { Icon } from "@/components/icon";

export const metadata = { title: "Search" };

const PER_MODULE = 20;

/** Search across every module the person can see. Encrypted and hidden fields are never searched. */
export default async function SearchPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ q?: string }> }) {
  const { slug } = await params;
  const q = ((await searchParams).q ?? "").trim();
  const a = await runtimeAccess(slug, `/search${q ? `?q=${encodeURIComponent(q)}` : ""}`);
  if (!a.ok) return <Blocked reason={a.reason} name={a.crm?.name} />;
  const { crm, base, role } = a;
  const ql = q.toLowerCase();

  const groups = ql.length < 2 ? [] : liveSchema(crm).modules.map((mod) => {
    const fields = visibleFields(mod, role).filter((f) => !f.sensitive);
    const hits = listRecords(crm.id, mod.key).flatMap((r) => {
      const match = fields.find((f) => display(crm, mod, r, f.key).toLowerCase().includes(ql));
      return match ? [{ r, match, text: display(crm, mod, r, match.key) }] : [];
    });
    return { mod, total: hits.length, hits: hits.slice(0, PER_MODULE) };
  }).filter((g) => g.total > 0);
  const total = groups.reduce((n, g) => n + g.total, 0);

  return (
    <RuntimeShell a={a} active="__search">
      <div>
        <h1 className="text-[30px] leading-tight tracking-[-0.035em] mb-5">Search</h1>
        <form action={`${base}/search`} role="search" className="relative mb-5">
          <Search className="size-5 absolute left-5 top-[17px] text-[var(--crm-text)]" />
          <input name="q" type="search" defaultValue={q} autoFocus placeholder={`Search all of ${crm.name}`} aria-label="Search" className="w-full h-[54px] rounded-full bg-white pl-[52px] pr-5 text-[16px] outline-none border border-transparent focus:border-[var(--crm)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--crm)_16%,transparent)]" />
        </form>
        {ql.length < 2 ? (
          <p className="text-[15px] text-muted">Type at least 2 characters to search every module at once.</p>
        ) : total === 0 ? (
          <Empty icon={<Search className="size-5" />} title="No matches" body={`Nothing in ${crm.name} matches “${q}”. Encrypted fields aren't searched.`} />
        ) : (
          <div className="space-y-4">
            <p className="text-[15px] text-muted">{total} result{total === 1 ? "" : "s"} for “{q}”</p>
            {groups.map(({ mod, hits, total: n }) => (
              <section key={mod.key} className="card overflow-hidden">
                <div className="px-5 sm:px-6 pt-5 pb-2 flex items-center gap-2 font-semibold text-[17px]">
                  <Icon name={mod.icon} className="size-4" style={{ color: crm.color }} /> {mod.name}
                  <span className="text-faint font-normal text-[15px]">{n}</span>
                  {n > hits.length && <Link href={`${base}/m/${mod.key}?view=table&q=${encodeURIComponent(q)}`} className="ml-auto text-[14px] font-normal text-[var(--crm-text)] hover:underline">See all {n}</Link>}
                </div>
                <ul className="divide-y divide-line">
                  {hits.map(({ r, match, text }) => (
                    <li key={r.id}>
                      <Link href={`${base}/m/${mod.key}/${r.id}`} className="px-5 sm:px-6 py-3.5 text-[15px] flex items-baseline gap-3 hover:bg-paper">
                        <span className="font-medium truncate">{recordTitle(crm, mod, r)}</span>
                        {match.key !== mod.fields[0]?.key && <span className="text-[14px] text-muted truncate">{match.label}: <Highlight text={text} q={q} /></span>}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
    </RuntimeShell>
  );
}

function Highlight({ text, q }: { text: string; q: string }) {
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return <>{text}</>;
  return <>{text.slice(0, i)}<mark className="bg-amber-soft text-ink rounded px-0.5">{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>;
}
