"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import clsx from "clsx";
import { ChevronDown, Loader2, Search, SlidersHorizontal, X } from "lucide-react";

export type FilterField =
  | { kind: "select"; name: string; label: string; options: { value: string; label: string }[] }
  | { kind: "dates"; from: string; to: string; label: string };

/**
 * One filter bar for every admin list: search, dropdown filters, a date range and sort.
 * Dropdowns and dates apply as soon as they change; search applies after a short pause in typing, or on Enter.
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
  const panel = useRef<HTMLDialogElement>(null);
  const typing = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [pending, start] = useTransition();
  useEffect(() => () => clearTimeout(typing.current), []);

  // The URL is the truth: after Clear or Back the boxes follow it, without losing keyboard focus.
  const now = JSON.stringify(values);
  useEffect(() => {
    for (const el of form.current?.elements ?? []) {
      const f = el as HTMLInputElement | HTMLSelectElement;
      // Leave the search box alone while someone is still typing in it.
      if (f.name === "q" && document.activeElement === f && (typing.current || f.value.trim() === (JSON.parse(now).q ?? ""))) continue;
      if (f.name) f.value = (JSON.parse(now) as Record<string, string>)[f.name] ?? (f.name === "sort" && f instanceof HTMLSelectElement ? f.options[0].value : "");
    }
  }, [now]);

  const go = (p: URLSearchParams, replace = false) => {
    clearTimeout(typing.current);
    typing.current = undefined;
    for (const k of [...keep, "size"]) if (values[k]) p.set(k, values[k]);
    const s = p.toString();
    start(() => router[replace ? "replace" : "push"](s ? `${path}?${s}` : path, { scroll: false }));
  };
  const apply = (replace = false) => {
    const p = new URLSearchParams();
    for (const [k, v] of new FormData(form.current!).entries()) if (typeof v === "string" && v.trim()) p.set(k, v.trim());
    go(p, replace);
  };

  const keys = fields.flatMap((f) => (f.kind === "select" ? [f.name] : [f.from, f.to]));
  const active = keys.filter((k) => values[k]).length + (values.q ? 1 : 0);
  const pill = "h-11 rounded-full border bg-white px-4 text-[14px] text-[#10193f] cursor-pointer outline-none focus-visible:border-home-link focus-visible:ring-4 focus-visible:ring-home-link/15";
  const off = "border-transparent hover:border-[#b9c8ff]";
  const on = "border-home-link !bg-[#f0f4ff] text-[#1c36b0] font-medium";

  return (
    <form ref={form} onSubmit={(e) => { e.preventDefault(); apply(); }}
      onChange={(e) => {
        const t = e.target as unknown as HTMLInputElement;
        if (t.name !== "q") return apply();
        // One step in the Back history for a whole search, not one for every pause.
        clearTimeout(typing.current);
        typing.current = setTimeout(() => apply(!!values.q), 350);
      }}
      className="adm-filters mb-4 flex flex-wrap items-center gap-2">
      <label className="relative flex-1 basis-[260px] max-md:basis-[180px] min-w-0">
        <span className="sr-only">{search}</span>
        {pending ? <Loader2 className="size-[18px] absolute left-4 top-[13px] animate-spin text-home-link" /> : <Search className="size-[18px] absolute left-4 top-[13px] text-home-link" />}
        <input name="q" type="search" enterKeyHint="search" defaultValue={values.q} placeholder={search} className={clsx(pill, "w-full !pl-11 !cursor-text placeholder:text-[#5c6792]", values.q ? on : off)} />
      </label>
      <button type="button" onClick={() => panel.current?.showModal()} aria-haspopup="dialog" className="md:hidden h-11 px-4 rounded-full bg-white text-[15px] font-medium inline-flex items-center gap-2">
        <SlidersHorizontal className="size-[18px] text-home-link" /> Filter{keys.some((k) => values[k]) && <span className="min-w-6 h-6 px-1.5 rounded-full bg-home text-white text-[13.5px] grid place-items-center">{keys.filter((k) => values[k]).length}</span>}
      </button>
      {/* On phones the choices slide up from the bottom; with more room they sit in the bar. Either way they belong to this form. */}
      <dialog ref={panel} aria-label="Filter" onClick={(e) => { if (e.target === panel.current) panel.current?.close(); }} className="phone-filters">
      <div className="md:hidden flex items-center justify-between mb-1"><h2 className="text-[20px] tracking-[-0.02em]">Filter</h2><button type="button" onClick={() => panel.current?.close()} aria-label="Close" className="size-11 -mr-2 grid place-items-center rounded-full"><X className="size-5" /></button></div>
      {fields.map((f) => f.kind === "select" ? (
        <select key={f.name} name={f.name} aria-label={f.label} defaultValue={values[f.name] ?? ""} className={clsx(pill, "max-w-[220px]", values[f.name] ? on : off)}>
          {f.options.map((o) => <option key={o.value} value={o.value}>{o.value ? o.label : `${f.label}: ${o.label.toLowerCase()}`}</option>)}
        </select>
      ) : (
        <DateRange key={f.from} field={f} values={values} pill={pill} on={on} off={off} />
      ))}
      {sort && (
        <select name="sort" aria-label="Sort by" defaultValue={values.sort ?? sort[0].value} className={clsx(pill, off)}>
          {sort.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      )}
      <button className="sr-only">Search</button>
      {active > 0 && (
        <button type="button" onClick={() => go(new URLSearchParams())} className="h-11 px-3 rounded-full text-[14px] font-medium text-home-link hover:bg-white/70 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer">
          <X className="size-4" /> Clear{active > 1 ? ` ${active}` : ""}
        </button>
      )}
      <button type="button" onClick={() => panel.current?.close()} className="md:!hidden app-btn">Show results</button>
      </dialog>
    </form>
  );
}

/** Two dates behind one pill, so they only take space when they're needed. */
function DateRange({ field: f, values, pill, on, off }: { field: Extract<FilterField, { kind: "dates" }>; values: Record<string, string | undefined>; pill: string; on: string; off: string }) {
  const box = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const shut = (e: MouseEvent | KeyboardEvent) => {
      const d = box.current;
      if (!d?.open) return;
      if (e instanceof KeyboardEvent ? e.key !== "Escape" : d.contains(e.target as Node)) return;
      d.open = false;
      // Escape closes the dates only, not the details panel behind them.
      if (e instanceof KeyboardEvent) e.stopImmediatePropagation();
    };
    document.addEventListener("mousedown", shut);
    document.addEventListener("keydown", shut);
    return () => { document.removeEventListener("mousedown", shut); document.removeEventListener("keydown", shut); };
  }, []);
  const from = values[f.from], to = values[f.to];
  const day = (d: string) => d.split("-").reverse().join("/");
  const text = from && to ? `${day(from)} to ${day(to)}` : from ? `from ${day(from)}` : to ? `until ${day(to)}` : "any time";
  const input = "field !h-11";
  return (
    <details ref={box} className="relative">
      <summary className={clsx(pill, "list-none inline-flex items-center gap-2 whitespace-nowrap [&::-webkit-details-marker]:hidden", from || to ? on : off)}>{f.label}: {text} <ChevronDown className="size-4" /></summary>
      <div className="absolute z-30 right-0 max-sm:left-0 top-[52px] w-[280px] rounded-[20px] bg-white border border-[#dbe4ff] p-4 space-y-3 shadow-[0_24px_48px_-20px_rgba(16,25,63,.35)]">
        <label className="block text-[13px] text-[#55608a]">From<input type="date" name={f.from} defaultValue={from} aria-label={`${f.label} from`} className={clsx(input, "mt-1.5")} /></label>
        <label className="block text-[13px] text-[#55608a]">To<input type="date" name={f.to} defaultValue={to} aria-label={`${f.label} to`} className={clsx(input, "mt-1.5")} /></label>
      </div>
    </details>
  );
}
