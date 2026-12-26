"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState, useTransition } from "react";
import clsx from "clsx";
import { Bookmark, Columns3, Download, List, Loader2, Plus, Search, SlidersHorizontal, Trash2, Upload } from "lucide-react";
import { confirmDialog } from "../confirm-dialog";
import { Sheet } from "../sheet";
import type { FilterDef } from "./filter-bar";
import type { ViewItem } from "./views-menu";

type S = { error?: string; ok?: string } | undefined;

/** The top of a list on phones and tablets: search, and one Filter button for everything else. */
export function ListBar({ title, count, href, params, q, noun, views, view, filters, sorts, saved, current, canShare, save, remove, newHref, newLabel, importHref, exportHref }: {
  title: string; count: string; href: string; params: Record<string, string>; q: string; noun: string;
  views?: { board: string; list: string }; view: "kanban" | "table";
  filters: FilterDef[]; sorts: { value: string; label: string }[];
  saved: ViewItem[]; current: string; canShare: boolean; save: (s: S, fd: FormData) => Promise<S>; remove: (id: string) => Promise<void>;
  newHref?: string; newLabel: string; importHref?: string; exportHref?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const applied = () => ({ ...Object.fromEntries(filters.map((f) => [f.key, f.value ?? ""])), _sort: params.sort ? `${params.sort}:${params.dir ?? "asc"}` : "" }) as Record<string, string>;
  const [draft, setDraft] = useState(applied);
  const [naming, setNaming] = useState(false);
  const [state, run, saving] = useActionState(save, undefined);
  useEffect(() => { if (state?.ok) setNaming(false); }, [state]);
  const active = filters.filter((f) => f.value).length, view0 = saved.find((v) => v.query === current);

  const go = (d: Record<string, string>) => {
    const p = new URLSearchParams();
    const [sort, dir] = (d._sort ?? "").split(":");
    const change: Record<string, string | undefined> = { ...Object.fromEntries(filters.map((f) => [`f_${f.key}`, d[f.key] || undefined])), sort: sort || undefined, dir: dir === "desc" ? "desc" : undefined, page: undefined };
    for (const [k, v] of Object.entries({ ...params, ...change })) if (v) p.set(k, v);
    const s = p.toString();
    setOpen(false);
    start(() => router.push(s ? `${href}?${s}` : href));
  };
  const set = (k: string, v: string) => setDraft((x) => ({ ...x, [k]: v }));
  const seg = (on: boolean) => clsx("h-10 px-3 tab:px-4 rounded-full inline-flex items-center gap-2 text-[15px]", on ? "bg-[var(--crm)] text-[var(--crm-ink)] font-medium" : "text-ink-2");

  return (
    <div className="mb-3.5">
      <div className="flex items-center gap-2.5">
        <h1 className="min-w-0 flex-1 flex items-baseline gap-2 text-[29px] leading-tight tracking-[-0.04em]"><span className="truncate">{title}</span><span className="shrink-0 text-[17px] tracking-normal text-muted">{count}</span></h1>
        {views && (
          <div className="shrink-0 flex rounded-full bg-white p-1" role="group" aria-label="Show as">
            <Link href={views.list} aria-current={view === "table" ? "true" : undefined} aria-label="List" className={seg(view === "table")}><List className="size-[19px]" /><span className="hidden tab:inline">List</span></Link>
            <Link href={views.board} aria-current={view === "kanban" ? "true" : undefined} aria-label="Board" className={seg(view === "kanban")}><Columns3 className="size-[19px]" /><span className="hidden tab:inline">Board</span></Link>
          </div>
        )}
        {newHref && <Link href={newHref} className="max-md:hidden shrink-0 h-12 px-5 rounded-full bg-[var(--crm)] text-[var(--crm-ink)] text-[15.5px] font-medium inline-flex items-center gap-2"><Plus className="size-[19px]" /> {newLabel}</Link>}
      </div>
      <div className="mt-3 flex gap-2.5">
        <form action={href} role="search" className="relative flex-1 min-w-0">
          {Object.entries(params).filter(([k]) => k !== "q" && k !== "page").map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
          <Search aria-hidden className="size-[19px] absolute left-4 top-[14.5px] text-[var(--crm-text)]" />
          <input name="q" type="search" enterKeyHint="search" key={q} defaultValue={q} aria-label={`Search ${noun}`} placeholder={`Search ${noun}`} className="w-full h-12 rounded-full bg-white pl-[46px] pr-4 text-[16px] placeholder:text-muted outline-none border border-transparent focus:border-[var(--crm)]" />
        </form>
        <button type="button" onClick={() => { setDraft(applied()); setOpen(true); }} aria-haspopup="dialog" className="shrink-0 h-12 px-[18px] rounded-full bg-white text-[15.5px] font-medium inline-flex items-center gap-2">
          {pending ? <Loader2 className="size-[19px] animate-spin" /> : <SlidersHorizontal className="size-[19px] text-[var(--crm-text)]" />} Filter
          {active > 0 && <span className="min-w-6 h-6 -mr-1.5 px-1.5 rounded-full bg-[var(--crm)] text-[var(--crm-ink)] text-[13.5px] grid place-items-center tabular-nums">{active}</span>}
        </button>
      </div>

      <Sheet open={open} onClose={() => setOpen(false)} title="Filter" action={(active > 0 || params.sort) && <button type="button" onClick={() => go({})} className="h-11 px-2 text-[15.5px] font-medium text-[var(--crm-text)]">Clear</button>}>
        {saved.length > 0 && (
          <Group label="Saved views">
            {saved.map((v) => <button key={v.id} type="button" aria-pressed={v === view0} onClick={() => { setOpen(false); start(() => router.push(v.query ? `${href}?${v.query}` : href)); }} className={clsx("pick", v === view0 && "is-on")}>{v.shared ? "Team: " : ""}{v.name}</button>)}
          </Group>
        )}
        {filters.map((f) => f.options.length <= 8 ? (
          <Group key={f.key} label={f.label}>
            {[{ value: "", label: "Any" }, ...f.options].map((o) => <button key={o.value} type="button" aria-pressed={draft[f.key] === o.value} onClick={() => set(f.key, o.value)} className={clsx("pick", draft[f.key] === o.value && "is-on")}>{o.label}</button>)}
          </Group>
        ) : (
          <label key={f.key} className="block mt-5"><span className="block mb-2 text-[14.5px] text-muted">{f.label}</span>
            <select value={draft[f.key]} onChange={(e) => set(f.key, e.target.value)} className="field !h-12"><option value="">Any</option>{f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
        ))}
        <label className="block mt-5"><span className="block mb-2 text-[14.5px] text-muted">Sort by</span>
          <select value={draft._sort} onChange={(e) => set("_sort", e.target.value)} className="field !h-12"><option value="">Newest first</option>{sorts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>

        {naming ? (
          <form action={run} className="mt-5 rounded-[20px] bg-paper p-4 space-y-3">
            <input type="hidden" name="query" value={current} />
            <label className="block"><span className="block mb-2 text-[14.5px] text-muted">Name of this view</span><input name="name" autoFocus required maxLength={40} placeholder="e.g. Hot leads this month" className="field !h-12" /></label>
            {canShare && <label className="flex items-center gap-2.5 min-h-11 text-[15.5px]"><input type="checkbox" name="shared" className="size-5 accent-[var(--crm)]" /> Share with the whole team</label>}
            {state?.error && <p role="alert" className="text-[14.5px] text-coral">{state.error}</p>}
            <button type="submit" disabled={saving} className="app-btn">{saving && <Loader2 className="size-4 animate-spin" />} Save view</button>
          </form>
        ) : (
          <div className="mt-4 flex flex-wrap gap-x-5 text-[15.5px] font-medium">
            {current && !view0 && <button type="button" onClick={() => setNaming(true)} className="sheet-link"><Bookmark /> Save view</button>}
            {view0?.canDelete && (
              <button type="button" className="sheet-link" onClick={async () => {
                setOpen(false);
                if (await confirmDialog({ title: `Delete the view “${view0.name}”?`, body: view0.shared ? "It's shared, so it disappears for the whole team. The records themselves aren't touched." : "Only the saved search and filters go. The records themselves aren't touched.", confirmLabel: "Delete view" })) start(async () => { await remove(view0.id); router.push(href); });
              }}><Trash2 /> Delete view</button>
            )}
            {importHref && <Link href={importHref} onClick={() => setOpen(false)} className="sheet-link"><Upload /> Import</Link>}
            {exportHref && <a href={exportHref} className="sheet-link"><Download /> Export</a>}
          </div>
        )}
        <div className="sheet-foot"><button type="button" onClick={() => go(draft)} className="app-btn">Show {noun}</button></div>
      </Sheet>
    </div>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return <div role="group" aria-label={label} className="mt-5 first:mt-1"><div className="mb-2 text-[14.5px] text-muted">{label}</div><div className="flex flex-wrap gap-2">{children}</div></div>;
}
