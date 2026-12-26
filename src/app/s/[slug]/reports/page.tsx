import Link from "next/link";
import clsx from "clsx";
import { BarChart3 } from "lucide-react";
import { canSee, crmLocale, liveSchema, listRecords, money } from "@/lib/crm";
import { todayIn } from "@/lib/format";
import { read } from "@/lib/db";
import { runtimeAccess } from "@/lib/runtime";
import { RANGES, byOption, createdSince, lastMonths, perMonth, rangeOf, taskStats, tasksByAssignee } from "@/lib/reports-core";
import { buttonClass } from "@/components/ui";
import { Download } from "lucide-react";
import { Blocked, RuntimeShell } from "@/components/runtime-shell";
import { Icon } from "@/components/icon";

export const metadata = { title: "Reports" };

function Bar({ pct, color }: { pct: number; color: string }) {
  return <div className="h-3 rounded-full bg-brand-soft overflow-hidden"><div className="h-full rounded-full" style={{ width: `${pct > 0 ? Math.max(pct, 2) : 0}%`, background: color }} /></div>;
}

export default async function Reports({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ m?: string; range?: string }> }) {
  const { slug } = await params;
  const { m, range: r } = await searchParams;
  const range = rangeOf(r);
  const R = RANGES[range];
  const MONTHS = R.months;
  const a = await runtimeAccess(slug, "/reports");
  if (!a.ok) return <Blocked reason={a.reason} name={a.crm?.name} />;
  const { crm, base, role } = a;
  const mods = liveSchema(crm).modules;
  const mod = mods.find((x) => x.key === m) ?? mods[0];
  const loc = crmLocale(crm);
  const today = todayIn(loc.timeZone);
  const since = new Date(Date.now() - R.days * 864e5).toISOString();
  const db = read();
  const acts = db.activities[crm.id] ?? [];
  const names = new Map(db.users.map((u) => [u.email.toLowerCase(), u.name]));

  const all = mods.flatMap((x) => listRecords(crm.id, x.key));
  const tasks = taskStats(acts, today, since);
  const kpis: [string, string | number, string?][] = [
    ["Records", all.length],
    [`Added · ${R.label.toLowerCase()}`, createdSince(all, since)],
    ["Open tasks", tasks.open, tasks.overdue ? `${tasks.overdue} overdue` : undefined],
    [`Tasks done · ${R.label.toLowerCase()}`, tasks.doneRecently, `${tasks.rate}% of all tasks done`],
  ];

  const recs = mod ? listRecords(crm.id, mod.key) : [];
  const months = perMonth(recs, lastMonths(MONTHS));
  const peak = Math.max(1, ...months.map((x) => x.n));
  const monthLabel = (ym: string) => new Date(`${ym}-01T00:00:00Z`).toLocaleString("en", { month: "short", timeZone: "UTC" });
  // Only fields this person may see are reported on.
  const valueKey = mod?.fields.find((f) => f.key === mod.valueField && canSee(f, role))?.key;
  const choices = (mod?.fields ?? []).filter((f) => f.type === "select" && f.options?.length && canSee(f, role) && !f.sensitive);
  const people = tasksByAssignee(acts.filter((t) => !mod || t.module === mod.key), today).slice(0, 8);

  return (
    <RuntimeShell a={a} active="__reports">
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[30px] leading-tight tracking-[-0.035em]">Reports</h1>
          <div className="ml-auto flex flex-wrap items-center gap-2 max-md:contents">
            <nav aria-label="Period" className="flex rounded-full bg-white p-1 overflow-x-auto [scrollbar-width:none] max-md:order-3 max-md:w-full max-md:[&>a]:flex-1 max-md:[&>a]:h-11 max-md:[&>a]:px-1 tab:[&>a]:h-11">
              {(Object.keys(RANGES) as (keyof typeof RANGES)[]).map((k) => (
                <Link key={k} href={`${base}/reports?${new URLSearchParams({ ...(mod ? { m: mod.key } : {}), range: k })}`} aria-current={k === range ? "page" : undefined}
                  className={clsx("h-9 px-4 rounded-full grid place-items-center whitespace-nowrap text-[14.5px]", k === range ? "bg-[var(--crm)] text-[var(--crm-ink)] font-medium" : "text-ink-2 hover:bg-paper")}>
                  {RANGES[k].label.replace("Last ", "")}
                </Link>
              ))}
            </nav>
            {mod && <a href={`${base}/reports/csv?${new URLSearchParams({ m: mod.key, range })}`} className={buttonClass("secondary", "md", "!h-11 !border-transparent max-md:ml-auto")}><Download className="size-3.5" /> Export CSV</a>}
          </div>
        </div>

        <div className="mt-5 rounded-[24px] bg-white p-5 sm:p-6 grid grid-cols-2 lg:grid-cols-4 gap-y-5">
          {kpis.map(([label, v, sub]) => (
            <div key={label} className="min-w-0 pr-3">
              <div className="text-[15px] text-muted">{label}</div>
              <div className="text-[28px] leading-tight font-medium tracking-[-0.035em] mt-0.5 tabular-nums break-words">{v}</div>
              {sub && <div className="text-[13.5px] text-faint mt-0.5">{sub}</div>}
            </div>
          ))}
        </div>

        {mods.length > 1 && (
          <nav aria-label="Module" className="mt-6 flex flex-wrap gap-1.5 max-md:mt-3 max-md:flex-nowrap max-md:overflow-x-auto max-md:-mx-4 max-md:px-4 max-md:[&>a]:shrink-0 [scrollbar-width:none]">
            {mods.map((x) => (
              <Link key={x.key} href={`${base}/reports?${new URLSearchParams({ m: x.key, range })}`} aria-current={x.key === mod?.key ? "page" : undefined}
                className={clsx("h-11 px-4 rounded-full text-[15px] inline-flex items-center gap-2 transition-colors", x.key === mod?.key ? "bg-ink text-white font-medium" : "bg-white text-ink-2 hover:text-ink")}>
                <Icon name={x.icon} className="size-[17px]" /> {x.name}
              </Link>
            ))}
          </nav>
        )}

        {mod ? (
          <div className="mt-4 grid grid-cols-[minmax(0,1fr)] lg:grid-cols-2 gap-4">
            <div className="card p-6">
              <div className="font-semibold text-[17px] tracking-[-0.015em]">New {mod.name.toLowerCase()} per month</div>
              <div className="text-[15px] text-muted">Last {MONTHS} months, {recs.length} in total</div>
              <div className="mt-6 h-40 flex items-end gap-3" role="img" aria-label={months.map((x) => `${monthLabel(x.month)}: ${x.n}`).join(", ")}>
                {months.map((x) => (
                  <div key={x.month} className="flex-1 h-full flex flex-col justify-end items-center gap-1.5">
                    <span className="text-[13.5px] text-muted tabular-nums">{x.n}</span>
                    <div className="w-full max-w-16 rounded-[10px]" style={{ height: `${x.n ? Math.max((x.n / peak) * 100, 4) : 1}%`, background: x.n ? crm.color : "var(--color-line, #e5e7eb)" }} />
                    <span className="text-[13.5px] text-faint">{monthLabel(x.month)}</span>
                  </div>
                ))}
              </div>
            </div>

            {choices.length === 0 ? (
              <div className="card p-6 text-[15px] text-muted grid place-items-center text-center">This module has no choice fields to break down yet.</div>
            ) : choices.slice(0, 3).map((f) => {
              const rows = byOption(recs, f.key, f.options!, f.key === mod.pipelineField ? valueKey : undefined);
              const total = rows.reduce((s, r) => s + r.n, 0);
              return (
                <div key={f.key} className="card p-6">
                  <div className="font-semibold text-[17px] tracking-[-0.015em]">{mod.name} by {f.label.toLowerCase()}</div>
                  <div className="text-[15px] text-muted">{f.key === mod.pipelineField && valueKey ? "Count and value per stage" : "Count per option"}</div>
                  <div className="mt-5 space-y-3">
                    {rows.map((r) => (
                      <div key={r.option || "__empty"}>
                        <div className="flex justify-between text-[14px] mb-1">
                          <span className={r.option ? "text-ink-2" : "text-faint"}>{r.option || "(empty)"}</span>
                          <span className="tabular-nums">{r.n}{r.sum != null && r.n > 0 && <span className="text-muted">, {money(crm, r.sum)}</span>}</span>
                        </div>
                        <Bar pct={total ? (r.n / total) * 100 : 0} color={crm.color} />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}

            <div className="card p-6 lg:col-span-2">
              <div className="font-semibold text-[17px] tracking-[-0.015em]">Tasks by person</div>
              <div className="text-[15px] text-muted">On {mod.name.toLowerCase()}</div>
              {people.length === 0 ? <p className="text-[15px] text-muted mt-4">No tasks on {mod.name.toLowerCase()} yet.</p> : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-[15px]">
                    <thead><tr className="text-left text-[14px] text-muted"><th className="font-medium py-2">Person</th><th className="font-medium py-2 text-right">Open</th><th className="font-medium py-2 text-right">Overdue</th><th className="font-medium py-2 text-right">Done</th></tr></thead>
                    <tbody className="divide-y divide-line">
                      {people.map((p) => (
                        <tr key={p.who || "__none"}>
                          <td className="py-2.5">{p.who ? names.get(p.who) ?? p.who : <span className="text-faint">Unassigned</span>}</td>
                          <td className="py-2.5 text-right tabular-nums">{p.open}</td>
                          <td className={clsx("py-2.5 text-right tabular-nums", p.overdue ? "text-[#a3261c] font-medium" : "text-faint")}>{p.overdue}</td>
                          <td className="py-2.5 text-right tabular-nums text-muted">{p.done}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-5 card p-10 text-center text-[15px] text-muted"><BarChart3 className="size-5 mx-auto mb-2" /> Publish a module to see reports.</div>
        )}
      </div>
    </RuntimeShell>
  );
}
