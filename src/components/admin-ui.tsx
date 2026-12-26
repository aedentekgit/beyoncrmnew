import Link from "next/link";
import clsx from "clsx";
import type { ReactNode } from "react";
import { inkOn } from "@/lib/brand-color";
import { formatDate } from "@/lib/format";
import { SidePanel } from "./admin-side-panel";

/** The title of an admin page, with room for one main action. */
export function PageTitle({ title, sub, action }: { title: ReactNode; sub?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 mb-5">
      <div className="min-w-0">
        <h1 className="text-[30px] sm:text-[34px] leading-[1.1] font-medium tracking-[-0.035em]">{title}</h1>
        {sub && <p className="mt-1.5 text-[15px] text-[#55608a] max-w-[95ch]">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

/** A white working surface. */
export function Panel({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={clsx("rounded-[24px] bg-white p-5 sm:p-6", className)}>
      {title && <div className="flex items-center justify-between gap-3 min-h-9 mb-3"><h2 className="text-[17px] font-medium tracking-[-0.015em]">{title}</h2>{action}</div>}
      {children}
    </section>
  );
}

/** Small round links and buttons on white. */
export const softBtn = "h-9 px-4 rounded-full bg-[#eaf0ff] text-[#10193f] text-[13.5px] font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap hover:bg-[#dbe4ff] cursor-pointer";

/** A square letter tile for a CRM, a round one for a person. */
export function Letter({ name, color, size = 40 }: { name: string; color?: string; size?: number }) {
  return <span aria-hidden className={clsx("shrink-0 grid place-items-center font-medium", !color && "bg-[#dbe4ff] text-home-link")}
    style={{ width: size, height: size, fontSize: size * 0.4, borderRadius: color ? size * 0.32 : size, ...(color && { background: color, color: inkOn(color) }) }}>{name.charAt(0).toUpperCase()}</span>;
}

/** How much of a plan's limit is used. The bar turns amber near the limit and red over it. */
export function Usage({ label, used, max, unit }: { label: string; used: number; max: number; unit?: string }) {
  const share = max ? used / max : 0;
  const n = (x: number) => x.toLocaleString("en-US", { maximumFractionDigits: x < 10 && x % 1 ? 1 : 0 });
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-[14px]"><span className="text-[#55608a]">{label}</span><span className="tabular-nums"><b className="font-medium">{n(used)}</b> <span className="text-[#55608a]">of {n(max)}{unit ? ` ${unit}` : ""}</span></span></div>
      <div className="mt-2 h-2 rounded-full bg-[#e4ebff] overflow-hidden"><div className={clsx("h-full rounded-full", share > 1 ? "bg-[#d23b2e]" : share >= 0.8 ? "bg-[#f0a020]" : "bg-home")} style={{ width: `${used ? Math.max(2, Math.min(100, share * 100)) : 0}%` }} /></div>
    </div>
  );
}

/** A list with room for details beside it. On small screens the details replace the list. */
export function SplitView({ panel, label, closeHref, panelKey, children }: { panel?: ReactNode; label: string; closeHref: string; panelKey?: string; children: ReactNode }) {
  if (!panel) return <>{children}</>;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_minmax(420px,540px)] gap-5 items-start">
      <div className="min-w-0 max-lg:hidden">{children}</div>
      <SidePanel key={panelKey} label={label} closeHref={closeHref}>{panel}</SidePanel>
    </div>
  );
}

/**
 * The body of a details view. With room it's two columns, facts on the left and settings on the
 * right, each stacking on its own so a short section never leaves a hole beside a tall one.
 * Beside a list it's one column, in the order each section asks for.
 */
export function DetailColumns({ facts, settings }: { facts: ReactNode; settings: ReactNode }) {
  const col = "contents @3xl:flex @3xl:flex-col @3xl:gap-9";
  return (
    <div className="mt-6 pt-6 border-t border-[#e8edfb] flex flex-col gap-8 @3xl:grid @3xl:grid-cols-[minmax(0,1fr)_minmax(300px,400px)] @3xl:gap-0">
      <div className={`${col} @3xl:pr-10`}>{facts}</div>
      <div className={`${col} @3xl:pl-10 @3xl:border-l @3xl:border-[#e8edfb]`}>{settings}</div>
    </div>
  );
}

/** A box and its button on one line, the same height. */
export const inlineForm = "[&_button[type=submit]]:h-11 [&_.field]:flex-1 [&_.field]:min-w-[170px]";

/** A link to this page with some URL values changed; empty ones are dropped. */
export function hrefWith(path: string, params: Record<string, string | undefined>, change: Record<string, string | undefined>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...params, ...change })) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `${path}?${s}` : path;
}

export const PAGE_SIZES = [25, 50, 100] as const;

/** True when a moment falls between two YYYY-MM-DD dates (either may be empty), in the given time zone. */
export function inDateRange(iso: string, from: string | undefined, to: string | undefined, timeZone: string) {
  if (!from && !to) return true;
  const day = formatDate(iso, { dateFormat: "ymd", timeZone });
  return (!from || day >= from) && (!to || day <= to);
}

/** "View all" still stops here, so a huge list can't freeze the browser. */
export const VIEW_ALL_LIMIT = 5000;

/** Reads ?page and ?size (25, 50, 100 or "all") and returns the slice to show. */
export function paginate<T>(items: T[], sp: { page?: string; size?: string }) {
  const all = sp.size === "all";
  const size = all ? Math.max(1, Math.min(items.length, VIEW_ALL_LIMIT)) : (PAGE_SIZES as readonly number[]).includes(Number(sp.size)) ? Number(sp.size) : 25;
  const pages = Math.max(1, Math.ceil(items.length / size));
  const page = Math.min(Math.max(1, Number(sp.page) || 1), pages);
  return { rows: items.slice((page - 1) * size, page * size), page, pages, size, total: items.length };
}

/** Pages 1 … 4 5 [6] 7 8 … 20: the first, last, and two either side of the current one. */
function pageList(page: number, pages: number): (number | "…")[] {
  const keep = new Set([1, pages, page - 2, page - 1, page, page + 1, page + 2].filter((p) => p >= 1 && p <= pages));
  const out: (number | "…")[] = [];
  let last = 0;
  for (const p of [...keep].sort((a, b) => a - b)) {
    if (p - last > 1) out.push("…");
    out.push(p);
    last = p;
  }
  return out;
}

/** The footer of an admin list: "1–25 of 312", pages when there are several, and rows per page. */
export function Pagination({ path, params, page, pages, size, total, noun }: {
  path: string; params: Record<string, string | undefined>; page: number; pages: number; size: number; total: number; noun: string;
}) {
  const href = (change: Record<string, string | undefined>) => hrefWith(path, params, { view: undefined, ...change });
  const viewAll = params.size === "all";
  const from = total ? (page - 1) * size + 1 : 0;
  const to = Math.min(page * size, total);
  const btn = "h-9 min-w-9 px-3 rounded-full grid place-items-center text-[14px] tabular-nums";
  const step = (n: number, label: string, glyph: string) => n >= 1 && n <= pages
    ? <Link href={href({ page: n === 1 ? undefined : String(n) })} className={clsx(btn, "hover:bg-[#eaf0ff]")} aria-label={label}>{glyph}</Link>
    : <span className={clsx(btn, "text-[#b4bfdf]")} aria-hidden>{glyph}</span>;
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 sm:px-6 py-3.5 border-t border-[#edf0fb] text-[14px] text-[#55608a]">
      <div className="tabular-nums">{total ? <><b className="font-medium text-[#10193f]">{from.toLocaleString()}–{to.toLocaleString()}</b> of {total.toLocaleString()} {noun}</> : <>No {noun}</>}</div>
      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center gap-0.5">
          {step(page - 1, "Previous page", "‹")}
          {pageList(page, pages).map((p, i) => p === "…"
            ? <span key={`gap${i}`} className="h-9 min-w-7 grid place-items-center">…</span>
            : <Link key={p} href={href({ page: p === 1 ? undefined : String(p) })} aria-current={p === page ? "page" : undefined} className={clsx(btn, p === page ? "bg-home text-white font-medium" : "hover:bg-[#eaf0ff]")}>{p}</Link>)}
          {step(page + 1, "Next page", "›")}
        </nav>
      )}
      {total > PAGE_SIZES[0] && (
        <div className="flex items-center gap-0.5">
          <span className="mr-1">Show</span>
          {[...PAGE_SIZES.map(String), "all"].map((s) => {
            const on = (viewAll ? "all" : String(size)) === s;
            return <Link key={s} href={href({ size: s === "25" ? undefined : s, page: undefined })} aria-current={on ? "true" : undefined} className={clsx("h-8 px-2.5 rounded-full grid place-items-center tabular-nums", on ? "bg-[#eaf0ff] text-[#10193f] font-medium" : "hover:bg-[#f3f6ff]")}>{s === "all" ? "All" : s}</Link>;
          })}
        </div>
      )}
    </div>
  );
}

/** Tabs with counts above a list. Each keeps the other filters in the URL. */
export function StatusTabs({ path, params, name, current, tabs }: {
  path: string; params: Record<string, string | undefined>; name: string; current?: string; tabs: { value: string; label: string; n: number }[];
}) {
  return (
    <nav aria-label="Filter by status" className="flex gap-1 overflow-x-auto px-3 sm:px-4 pt-3.5 pb-2.5 [scrollbar-width:none]">
      {tabs.map((t) => {
        const on = (current ?? "") === t.value;
        return (
          <Link key={t.value} href={hrefWith(path, params, { page: undefined, view: undefined, [name]: t.value })} scroll={false} aria-current={on ? "true" : undefined}
            className={clsx("inline-flex items-center gap-2 h-9 px-3.5 rounded-full text-[14px] whitespace-nowrap", on ? "bg-[#e4ebff] text-[#1c36b0] font-medium" : "text-[#55608a] hover:bg-[#f3f6ff] hover:text-[#10193f]")}>
            {t.label} <span className="tabular-nums text-[13px] opacity-80">{t.n.toLocaleString()}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/** A status tag. Colour goes with a word, never alone. */
export function Chip({ tone, children }: { tone: "green" | "red" | "amber" | "blue" | "grey"; children: ReactNode }) {
  const map = { green: "bg-[#ddf6ea] text-[#0a5c40]", red: "bg-[#fde5e2] text-[#a3231a]", amber: "bg-[#fff0d6] text-[#7a4b00]", blue: "bg-[#e4ebff] text-[#1c36b0]", grey: "bg-[#edf0fb] text-[#47527d]" };
  return <span className={clsx("inline-flex items-center h-[26px] px-3 rounded-full text-[13px] font-medium whitespace-nowrap", map[tone])}>{children}</span>;
}

/** An empty list, with what to do about it. */
export function NoRows({ children }: { children: ReactNode }) {
  return <p className="px-6 py-20 text-center text-[15px] text-[#55608a]">{children}</p>;
}
