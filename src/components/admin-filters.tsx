"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import clsx from "clsx";
import { ArrowDownUp, Loader2, Search, X } from "lucide-react";

export type FilterField =
  | { kind: "select"; name: string; label: string; options: { value: string; label: string }[] }
  | { kind: "dates"; from: string; to: string; label: string };

/**
 * One filter bar for every admin list: search, dropdown filters, a date range and sort.
 * Dropdowns and dates apply as soon as they change; search applies on Enter or the button.
 * Everything lives in the URL, so a filtered list can be bookmarked or shared, and paging resets.
 */
export function AdminFilters({ path, values, search, fields, sort, keep = [] }: {
  path: string;
  values: Record<string, string | undefined>;
  search: string;
  fields: FilterField[];
  sort?: { value: string; label: string }[];
  /** Other URL values to hold on to while filtering, e.g. the open status tab. */
  keep?: string[];
}) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [pending, start] = useTransition();

  // The URL is the truth: after Clear or Back the boxes follow it, without losing keyboard focus.
  const now = JSON.stringify(values);
  useEffect(() => {
    for (const el of form.current?.elements ?? []) {
      const f = el as HTMLInputElement | HTMLSelectElement;
      if (f.name) f.value = (JSON.parse(now) as Record<string, string>)[f.name] ?? (f.name === "sort" && f instanceof HTMLSelectElement ? f.options[0].value : "");
    }
  }, [now]);

  const go = (p: URLSearchParams) => {
    for (const k of [...keep, "size"]) if (values[k]) p.set(k, values[k]);
    const s = p.toString();
    start(() => router.push(s ? `${path}?${s}` : path));
  };
  const apply = () => {
    const p = new URLSearchParams();
    for (const [k, v] of new FormData(form.current!).entries()) if (typeof v === "string" && v.trim()) p.set(k, v.trim());
    go(p);
  };

  const keys = fields.flatMap((f) => (f.kind === "select" ? [f.name] : [f.from, f.to]));
  const active = keys.filter((k) => values[k]).length + (values.q ? 1 : 0);
  const control = "h-10 w-full rounded-[10px] border border-[#d6dbe6] bg-white px-3 text-[14px] text-[#1f2a44] focus:outline-none focus:border-[#3355ff] focus:ring-4 focus:ring-[#3355ff]/12";
  const on = "border-[#3355ff] bg-[#f5f7ff]";
  const label = "block text-[12px] font-medium text-[#5b647a] mb-1.5";

  return (
    <form ref={form} onSubmit={(e) => { e.preventDefault(); apply(); }}
      onChange={(e) => {
        // Dropdowns and dates apply at once; the search box waits for Enter or the button.
        const t = e.target as unknown as HTMLInputElement;
        if (t.tagName !== "INPUT" || t.type === "date") apply();
      }}
      className="mb-5 rounded-2xl bg-white border border-[#e3e7ef] shadow-[0_1px_2px_rgba(15,23,48,.04)]">
      {/* Search and sort */}
      <div className="flex flex-wrap gap-3 p-4">
        <div className="flex flex-1 basis-[320px] gap-2">
          <label className="relative flex-1 min-w-0">
            <span className="sr-only">Search</span>
            <Search className="size-4 absolute left-3 top-3 text-[#667085]" />
            <input name="q" type="search" defaultValue={values.q} placeholder={search} className={clsx(control, "!pl-9", values.q && on)} />
          </label>
          <button className="h-10 px-4 shrink-0 rounded-[10px] bg-[#0f1730] text-white text-[14px] font-medium hover:bg-[#1c2850] cursor-pointer inline-flex items-center gap-2">
            {pending && <Loader2 className="size-4 animate-spin" />} Search
          </button>
        </div>
        {sort && (
          <label className="relative flex-1 sm:flex-none basis-[210px]">
            <span className="sr-only">Sort by</span>
            <ArrowDownUp className="size-4 absolute left-3 top-3 text-[#667085] pointer-events-none" />
            <select name="sort" defaultValue={values.sort ?? sort[0].value} title="Sort by" className={clsx(control, "!pl-9 cursor-pointer")}>
              {sort.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>
        )}
      </div>
      {/* Filters share the row evenly, so they always line up with its edges. */}
      <div className="flex flex-wrap items-end gap-3 px-4 pt-3.5 pb-4 border-t border-[#eef1f6]">
        {fields.map((f) => f.kind === "select" ? (
          <label key={f.name} className="flex-1 basis-[150px] min-w-0">
            <span className={label}>{f.label}</span>
            <select name={f.name} defaultValue={values[f.name] ?? ""} className={clsx(control, "cursor-pointer", values[f.name] && on)}>
              {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>
        ) : (
          <fieldset key={f.from} className="flex-[2] basis-[300px] min-w-0">
            <legend className={label}>{f.label}</legend>
            <div className="flex items-center gap-2">
              <input type="date" name={f.from} defaultValue={values[f.from]} aria-label={`${f.label} from`} className={clsx(control, "min-w-0", values[f.from] && on)} />
              <span className="text-[#667085] text-[13px]">to</span>
              <input type="date" name={f.to} defaultValue={values[f.to]} aria-label={`${f.label} to`} className={clsx(control, "min-w-0", values[f.to] && on)} />
            </div>
          </fieldset>
        ))}
        {active > 0 && (
          <button type="button" onClick={() => go(new URLSearchParams())}
            className="h-10 px-3 rounded-[10px] text-[14px] font-medium text-[#3355ff] hover:bg-[#eef1ff] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer">
            <X className="size-4" /> Clear {active > 1 ? `${active} filters` : "filter"}
          </button>
        )}
      </div>
    </form>
  );
}
