"use client";
import { stageAfter } from "@/lib/stage-tone";
import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { BarChart3, Bell, Bookmark, CalendarDays, Check, CheckCheck, CheckCircle2, ArrowRight, ChevronLeft, ChevronRight, Circle, Columns3, Download, Ellipsis, Filter, House, LayoutDashboard, List, Lock, Plus, Search, SlidersHorizontal, Table2, Trash2, Upload, X } from "lucide-react";
import type { CrmSchema, Field, Module } from "@/lib/types";
import { formatDay, formatDayShort, formatMoney, type CurrencyCode, type DateFormat } from "@/lib/format";
import { lastMonths, monthGrid, RANGES, shiftMonth, type RangeKey } from "@/lib/reports-core";
import { Icon } from "../icon";
import { stageColor } from "../kanban";
import { StageTag } from "../records/record-card";

/** What the preview needs to know about the CRM besides its modules, so both show the same thing. */
export interface PreviewContext { me: string; currency: CurrencyCode; dateFormat: DateFormat; branding: boolean }

// ---- Example records -------------------------------------------------------------------------------

/** Values are kept the way the real CRM stores them (plain numbers, YYYY-MM-DD) and formatted when shown. */
interface Rec { id: string; data: Record<string, string>; createdAt: string; owner: string }
interface Task { id: string; mod: string; rec: string; body: string; due: string; who: string; done: boolean }
interface Note { mod: string; rec: string; body: string }

const ROWS = 8;
const PEOPLE = ["Ananya Rao", "Rahul Mehta", "Priya Nair", "Arjun Shah", "Kavya Iyer", "Imran Khan", "Sneha Pillai", "Vikram Singh"];
const TEAM = PEOPLE.slice(1, 4);
const COMPANIES = ["Acme Traders", "Blue Ocean Pvt Ltd", "Nova Labs", "Sunrise Foods", "Metro Builders", "Green Leaf Exports", "Silver Line Steels", "Coastal Homes"];
const MONEY = [12400, 4800, 27000, 9350, 18200, 6100, 33500, 7750];
const NUMS = ["12", "48", "7", "25", "60", "18", "33", "5"];
const SITES = ["acme.com", "blueocean.in", "novalabs.io", "sunrise.co", "metrobuilders.in", "greenleaf.co", "silverline.in", "coastal.homes"];
const NOTES = ["Called and shared the brochure", "Asked for a quote next week", "Visit booked for Friday", "Waiting on approval", "Prefers calls after 5", "Sent the revised price", "Wants a second visit", "Introduced by a customer"];
const DAY_OFFSETS = [2, 8, -3, 15, 5, -1, 20, 11];
const AGE_DAYS = [0, 1, 3, 6, 24, 47, 80, 130];
/** Which stage each example record is in: many at the start of a pipeline, few at the end. */
const FUNNEL = [0, 1, 0, 2, 0, 1, 3, 4];
const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

function sample(schema: CrmSchema, mod: Module, f: Field, i: number, today: string, depth = 0): string {
  const label = f.label.toLowerCase(), first = f === mod.fields[0];
  const company = /company|account name|business|organi[sz]ation|firm|vendor|supplier/.test(label) || (mod.icon === "Building2" && first && !/person|contact/.test(label));
  const person = !company && ((first && ["Users", "UserPlus", "GraduationCap", "Heart"].includes(mod.icon)) || /name|contact|lead|student|patient|client|customer/.test(label));
  switch (f.type) {
    case "email": return `${PEOPLE[i].split(" ")[0].toLowerCase()}@example.com`;
    case "phone": return `+91 98450 1${2345 + i * 811}`;
    case "currency": return String(MONEY[i]);
    case "number": return NUMS[i];
    case "date": return addDays(today, DAY_OFFSETS[i]);
    case "select": {
      const n = f.options?.length ?? 0;
      return n ? f.options![f.key === mod.pipelineField && FUNNEL[i] < n ? FUNNEL[i] : i % n] : "";
    }
    case "checkbox": return i % 2 ? "no" : "yes";
    case "multiselect": return (f.options ?? []).slice(0, 1 + (i % 2)).join("; ");
    case "rating": return String(5 - (i % 3));
    case "user": return TEAM[i % TEAM.length];
    case "url": return SITES[i];
    case "relation": {
      // The same names as in the module it links to.
      const to = schema.modules.find((m) => m.key === f.relation);
      return to && depth < 2 ? sample(schema, to, to.fields[0], i, today, depth + 1) : COMPANIES[i];
    }
    case "longtext": return NOTES[i];
    default:
      if (f.sensitive) return `${["AB", "KT", "MH", "TN"][i % 4]}${48210 + i * 6137}`;
      if (company) return COMPANIES[i];
      if (person) return PEOPLE[(first ? i : i + 2) % ROWS];
      if (first) return `${mod.singular} #${101 + i}`;
      return /number|no\.?$|code|id$/.test(label) ? String(48210 + i * 613) : `${f.label} ${i + 1}`;
  }
}

/** A stored value the way the real CRM displays it. Encrypted values are masked in lists, like the real ones. */
function show(f: Field, v: string | undefined, c: PreviewContext, reveal = false): string {
  if (!v) return "";
  if (f.sensitive && !reveal) return `•••• ${v.slice(-4)}`;
  switch (f.type) {
    case "currency": return formatMoney(Number(v) || 0, c.currency);
    case "date": return formatDay(v, c.dateFormat);
    case "checkbox": return v === "yes" ? "Yes" : "No";
    case "rating": return "★".repeat(Number(v)) + "☆".repeat(5 - Number(v));
    case "multiselect": return v.split("; ").join(", ");
    default: return v;
  }
}

// ---- The app ---------------------------------------------------------------------------------------

type Page = "home" | "module" | "calendar" | "reports" | "notifications" | "search";
interface Edits { added: Rec[]; data: Record<string, Record<string, string>>; owner: Record<string, string>; gone: string[] }
const NO_EDITS: Edits = { added: [], data: {}, owner: {}, gone: [] };

interface App {
  schema: CrmSchema; ctx: PreviewContext; mobile: boolean; today: string; fresh: Set<string>;
  recs: (m: Module) => Rec[]; title: (m: Module, r: Rec) => string; tasks: Task[]; notes: Note[];
  open: (m: Module, id: string | "new") => void; go: (p: Page, m?: Module) => void; say: (text: string) => void;
  edit: (m: Module, fn: (e: Edits) => Edits) => void; set: (m: Module, ids: string[], data: Record<string, string>) => void; remove: (m: Module, ids: string[]) => void;
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>; setNotes: React.Dispatch<React.SetStateAction<Note[]>>;
}

const navItem = "shrink-0 flex items-center gap-2.5 h-9 px-3 rounded-[12px] text-[14px] whitespace-nowrap cursor-pointer";
const navOn = "bg-[var(--crm)] text-[var(--crm-ink)] font-medium";
const box = "rounded-[20px] bg-white p-4";
const h3 = "text-[22px] leading-tight tracking-[-0.03em]";
const h4 = "text-[15.5px] font-medium tracking-[-0.01em]";
const pillBtn = "h-9 px-3.5 rounded-full bg-white text-[13.5px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:bg-paper";
const mainBtn = "h-9 px-3.5 rounded-full text-[13.5px] font-medium bg-[var(--crm)] text-[var(--crm-ink)] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer hover:brightness-95";
const input = "w-full h-10 rounded-[12px] border border-line-strong bg-white px-3 text-[14px] outline-none focus:border-[var(--crm)]";
const line = "border-t border-line first:border-0";

/** A working copy of the CRM with example records. Everything can be tried; nothing leaves the browser. */
export function PreviewApp({ schema, name, mod, onSelect, mobile, fresh, ctx }: {
  schema: CrmSchema; name: string; mod: Module; onSelect?: (id: string) => void; mobile: boolean;
  /** `module.field` of fields that were just added or changed. */
  fresh: Set<string>; ctx: PreviewContext;
}) {
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  const [page, setPage] = useState<Page>("module");
  const [edits, setEdits] = useState<Record<string, Edits>>({});
  const [opened, setOpened] = useState<{ mod: string; id: string } | null>(null);
  const [note, setNote] = useState<string>();
  const [more, setMore] = useState(false);
  const [read, setRead] = useState(false);
  const [notes, setNotes] = useState<Note[]>([]);
  const [q, setQ] = useState("");
  const main = schema.modules.find((m) => m.pipelineField) ?? schema.modules[0];
  const [tasks, setTasks] = useState<Task[]>(() => [
    { id: "t1", mod: main.key, rec: "b1", body: "Send the documents", due: addDays(today, -1), who: ctx.me, done: false },
    { id: "t2", mod: main.key, rec: "b0", body: "Call back about the price", due: today, who: ctx.me, done: false },
    { id: "t3", mod: main.key, rec: "b3", body: "Book a visit", due: addDays(today, 3), who: ctx.me, done: false },
    { id: "t4", mod: main.key, rec: "b2", body: "Check the address", due: addDays(today, 5), who: TEAM[0], done: false },
    { id: "t5", mod: main.key, rec: "b4", body: "Share the brochure", due: addDays(today, -4), who: TEAM[1], done: true },
  ]);

  // Picking a module on the left of the builder, or a change to the CRM, shows that module here.
  useEffect(() => { setPage("module"); setOpened(null); }, [mod.id, schema]);
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(undefined), 3500); return () => clearTimeout(t); }, [note]);

  const base = useMemo(() => Object.fromEntries(schema.modules.map((m) => [m.key, Array.from({ length: ROWS }, (_, i): Rec => ({
    id: `b${i}`, data: Object.fromEntries(m.fields.map((f) => [f.key, sample(schema, m, f, i, today)])), createdAt: `${addDays(today, -AGE_DAYS[i])}T09:00:00Z`, owner: [ctx.me, ...TEAM][i % 4],
  }))])), [schema, today, ctx.me]);
  const all = useMemo(() => Object.fromEntries(schema.modules.map((m) => {
    const e = edits[m.key] ?? NO_EDITS;
    return [m.key, [...e.added, ...base[m.key]].filter((r) => !e.gone.includes(r.id)).map((r) => (e.data[r.id] || e.owner[r.id] ? { ...r, data: { ...r.data, ...e.data[r.id] }, owner: e.owner[r.id] ?? r.owner } : r))];
  })), [schema, base, edits]);

  const edit: App["edit"] = (m, fn) => setEdits((x) => ({ ...x, [m.key]: fn(x[m.key] ?? NO_EDITS) }));
  const app: App = {
    schema, ctx, mobile, today, fresh, tasks: tasks.filter((t) => all[t.mod]?.some((r) => r.id === t.rec)), notes, setTasks, setNotes, say: setNote, edit,
    recs: (m) => all[m.key] ?? [],
    title: (m, r) => show(m.fields[0], r.data[m.fields[0].key], ctx) || "Untitled",
    open: (m, id) => setOpened({ mod: m.key, id }),
    go: (p, m) => { setOpened(null); setPage(p); if (p !== "search") setQ(""); if (m && m.id !== mod.id) onSelect?.(m.id); },
    set: (m, ids, data) => edit(m, (e) => ({ ...e, data: { ...e.data, ...Object.fromEntries(ids.map((id) => [id, { ...e.data[id], ...data }])) } })),
    remove: (m, ids) => edit(m, (e) => ({ ...e, added: e.added.filter((r) => !ids.includes(r.id)), gone: [...e.gone, ...ids] })),
  };
  const om = opened && schema.modules.find((m) => m.key === opened.mod);
  const or = om && opened.id !== "new" ? app.recs(om).find((r) => r.id === opened.id) : undefined;

  const item = (on: boolean) => clsx(navItem, !mobile && "w-full", on ? navOn : clsx("text-ink-2", mobile ? "bg-white" : "hover:bg-paper"));
  const nav = (p: Page, label: string, I: typeof Bell, extra?: React.ReactNode) => <button key={p} type="button" aria-pressed={page === p} onClick={() => app.go(p)} className={item(page === p)}><I className="size-4 shrink-0" /> {label}{extra}</button>;
  const initial = (s: string) => (s || "C").slice(0, 1).toUpperCase();

  return (
    <div className={clsx("relative flex-1 min-h-0 flex", mobile ? "flex-col" : "gap-2.5 p-2.5")}>
      {!mobile && <aside className="shrink-0 w-[216px] rounded-[20px] bg-white p-2.5 flex flex-col">
        {!mobile && (
          <>
            <div className="flex items-center gap-2.5 px-1.5 pt-1 mb-3">
              <span className="size-9 shrink-0 rounded-[12px] grid place-items-center text-[16px] font-medium bg-[var(--crm)] text-[var(--crm-ink)]">{initial(name)}</span>
              <span className="min-w-0 text-[15px] leading-[1.2] font-semibold line-clamp-2" title={name}>{name || "Your CRM"}</span>
            </div>
            <form onSubmit={(e) => { e.preventDefault(); app.go("search"); }} className="mb-2">
              <label className="h-9 rounded-[12px] bg-paper px-3 flex items-center gap-2 text-[13.5px] ring-1 ring-transparent focus-within:ring-[var(--crm)]">
                <Search className="size-4 shrink-0 text-muted" /><input value={q} onChange={(e) => { setQ(e.target.value); if (e.target.value.trim().length > 1) app.go("search"); }} placeholder="Search everything" aria-label="Search the whole preview" className="flex-1 min-w-0 bg-transparent outline-none placeholder:text-muted" />
              </label>
            </form>
          </>
        )}
        <nav aria-label="Preview menu" className={clsx(mobile ? "flex gap-1 overflow-x-auto [scrollbar-width:none]" : "flex-1 min-h-0 overflow-y-auto space-y-0.5 [scrollbar-width:none]")}>
          {nav("home", "Dashboard", LayoutDashboard)}
          {schema.modules.map((m) => {
            const on = page === "module" && m.id === mod.id;
            return <button key={m.id} type="button" aria-pressed={on} onClick={() => app.go("module", m)} className={item(on)}><Icon name={m.icon} className="size-4 shrink-0" /> <span className="truncate">{m.name}</span></button>;
          })}
          {!mobile && <div className="h-px bg-line my-2 mx-2.5" />}
          {nav("calendar", "Calendar", CalendarDays)}
          {nav("reports", "Reports", BarChart3)}
          {mobile && nav("search", "Search", Search)}
          {nav("notifications", "Notifications", Bell, !read && <span className={clsx("ml-auto min-w-5 h-5 px-1.5 rounded-full text-[12px] font-medium grid place-items-center", page === "notifications" ? "bg-white text-ink" : "bg-[var(--crm)] text-[var(--crm-ink)]")}>2</span>)}
        </nav>
        {!mobile && (
          <>
            <div className="mt-2 pt-2.5 border-t border-line flex items-center gap-2.5 px-1.5">
              <span className="size-8 shrink-0 rounded-full bg-brand-soft grid place-items-center text-[13.5px] font-medium">{initial(ctx.me)}</span>
              <span className="min-w-0 leading-tight"><span className="block text-[13.5px] font-medium truncate">{ctx.me}</span><span className="block text-[13px] text-muted">Owner</span></span>
            </div>
            {ctx.branding && <div className="mt-2 px-1.5 text-[12.5px] text-muted">Built with BeyonCRM</div>}
          </>
        )}
      </aside>}

      <div className={clsx("relative flex-1 min-w-0 min-h-0 flex flex-col", mobile && "px-3 pt-3")}>
        {mobile && page === "home" && <div className="px-1 pb-3 flex items-center gap-2.5"><span className="size-9 shrink-0 rounded-[12px] grid place-items-center text-[16px] font-medium bg-[var(--crm)] text-[var(--crm-ink)]">{initial(name)}</span><span className="min-w-0 flex-1 text-[15.5px] font-medium truncate">{name || "Your CRM"}</span></div>}
        <div key={page === "module" ? mod.id : page} className={clsx("view-in flex-1 min-h-0 flex flex-col", !mobile && "@container")}>{page === "home" ? <Home app={app} /> : page === "calendar" ? <Calendar app={app} /> : page === "reports" ? <Reports app={app} />
          : page === "notifications" ? <Notifications app={app} read={read} onRead={() => setRead(true)} /> : page === "search" ? <SearchAll app={app} q={q} setQ={setQ} />
          : <ModulePage key={mod.id} app={app} mod={mod} />}</div>
        {opened && om && (or || opened.id === "new") && <RecordPanel key={`${opened.mod}${opened.id}`} app={app} mod={om} rec={or} onClose={() => setOpened(null)} />}
        {note && <p role="status" className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 w-max max-w-[calc(100%-24px)] rounded-full bg-ink text-white px-4 py-2.5 text-[13.5px]">{note}</p>}
      </div>
      {mobile && <PhoneNav schema={schema} page={page} mod={mod} unread={!read} more={more} setMore={setMore} go={(p, m) => { setMore(false); app.go(p, m); }} />}
    </div>
  );
}

/** The bottom menu a phone shows, as in the real CRM. */
function PhoneNav({ schema, page, mod, unread, more, setMore, go }: { schema: CrmSchema; page: Page; mod: Module; unread: boolean; more: boolean; setMore: (v: boolean) => void; go: (p: Page, m?: Module) => void }) {
  const shown = schema.modules.slice(0, 3), rest = schema.modules.slice(3);
  const tab = (key: string, label: string, icon: React.ReactNode, on: boolean, click: () => void, dot?: boolean) => (
    <button key={key} type="button" aria-pressed={on} onClick={click} className={clsx("tabbar-item", on && "is-on")}><span className="tabbar-icon">{icon}{dot && <span className="absolute right-3 top-0.5 size-2.5 rounded-full bg-[#d23b2e] ring-2 ring-white" />}</span><span className="max-w-full truncate">{label}</span></button>
  );
  const row = (key: string, label: string, sub: string, icon: React.ReactNode, click: () => void, count?: number) => <button key={key} type="button" onClick={click} className="list-row w-full !min-h-[60px] !py-2.5 text-left"><span aria-hidden className="list-icon !size-[42px]">{icon}</span><span className="min-w-0 flex-1"><span className="block truncate text-[15.5px] font-medium">{label}</span>{sub && <span className="block truncate text-[13.5px] text-muted">{sub}</span>}</span>{count ? <span className="min-w-6 h-6 px-1.5 rounded-full bg-[#d23b2e] text-white text-[13px] font-medium grid place-items-center">{count}</span> : <ChevronRight className="size-[18px] text-faint" />}</button>;
  const inTabs = page === "home" || (page === "module" && shown.some((m) => m.id === mod.id));
  return (
    <>
      {/* Over the address bar too, so the whole screen dims. */}
        <div className={clsx("pv-veil absolute inset-x-0 bottom-0 -top-12 z-20 flex-col justify-end bg-[#10193f]/45", more ? "flex" : "hidden")} onMouseDown={(e) => e.target === e.currentTarget && setMore(false)}>
          <div role="dialog" aria-label="More" className="pv-sheet max-h-[80%] overflow-y-auto rounded-t-[28px] bg-white px-4 pt-2.5 pb-4 [scrollbar-width:none]"><span aria-hidden className="sheet-grip" /><div className="mb-1 flex items-center justify-between"><span className="text-[18px] font-medium tracking-[-0.02em]">More</span><button type="button" onClick={() => setMore(false)} aria-label="Close" className="size-10 -mr-1 grid place-items-center rounded-full cursor-pointer"><X className="size-5" /></button></div>
            {rest.map((m) => row(m.id, m.name, "", <Icon name={m.icon} />, () => go("module", m)))}{row("calendar", "Calendar", "Tasks and dates", <CalendarDays />, () => go("calendar"))}{row("reports", "Reports", "Totals and progress", <BarChart3 />, () => go("reports"))}{row("notifications", "Notifications", unread ? "" : "All read", <Bell />, () => go("notifications"), unread ? 2 : 0)}{row("search", "Search everything", "Every list at once", <Search />, () => go("search"))}</div>
        </div>
      <nav aria-label="Preview menu" className="tabbar !static !z-0 shrink-0 !flex">
        {tab("home", "Home", <House />, page === "home", () => go("home"))}
        {shown.map((m) => tab(m.id, m.name, <Icon name={m.icon} />, page === "module" && m.id === mod.id, () => go("module", m)))}
        {tab("more", "More", <Ellipsis />, more || !inTabs, () => setMore(!more), unread)}
      </nav>
    </>
  );
}

const Scroll = ({ children }: { children: React.ReactNode }) => <div className="flex-1 min-h-0 overflow-auto px-1 pb-2">{children}</div>;
const Seg = ({ items, on, set }: { items: [string, string][]; on: string; set: (v: string) => void }) => (
  <div className="flex rounded-full bg-white p-1">{items.map(([v, l]) => <button key={v} type="button" aria-pressed={on === v} onClick={() => set(v)} className={clsx("h-7 px-2.5 rounded-full text-[13px] whitespace-nowrap cursor-pointer", on === v ? navOn : "text-ink-2 hover:bg-paper")}>{l}</button>)}</div>
);
const pipeOf = (schema: CrmSchema) => { const m = schema.modules.find((x) => x.fields.some((f) => f.key === x.pipelineField)); return m && { m, stage: m.fields.find((f) => f.key === m.pipelineField)!, value: m.fields.find((f) => f.key === m.valueField) }; };
const sum = (rs: Rec[], key: string) => rs.reduce((n, r) => n + (Number(r.data[key]) || 0), 0);
const since = (app: App, days: number) => `${addDays(app.today, -days)}T00:00:00Z`;
const AGO = ["just now", "1 hour ago", "3 hours ago", "yesterday", "2 days ago", "3 days ago"];

function Home({ app }: { app: App }) {
  // On a phone an odd number of tiles would leave a hole, so they become rows, as in the real CRM.
  const asRows = app.mobile && app.schema.modules.length % 2 === 1;
  const { schema, ctx, mobile, today } = app;
  const p = pipeOf(schema), rows = p ? app.recs(p.m) : [], stages = (p?.stage.options ?? []).map((o) => ({ o, rs: rows.filter((r) => r.data[p!.stage.key] === o) }));
  const most = Math.max(1, ...stages.map((s) => s.rs.length));
  const mine = app.tasks.filter((t) => !t.done && t.who === ctx.me).sort((a, b) => a.due.localeCompare(b.due)), due = mine.filter((t) => t.due <= today).length;
  const latest = Array.from({ length: 6 }, (_, i) => { const m = schema.modules[i % schema.modules.length], r = app.recs(m)[Math.floor(i / schema.modules.length)]; return r && { m, r }; }).filter((x) => !!x);
  const add = p?.m ?? schema.modules[0], mod = (key: string) => schema.modules.find((m) => m.key === key)!;
  return (
    <Scroll>
      <div className="flex flex-wrap items-end justify-between gap-3 px-1 pt-1 mb-3">
        <div><h3 className="text-[24px] leading-tight tracking-[-0.035em]">Hello, {ctx.me.split(" ")[0]}</h3><p className="mt-0.5 text-[14px] text-muted">{due ? `${due} task${due === 1 ? " needs" : "s need"} you today.` : "Nothing is due today."}</p></div>
        <button type="button" onClick={() => app.open(add, "new")} className={mainBtn}>New {add.singular.toLowerCase()}</button>
      </div>
      <div className={clsx("rounded-[20px] bg-white grid", asRows ? "px-3.5 py-1 divide-y divide-line" : "p-1.5 grid-cols-[repeat(auto-fit,minmax(130px,1fr))]")}>
        {schema.modules.map((m) => {
          const rs = app.recs(m), fresh = rs.filter((r) => r.createdAt >= since(app, 7)).length;
          return (
            <button key={m.id} type="button" onClick={() => app.go("module", m)} className={clsx("min-w-0 text-left cursor-pointer", asRows ? "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 py-3" : "rounded-[15px] p-3 hover:bg-paper")}>
              <span className={clsx("flex items-center gap-1.5", asRows ? "text-[15.5px] font-medium" : "text-[13.5px] text-muted")}><Icon name={m.icon} className="size-4 shrink-0 text-[var(--crm-text)]" /> <span className="truncate">{m.name}</span></span>
              <span className={clsx("block text-[24px] leading-tight font-medium tracking-[-0.03em] tabular-nums", asRows ? "col-start-2 row-start-1 row-span-2" : "mt-0.5")}>{rs.length}</span>
              <span className={clsx("block text-[13px] text-muted", asRows && "pl-[22px]")}>{fresh ? `${fresh} new this week` : rs.length ? "none new this week" : "none yet"}</span>
            </button>
          );
        })}
      </div>
      <div className={clsx("mt-2.5 grid gap-2.5", mobile ? "grid-cols-1" : "grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]")}>
        <section className={box}>
          <h4 className={h4}>My tasks</h4>
          {!mine.length ? <p className="mt-2 text-[14px] text-muted">No tasks for you.</p> : <ul className="mt-1">{mine.slice(0, 5).map((t) => {
            const m = mod(t.mod), r = app.recs(m).find((x) => x.id === t.rec)!;
            return <li key={t.id} className={line}><button type="button" onClick={() => app.open(m, r.id)} className="w-full flex gap-3 py-2 text-left cursor-pointer"><span className="min-w-0 flex-1"><span className="block text-[14px] font-medium truncate">{t.body}</span><span className="block text-[13px] text-muted truncate">{app.title(m, r)}</span></span><DueText app={app} due={t.due} /></button></li>;
          })}</ul>}
        </section>
        <section className={clsx(box, p && !mobile && "row-span-2")}>
          <h4 className={h4}>Latest changes</h4>
          <ul className="mt-1">{latest.map(({ m, r }, i) => (
            <li key={`${m.key}${r.id}`} className={line}><button type="button" onClick={() => app.open(m, r.id)} className="w-full flex items-center gap-2.5 py-2 text-left cursor-pointer">
              <span className="size-8 shrink-0 rounded-[11px] bg-brand-soft text-[var(--crm-text)] grid place-items-center"><Icon name={m.icon} className="size-4" /></span>
              <span className="min-w-0 flex-1"><span className="block text-[14px] font-medium truncate">{app.title(m, r)}</span><span className="block text-[13px] text-muted">{m.singular}</span></span><span className="shrink-0 text-[13px] text-muted whitespace-nowrap">{AGO[i]}</span>
            </button></li>
          ))}</ul>
        </section>
        {p && (
          <section className={box}>
            <div className="flex items-baseline justify-between gap-3"><h4 className={clsx(h4, "truncate")}>{p.m.name} by stage</h4><button type="button" onClick={() => app.go("module", p.m)} className="text-[13px] text-[var(--crm-text)] hover:underline cursor-pointer whitespace-nowrap">Open board</button></div>
            <div className="mt-2.5 space-y-2 text-[13.5px]">{stages.map((s) => (
              <div key={s.o} className="grid grid-cols-[84px_minmax(0,1fr)_auto] items-center gap-2.5"><span className="truncate" title={s.o}>{s.o}</span><span className={clsx("block h-5 rounded-[7px]", s.rs.length ? "bg-[var(--crm)]" : "bg-brand-soft")} style={{ width: `${Math.max(4, (s.rs.length / most) * 100)}%` }} /><span className="text-right tabular-nums whitespace-nowrap">{s.rs.length}{p.value && s.rs.length > 0 && <span className="text-muted">, {formatMoney(sum(s.rs, p.value.key), ctx.currency)}</span>}</span></div>
            ))}</div>
          </section>
        )}
      </div>
    </Scroll>
  );
}

function DueText({ app, due }: { app: App; due: string }) {
  const late = due < app.today;
  return <span className={clsx("shrink-0 text-[13px]", late ? "text-[#a3261c] font-medium" : "text-muted")}>{due === app.today ? "Today" : `${late ? "Late, " : ""}${formatDayShort(due, app.ctx.dateFormat)}`}</span>;
}

/** A module: search, filters, board or list, and records that open. */
function ModulePage({ app, mod }: { app: App; mod: Module }) {
  const { ctx, mobile } = app;
  const isFresh = (f: Field) => app.fresh.has(`${mod.key}.${f.key}`), anyFresh = mod.fields.some(isFresh);
  const pipe = mod.fields.find((f) => f.key === mod.pipelineField), valueF = mod.fields.find((f) => f.key === mod.valueField);
  const [view, setView] = useState(pipe && !anyFresh ? "board" : "table");
  const [q, setQ] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const [sel, setSel] = useState<string[]>([]);
  const [drag, setDrag] = useState<string>();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [stageNow, setStageNow] = useState<string>();
  // A field that was just added shows as a column, so leave the board for the list.
  useEffect(() => { if (anyFresh) setView("table"); }, [app.fresh]); // eslint-disable-line react-hooks/exhaustive-deps

  const one = mod.singular.toLowerCase(), many = mod.name.toLowerCase(), all = app.recs(mod), ql = q.trim().toLowerCase();
  const filterable = mod.fields.filter((f) => !f.sensitive && ["select", "checkbox", "relation", "multiselect", "user", "rating"].includes(f.type)).slice(0, 5);
  const options = (f: Field) => (f.options?.length ? f.options : [...new Set(all.map((r) => r.data[f.key]).filter(Boolean))].sort());
  const sortF = sort && mod.fields.find((f) => f.key === sort.key);
  const rows = all.filter((r) => (!ql || mod.fields.some((f) => !f.sensitive && show(f, r.data[f.key], ctx).toLowerCase().includes(ql)))
    && Object.entries(filters).every(([k, v]) => !v || (k === "_owner" ? r.owner === v : (r.data[k] ?? "").split("; ").includes(v))));
  if (sortF) rows.sort((a, b) => { const x = a.data[sortF.key] ?? "", y = b.data[sortF.key] ?? ""; return sort.dir * (["number", "currency", "rating"].includes(sortF.type) ? Number(x) - Number(y) : x.localeCompare(y)); });
  const filtering = !!ql || Object.values(filters).some(Boolean);

  const listed = mod.fields.filter((f) => f.showInTable !== false).slice(0, mobile ? 2 : 6), cols = [...listed, ...mod.fields.filter((f) => isFresh(f) && !listed.includes(f))];
  const subF = mod.fields.find((f, i) => i > 0 && f.showInTable !== false && f !== pipe && f !== valueF && !f.sensitive);
  const board = view === "board" && pipe;
  const picked = sel.filter((id) => rows.some((r) => r.id === id));
  // Phones: one stage of the board at a time, and records as cards.
  const stages = pipe?.options ?? [], current = stageNow && stages.includes(stageNow) ? stageNow : stages.find((s) => rows.some((r) => r.data[pipe!.key] === s)) ?? stages[0];
  const phoneCard = (r: Rec) => {
    const st = pipe && r.data[pipe.key], next = pipe && st ? stageAfter(stages, String(st)) : undefined;
    return (
      <div key={r.id} className="rounded-[20px] bg-white">
        <button type="button" onClick={() => app.open(mod, r.id)} className="block w-full p-3.5 text-left cursor-pointer">
          <span className="flex items-start gap-3 text-[15.5px] font-medium"><span className="min-w-0 flex-1">{app.title(mod, r)}</span>{valueF && <span className="tabular-nums">{show(valueF, r.data[valueF.key], ctx)}</span>}</span>
          <span className="mt-1 flex items-center gap-3 min-h-7"><span className="min-w-0 flex-1 truncate text-[14px] text-muted">{subF && show(subF, r.data[subF.key], ctx)}</span>{!board && pipe && st && <StageTag stage={st} tone={stageColor(st, stages.indexOf(st))} />}</span>
          {mod.fields.filter(isFresh).map((f) => <span key={f.id} className="mt-1.5 flex items-center gap-1 rounded-[10px] bg-brand-soft px-2.5 py-1.5 text-[14px]">{f.label}{newBadge}<span className="ml-auto truncate">{show(f, r.data[f.key], ctx)}</span></span>)}
        </button>
        {board && next && <div className="px-3.5 pb-3.5"><button type="button" onClick={() => app.set(mod, [r.id], { [pipe!.key]: next })} className="h-10 w-full rounded-[13px] bg-paper text-[14.5px] font-medium inline-flex items-center justify-center gap-2 cursor-pointer">Move to {next} <ArrowRight className="size-4" /></button></div>}
      </div>
    );
  };
  const newBadge = <span className="ml-1 px-1.5 rounded-full bg-[var(--crm)] text-[var(--crm-ink)] text-[12px] font-medium">New</span>;

  return (
    <>
      {mobile && (
        <div className="pb-3">
          <div className="flex items-center gap-2 px-1"><h3 className={clsx(h3, "min-w-0 flex-1 truncate")}>{mod.name} <span className="text-[15px] text-muted tracking-normal">{filtering ? `${rows.length} of ${all.length}` : all.length}</span></h3>
            {pipe && <div className="flex rounded-full bg-white p-1">{([["table", "List", List], ["board", "Board", Columns3]] as const).map(([v, l, I]) => <button key={v} type="button" onClick={() => setView(v)} aria-pressed={view === v} aria-label={l} className={clsx("h-9 px-3 rounded-full grid place-items-center cursor-pointer", view === v ? navOn : "text-ink-2")}><I className="size-[18px]" /></button>)}</div>}</div>
          <div className="mt-2.5 flex gap-2">
            <label className="h-11 flex-1 min-w-0 rounded-full bg-white px-4 flex items-center gap-2.5 text-[15px]"><Search className="size-[18px] shrink-0 text-[var(--crm-text)]" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${many}`} aria-label={`Search ${many}`} className="flex-1 min-w-0 bg-transparent outline-none placeholder:text-muted" /></label>
            <button type="button" onClick={() => setFiltersOpen(!filtersOpen)} aria-expanded={filtersOpen} className="h-11 px-4 rounded-full bg-white text-[15px] font-medium inline-flex items-center gap-2 cursor-pointer"><SlidersHorizontal className="size-[18px] text-[var(--crm-text)]" /> Filter</button>
          </div>
        </div>
      )}
      {!mobile && <div className="px-1 pt-1 pb-2.5 flex flex-wrap items-center gap-x-2 gap-y-2">
        <h3 className={clsx(h3, "min-w-0 truncate mr-1")}>{mod.name} <span className="text-[15px] text-muted tracking-normal tabular-nums">{filtering ? `${rows.length} of ${all.length}` : all.length}</span></h3>
        <div className={clsx("flex flex-wrap items-center gap-1.5", mobile ? "w-full" : "ml-auto")}>
          <label className={clsx("h-9 rounded-full bg-white px-3.5 flex items-center gap-2 text-[13.5px] ring-1 ring-transparent focus-within:ring-[var(--crm)]", mobile ? "w-full" : "w-[170px] @max-[600px]:w-[136px]")}>
            <Search className="size-3.5 shrink-0 text-[var(--crm-text)]" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${many}`} aria-label={`Search ${many}`} className="flex-1 min-w-0 bg-transparent outline-none placeholder:text-muted" />
            {q && <button type="button" onClick={() => setQ("")} aria-label="Clear search" className="text-muted hover:text-ink cursor-pointer"><X className="size-3.5" /></button>}
          </label>
          {pipe && <div className="flex rounded-full bg-white p-1">{([["board", "Board", Columns3], ["table", "List", Table2]] as const).map(([v, l, I]) => <button key={v} type="button" onClick={() => setView(v)} aria-pressed={view === v} className={clsx("h-7 px-2.5 inline-flex items-center gap-1.5 rounded-full text-[13px] cursor-pointer", view === v ? "bg-ink text-white font-medium" : "text-ink-2 hover:bg-paper")}><I className="size-3.5" /> {l}</button>)}</div>}
          <span className="contents @max-[600px]:hidden">{([["Saved views", Bookmark, "Saved views work in your real CRM: filter a list there, then save it."], ["Import", Upload, "Import works in your real CRM: bring in a spreadsheet there."], ["Export", Download, "Export works in your real CRM: download your records there."]] as const).map(([l, I, say]) => <button key={l} type="button" title={l} aria-label={l} onClick={() => app.say(say)} className={clsx(pillBtn, "!px-0 w-9 justify-center")}><I className="size-4" /></button>)}
          </span>
          <button type="button" onClick={() => app.open(mod, "new")} className={mainBtn}><Plus className="size-3.5" /> New {one}</button>
        </div>
      </div>}
      {(!mobile || filtersOpen) && <div className="px-1 pb-2.5 flex flex-wrap items-center gap-1.5 text-[13.5px] @max-[600px]:flex-nowrap @max-[600px]:overflow-x-auto @max-[600px]:[&>*]:shrink-0 [scrollbar-width:none]">
        <span className="inline-flex items-center gap-1.5 text-muted mr-0.5"><Filter className="size-3.5" /> Filter</span>
        {[...filterable.map((f) => ({ key: f.key, label: f.label, opts: options(f), text: (v: string) => show(f, v, ctx) })), { key: "_owner", label: "Owner", opts: [ctx.me, ...TEAM], text: (v: string) => v }].map((f) => (
          <label key={f.key} className={clsx("inline-flex items-center h-8 rounded-full bg-white pl-3 ring-1", filters[f.key] ? "ring-[var(--crm)] font-medium" : "ring-transparent")}><span className="text-muted font-normal whitespace-nowrap">{f.label}:</span>
            <select value={filters[f.key] ?? ""} onChange={(e) => setFilters((x) => ({ ...x, [f.key]: e.target.value }))} aria-label={`Filter by ${f.label}`} className="preview-pick h-full max-w-[140px] bg-transparent pl-1 outline-none cursor-pointer truncate"><option value="">Any</option>{f.opts.map((o) => <option key={o} value={o}>{f.text(o)}</option>)}</select></label>
        ))}
        {filtering && <button type="button" onClick={() => { setQ(""); setFilters({}); }} className="h-8 px-2.5 rounded-full text-ink-2 hover:bg-white/70 inline-flex items-center gap-1 cursor-pointer"><X className="size-3.5" /> Clear</button>}
      </div>}

      {rows.length === 0 ? (
        <div className="mx-1 rounded-[20px] bg-white p-8 text-center"><p className="text-[15.5px] font-medium">{filtering ? "No matches" : `No ${many} yet`}</p><p className="mt-1 text-[14px] text-muted">{filtering ? "Try a different search or clear the filters." : `Add your first ${one} to get started.`}</p></div>
      ) : mobile ? (
        <div className="flex-1 min-h-0 flex flex-col">
          {board && <div role="group" aria-label="Stage" className="mb-3 flex shrink-0 overflow-x-auto rounded-[18px] bg-white p-1 text-[13.5px] leading-tight [scrollbar-width:none]">{stages.map((s) => <button key={s} type="button" aria-pressed={s === current} onClick={() => setStageNow(s)} className={clsx("min-h-12 flex-1 shrink-0 px-3 rounded-[14px] cursor-pointer whitespace-nowrap", s === current ? navOn : "text-ink-2")}>{s}<span className="block mt-0.5 text-[13px]">{rows.filter((r) => r.data[pipe.key] === s).length}</span></button>)}</div>}
          <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pb-20 [scrollbar-width:none]">{(board ? rows.filter((r) => r.data[pipe.key] === current) : rows).map(phoneCard)}</div>
          <button type="button" onClick={() => app.open(mod, "new")} aria-label={`New ${one}`} className="absolute bottom-3 right-3 z-[5] size-[54px] rounded-[19px] grid place-items-center bg-[var(--crm)] text-[var(--crm-ink)] shadow-[0_16px_30px_-12px_rgba(16,25,63,.6)] cursor-pointer"><Plus className="size-6" /></button>
        </div>
      ) : board ? (
        <div className="flex-1 min-h-0 overflow-auto px-1 pb-2 flex gap-2.5">
          {(pipe.options ?? []).map((stage, si) => {
            const rs = rows.filter((r) => r.data[pipe.key] === stage);
            return (
              <div key={stage} onDragOver={(e) => e.preventDefault()} onDrop={() => { if (drag) app.set(mod, [drag], { [pipe.key]: stage }); setDrag(undefined); }} className="w-[190px] shrink-0 rounded-[18px] bg-white/60 p-2 self-start">
                <div className="flex items-center gap-2 px-1 pt-0.5 pb-2 text-[13.5px]"><span className="size-2 shrink-0 rounded-full" style={{ background: stageColor(stage, si) }} /><span className="truncate font-medium">{stage}</span><span className="text-muted">{rs.length}</span>{valueF && <span className="ml-auto text-[13px] text-muted tabular-nums whitespace-nowrap">{formatMoney(sum(rs, valueF.key), ctx.currency)}</span>}</div>
                <div className="space-y-1.5 min-h-12">{rs.map((r) => (
                  <button key={r.id} type="button" draggable onDragStart={() => setDrag(r.id)} onClick={() => app.open(mod, r.id)} className="w-full text-left rounded-[13px] bg-white p-2.5 ring-1 ring-transparent hover:ring-[var(--crm)] cursor-pointer">
                    <span className="block text-[14px] font-medium truncate">{app.title(mod, r)}</span>
                    {(subF || valueF) && <span className="mt-0.5 flex justify-between gap-2 text-[13px] text-muted"><span className="truncate">{subF && show(subF, r.data[subF.key], ctx)}</span>{valueF && <span className="shrink-0 text-ink-2 tabular-nums">{show(valueF, r.data[valueF.key], ctx)}</span>}</span>}
                  </button>
                ))}</div>
              </div>
            );
          })}
        </div>
      ) : (
        <Scroll>
          {picked.length > 0 && (
            <div className="mb-2 rounded-[16px] bg-white px-3.5 py-2 flex flex-wrap items-center gap-2 text-[13.5px]"><span className="font-medium">{picked.length} selected</span><button type="button" onClick={() => setSel([])} className="text-muted hover:text-ink cursor-pointer">Clear</button>
              {pipe && <label className="ml-1 text-muted">Move to <select aria-label="Move to stage" value="" onChange={(e) => { app.set(mod, picked, { [pipe.key]: e.target.value }); setSel([]); }} className="preview-pick h-8 rounded-full border border-line-strong bg-white pl-2.5 text-ink cursor-pointer"><option value="" disabled>{pipe.label}</option>{pipe.options?.map((o) => <option key={o}>{o}</option>)}</select></label>}
              <button type="button" onClick={() => { app.remove(mod, picked); setSel([]); }} className="ml-auto inline-flex items-center gap-1 font-medium text-[#a3261c] cursor-pointer"><Trash2 className="size-3.5" /> Delete</button></div>
          )}
          <div className="rounded-[18px] bg-white overflow-x-auto">
            <table className="w-full text-[13.5px]">
              <thead><tr className="text-left text-muted">
                <th className="w-9 pl-3.5"><input type="checkbox" aria-label="Select all" checked={picked.length === rows.length} onChange={(e) => setSel(e.target.checked ? rows.map((r) => r.id) : [])} className="size-4 align-middle accent-[var(--crm)]" /></th>
                {cols.map((f) => <th key={f.id} aria-sort={sort?.key === f.key ? (sort.dir === 1 ? "ascending" : "descending") : undefined} className={clsx("font-normal px-3 h-10 whitespace-nowrap", isFresh(f) && "bg-brand-soft text-ink")}>
                  <button type="button" disabled={f.sensitive} onClick={() => setSort((s) => (s?.key !== f.key ? { key: f.key, dir: 1 } : s.dir === 1 ? { key: f.key, dir: -1 } : null))} className="inline-flex items-center gap-1 enabled:cursor-pointer enabled:hover:text-ink">{f.label}{f.sensitive && <Lock className="size-3" />}{sort?.key === f.key && (sort.dir === 1 ? " ↑" : " ↓")}{isFresh(f) && newBadge}</button>
                </th>)}
              </tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.id} className={clsx("cursor-pointer hover:bg-paper", picked.includes(r.id) && "bg-brand-soft")} onClick={() => app.open(mod, r.id)}>
                  <td className="pl-3.5 border-t border-line" onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label={`Select ${app.title(mod, r)}`} checked={picked.includes(r.id)} onChange={() => setSel((s) => (s.includes(r.id) ? s.filter((x) => x !== r.id) : [...s, r.id]))} className="size-4 align-middle accent-[var(--crm)]" /></td>
                  {cols.map((f, i) => { const v = show(f, r.data[f.key], ctx); return <td key={f.id} className={clsx("px-3 h-11 border-t border-line whitespace-nowrap max-w-[190px] truncate", i ? "text-ink-2" : "font-medium", isFresh(f) && "bg-brand-soft/60")}>{f.type === "select" && v ? <span className="inline-flex h-6 items-center px-2 rounded-full bg-brand-soft text-[13px] text-ink">{v}</span> : i === 0 ? <button type="button" className="cursor-pointer hover:underline">{v || "Untitled"}</button> : v}</td>; })}
                </tr>
              ))}</tbody>
            </table>
          </div>
        </Scroll>
      )}
    </>
  );
}

/** One record: edit its fields, its tasks and notes. With no record, the form for a new one. */
function RecordPanel({ app, mod, rec, onClose }: { app: App; mod: Module; rec?: Rec; onClose: () => void }) {
  const [form, setForm] = useState<Record<string, string>>(() => rec?.data ?? Object.fromEntries(mod.fields.map((f) => [f.key, f.key === mod.pipelineField ? f.options?.[0] ?? "" : ""])));
  const [owner, setOwner] = useState(rec?.owner ?? app.ctx.me);
  const [err, setErr] = useState<string>();
  const [task, setTask] = useState("");
  const [text, setText] = useState("");
  const one = mod.singular.toLowerCase(), set = (k: string, v: string) => setForm((x) => ({ ...x, [k]: v }));
  useEffect(() => { const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose(); document.addEventListener("keydown", esc); return () => document.removeEventListener("keydown", esc); }, [onClose]);
  const save = () => {
    const missing = mod.fields.find((f) => f.required && !form[f.key]?.trim());
    if (missing) return setErr(`${missing.label} is required.`);
    if (rec) app.edit(mod, (e) => ({ ...e, data: { ...e.data, [rec.id]: form }, owner: { ...e.owner, [rec.id]: owner } }));
    else app.edit(mod, (e) => ({ ...e, added: [{ id: `n${e.added.length}${e.gone.length}`, data: form, createdAt: new Date().toISOString(), owner }, ...e.added] }));
    app.say(rec ? "Saved in the preview." : `${mod.singular} added to the preview.`);
    onClose();
  };
  const tasks = rec ? app.tasks.filter((t) => t.mod === mod.key && t.rec === rec.id) : [], notes = rec ? app.notes.filter((n) => n.mod === mod.key && n.rec === rec.id) : [];
  const control = (f: Field) => {
    const v = form[f.key] ?? "", p = { id: `pv-${f.key}`, value: v, className: input };
    const opts = f.type === "relation" ? (() => { const to = app.schema.modules.find((m) => m.key === f.relation); return to ? app.recs(to).map((r) => app.title(to, r)) : []; })() : f.type === "user" ? [app.ctx.me, ...TEAM] : f.type === "rating" ? ["5", "4", "3", "2", "1"] : f.options ?? [];
    if (f.type === "multiselect") { const on = v ? v.split("; ") : []; return <div className="flex flex-wrap gap-1.5">{opts.map((o) => <button key={o} type="button" aria-pressed={on.includes(o)} onClick={() => set(f.key, opts.filter((x) => (x === o ? !on.includes(o) : on.includes(x))).join("; "))} className={clsx("h-8 px-3 rounded-full text-[13.5px] cursor-pointer", on.includes(o) ? navOn : "bg-paper")}>{o}</button>)}</div>; }
    if (["select", "relation", "user", "rating"].includes(f.type)) return <select {...p} onChange={(e) => set(f.key, e.target.value)} className={clsx(input, "preview-pick")}><option value="">None</option>{[...new Set(v && !opts.includes(v) ? [v, ...opts] : opts)].map((o) => <option key={o} value={o}>{show({ ...f, sensitive: false }, o, app.ctx)}</option>)}</select>;
    if (f.type === "checkbox") return <input id={p.id} type="checkbox" checked={v === "yes"} onChange={(e) => set(f.key, e.target.checked ? "yes" : "no")} className="size-5 accent-[var(--crm)]" />;
    if (f.type === "longtext") return <textarea {...p} onChange={(e) => set(f.key, e.target.value)} rows={3} className={clsx(input, "h-auto py-2")} />;
    return <input {...p} type={f.type === "date" ? "date" : f.type === "email" ? "email" : f.type === "number" || f.type === "currency" ? "number" : "text"} onChange={(e) => set(f.key, e.target.value)} />;
  };
  const name = rec ? app.title(mod, rec) : `New ${one}`;
  return (
    <div className={clsx("absolute inset-0 z-10 flex justify-end bg-ink/15 overflow-hidden", !app.mobile && "rounded-[18px]")} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-label={name} className={clsx("w-full h-full bg-white flex flex-col", !app.mobile && "max-w-[380px] rounded-[18px]")} style={{ animation: "fade-in .12s ease-out" }}>
        <div className="shrink-0 pl-4 pr-2 pt-2.5 pb-1 flex items-center gap-1"><h4 className="flex-1 min-w-0 text-[18px] font-medium tracking-[-0.02em] truncate">{name}</h4>
          {rec && <button type="button" onClick={() => { app.remove(mod, [rec.id]); app.say(`${mod.singular} deleted from the preview.`); onClose(); }} aria-label={`Delete this ${one}`} title="Delete" className="size-9 grid place-items-center rounded-full text-ink-2 hover:bg-paper cursor-pointer"><Trash2 className="size-4" /></button>}
          <button type="button" onClick={onClose} aria-label="Close" className="size-9 grid place-items-center rounded-full text-ink-2 hover:bg-paper cursor-pointer"><X className="size-4" /></button></div>
        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-2 space-y-3">
          {mod.fields.map((f) => { const isNew = app.fresh.has(`${mod.key}.${f.key}`); return (
            <div key={f.id} className={clsx(isNew && "rounded-[12px] bg-brand-soft -mx-2 px-2 py-1.5")}>
              <label htmlFor={f.type === "multiselect" ? undefined : `pv-${f.key}`} className="flex items-center gap-1 text-[13px] text-ink-2 mb-1">{f.label}{f.required && <span className="text-coral">*</span>}{f.sensitive && <Lock className="size-3" />}{isNew && <span className="ml-1 px-1.5 rounded-full bg-[var(--crm)] text-[var(--crm-ink)] text-[12px] font-medium">New</span>}</label>{control(f)}
            </div>
          ); })}
          <div><label htmlFor="pv-owner" className="block text-[13px] text-ink-2 mb-1">Record owner</label><select id="pv-owner" value={owner} onChange={(e) => setOwner(e.target.value)} className={clsx(input, "preview-pick")}>{[app.ctx.me, ...TEAM].map((o) => <option key={o}>{o}</option>)}</select></div>
          {rec && (
            <>
              <section className="pt-3 border-t border-line"><h5 className="text-[14.5px] font-medium">Tasks</h5>
                <ul className="mt-1">{tasks.map((t) => <li key={t.id} className="flex items-start gap-2 py-1.5 text-[14px]"><button type="button" aria-label={t.done ? "Mark as not done" : "Mark as done"} onClick={() => app.setTasks((x) => x.map((y) => (y.id === t.id ? { ...y, done: !y.done } : y)))} className="mt-0.5 cursor-pointer text-[var(--crm-text)]">{t.done ? <CheckCircle2 className="size-[18px]" /> : <Circle className="size-[18px]" />}</button><span className={clsx("flex-1 min-w-0", t.done && "line-through text-muted")}>{t.body}<span className="block text-[13px] text-muted">{t.who}</span></span>{!t.done && <DueText app={app} due={t.due} />}</li>)}</ul>
                <form onSubmit={(e) => { e.preventDefault(); if (!task.trim()) return; app.setTasks((x) => [...x, { id: `t${x.length + 1}`, mod: mod.key, rec: rec.id, body: task.trim(), due: app.today, who: app.ctx.me, done: false }]); setTask(""); }} className="mt-1 flex gap-1.5"><input value={task} onChange={(e) => setTask(e.target.value)} placeholder="Add a task for today" aria-label="New task" className={input} /><button type="submit" aria-label="Add task" className="size-10 shrink-0 grid place-items-center rounded-[12px] bg-paper cursor-pointer hover:bg-brand-soft"><Plus className="size-4" /></button></form>
              </section>
              <section className="pt-3 border-t border-line"><h5 className="text-[14.5px] font-medium">Notes</h5>
                <form onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; app.setNotes((x) => [{ mod: mod.key, rec: rec.id, body: text.trim() }, ...x]); setText(""); }} className="mt-1.5 flex gap-1.5"><input value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a note" aria-label="New note" className={input} /><button type="submit" aria-label="Add note" className="size-10 shrink-0 grid place-items-center rounded-[12px] bg-paper cursor-pointer hover:bg-brand-soft"><Plus className="size-4" /></button></form>
                {notes.map((n, i) => <p key={i} className="mt-1.5 rounded-[12px] bg-paper px-3 py-2 text-[14px] break-words"><span className="block text-[13px] text-muted">{app.ctx.me}, just now</span>{n.body}</p>)}
              </section>
            </>
          )}
        </div>
        <div className="shrink-0 px-4 pt-2 pb-3.5">
          {err && <p role="alert" className="text-[13.5px] text-[#a3261c] mb-2">{err}</p>}
          <button type="button" onClick={save} className="w-full h-11 rounded-full text-[15px] font-medium bg-[var(--crm)] text-[var(--crm-ink)] inline-flex items-center justify-center gap-1.5 cursor-pointer hover:brightness-95"><Check className="size-4" /> {rec ? "Save changes" : `Create ${one}`}</button>
          <p className="mt-1.5 text-[13px] text-muted text-center">Just for trying: your real CRM isn&rsquo;t changed.</p>
        </div>
      </div>
    </div>
  );
}

function Calendar({ app }: { app: App }) {
  const { schema, today, mobile } = app;
  const [month, setMonth] = useState(today.slice(0, 7));
  const [who, setWho] = useState("all");
  const items = [
    ...app.tasks.filter((t) => who === "all" || t.who === app.ctx.me).map((t) => ({ key: t.id, day: t.due, label: t.body, m: schema.modules.find((m) => m.key === t.mod)!, rec: t.rec, kind: t.done ? "done" : t.due < today ? "late" : "task" })),
    ...schema.modules.flatMap((m) => m.fields.filter((f) => f.type === "date" && !f.sensitive).flatMap((f) => app.recs(m).filter((r) => r.data[f.key] && (who === "all" || r.owner === app.ctx.me)).map((r) => ({ key: `${m.key}${r.id}${f.key}`, day: r.data[f.key], label: app.title(m, r), m, rec: r.id, kind: "date" })))),
  ];
  const tone: Record<string, string> = { date: "bg-brand-soft", late: "bg-[#fde5e2] text-[#8c1d15]", done: "text-muted line-through", task: "bg-white ring-1 ring-inset ring-line-strong" };
  const inMonth = items.filter((i) => i.day.startsWith(month)).sort((a, b) => a.day.localeCompare(b.day));
  const title = new Date(`${month}-01T00:00:00Z`).toLocaleString("en", { month: "long", year: "numeric", timeZone: "UTC" });
  const arrow = "size-9 grid place-items-center rounded-full bg-white hover:bg-paper cursor-pointer";
  return (
    <Scroll>
      <div className="flex flex-wrap items-center gap-2 pt-1 pb-3"><h3 className={h3}>{title}</h3><button type="button" aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))} className={arrow}><ChevronLeft className="size-4" /></button><button type="button" aria-label="Next month" onClick={() => setMonth(shiftMonth(month, 1))} className={arrow}><ChevronRight className="size-4" /></button>
        {month !== today.slice(0, 7) && <button type="button" onClick={() => setMonth(today.slice(0, 7))} className={pillBtn}>Today</button>}<div className="ml-auto"><Seg items={[["all", "Everyone"], ["me", "Mine"]]} on={who} set={setWho} /></div></div>
      {mobile ? (
        <ul className={box}>{inMonth.length === 0 ? <li className="text-[14px] text-muted">Nothing scheduled this month.</li> : inMonth.map((i) => <li key={i.key} className={line}><button type="button" onClick={() => app.open(i.m, i.rec)} className="w-full flex gap-3 py-2 text-left text-[14px] cursor-pointer"><span className="w-14 shrink-0 text-muted">{formatDayShort(i.day)}</span><span className="truncate">{i.label}</span></button></li>)}</ul>
      ) : (
        <div className="rounded-[20px] bg-white overflow-hidden">
          <div className="grid grid-cols-7 text-[13px] text-muted">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <span key={d} className="px-2.5 py-2">{d}</span>)}</div>
          {monthGrid(month).map((w) => <div key={w[0]} className="grid grid-cols-7 border-t border-line">{w.map((day) => {
            const list = items.filter((i) => i.day === day);
            return <div key={day} className={clsx("min-w-0 min-h-[84px] p-1.5 border-r border-line last:border-0", !day.startsWith(month) && "bg-paper")}>
              <span className={clsx("inline-grid place-items-center size-6 rounded-full text-[13px] tabular-nums", day === today ? navOn : "text-ink-2")}>{Number(day.slice(8))}</span>
              {list.slice(0, 2).map((i) => <button key={i.key} type="button" title={i.label} onClick={() => app.open(i.m, i.rec)} className={clsx("mt-0.5 block w-full truncate rounded-[7px] px-1.5 py-0.5 text-left text-[12.5px] cursor-pointer", tone[i.kind])}>{i.label}</button>)}
              {list.length > 2 && <span className="block px-1.5 text-[12.5px] text-muted">+{list.length - 2} more</span>}
            </div>;
          })}</div>)}
        </div>
      )}
    </Scroll>
  );
}

function Reports({ app }: { app: App }) {
  const { schema, ctx, mobile, today } = app;
  const [range, setRange] = useState<RangeKey>("6m");
  const [key, setKey] = useState(pipeOf(schema)?.m.key ?? schema.modules[0].key);
  const mod = schema.modules.find((m) => m.key === key) ?? schema.modules[0], rs = app.recs(mod), all = schema.modules.flatMap(app.recs), from = since(app, RANGES[range].days);
  const months = lastMonths(RANGES[range].months, new Date(`${today}T12:00:00Z`)).map((m) => ({ m, n: rs.filter((r) => r.createdAt.startsWith(m)).length })), peak = Math.max(1, ...months.map((x) => x.n));
  const open = app.tasks.filter((t) => !t.done), done = app.tasks.length - open.length, late = open.filter((t) => t.due < today).length;
  const people = [ctx.me, ...TEAM].map((who) => ({ who, open: open.filter((t) => t.mod === mod.key && t.who === who).length, done: app.tasks.filter((t) => t.done && t.mod === mod.key && t.who === who).length })).filter((p) => p.open + p.done);
  return (
    <Scroll>
      <div className="flex flex-wrap items-center gap-2 pt-1 pb-3"><h3 className={h3}>Reports</h3><div className={clsx(!mobile && "ml-auto")}><Seg items={(Object.keys(RANGES) as RangeKey[]).map((k) => [k, RANGES[k].label.replace("Last ", "")])} on={range} set={(v) => setRange(v as RangeKey)} /></div></div>
      <dl className={clsx(box, "grid gap-y-3", mobile ? "grid-cols-2" : "grid-cols-4")}>{([["Records", all.length, ""], ["Added in this period", all.filter((r) => r.createdAt >= from).length, ""], ["Open tasks", open.length, late ? `${late} overdue` : ""], ["Tasks done", done, `${Math.round((done / Math.max(1, app.tasks.length)) * 100)}% of all tasks`]] as const).map(([k, v, s]) => <div key={k}><dt className="text-[13.5px] text-muted">{k}</dt><dd className="text-[24px] leading-tight font-medium tracking-[-0.03em] tabular-nums">{v}</dd><dd className="text-[13px] text-muted">{s}</dd></div>)}</dl>
      <div className="my-2.5 flex flex-wrap gap-1.5">{schema.modules.map((m) => <button key={m.id} type="button" aria-pressed={m === mod} onClick={() => setKey(m.key)} className={clsx("h-9 px-3.5 rounded-full text-[13.5px] inline-flex items-center gap-1.5 cursor-pointer", m === mod ? "bg-ink text-white font-medium" : "bg-white text-ink-2")}><Icon name={m.icon} className="size-4" /> {m.name}</button>)}</div>
      <div className={clsx("grid gap-2.5", mobile ? "grid-cols-1" : "grid-cols-2")}>
        <section className={box}><h4 className={h4}>New {mod.name.toLowerCase()} per month</h4>
          <div role="img" aria-label={months.map((x) => `${x.m}: ${x.n}`).join(", ")} className="mt-3 h-36 flex items-end gap-2">{months.map((x) => <div key={x.m} className="flex-1 h-full flex flex-col justify-end items-center gap-1 text-[13px]"><span className="text-muted tabular-nums">{x.n}</span><span className={clsx("w-full max-w-12 rounded-[8px]", x.n ? "bg-[var(--crm)]" : "bg-brand-soft")} style={{ height: `${x.n ? Math.max(6, (x.n / peak) * 70) : 3}%` }} /><span className="text-muted">{new Date(`${x.m}-01T00:00:00Z`).toLocaleString("en", { month: "short", timeZone: "UTC" })}</span></div>)}</div></section>
        {mod.fields.filter((f) => f.type === "select" && f.options?.length && !f.sensitive).slice(0, 3).map((f) => { const value = f.key === mod.pipelineField ? mod.valueField : undefined; return (
          <section key={f.id} className={box}><h4 className={h4}>{mod.name} by {f.label.toLowerCase()}</h4><div className="mt-2.5 space-y-2.5 text-[13.5px]">{f.options!.map((o) => { const x = rs.filter((r) => r.data[f.key] === o); return <div key={o}><div className="flex justify-between gap-3 mb-1"><span className="truncate">{o}</span><span className="tabular-nums whitespace-nowrap">{x.length}{value && x.length > 0 && <span className="text-muted">, {formatMoney(sum(x, value), ctx.currency)}</span>}</span></div><div className="h-2.5 rounded-full bg-brand-soft overflow-hidden"><div className="h-full rounded-full bg-[var(--crm)]" style={{ width: `${(x.length / Math.max(1, rs.length)) * 100}%` }} /></div></div>; })}</div></section>
        ); })}
        <section className={clsx(box, !mobile && "col-span-2")}><h4 className={h4}>Tasks by person</h4>{!people.length ? <p className="mt-2 text-[14px] text-muted">No tasks on {mod.name.toLowerCase()} yet.</p> : <table className="mt-1.5 w-full text-[14px]"><thead><tr className="text-muted text-left"><th className="font-normal py-1.5">Person</th><th className="font-normal text-right">Open</th><th className="font-normal text-right">Done</th></tr></thead><tbody>{people.map((p) => <tr key={p.who} className="border-t border-line"><td className="py-2">{p.who}</td><td className="text-right tabular-nums">{p.open}</td><td className="text-right tabular-nums">{p.done}</td></tr>)}</tbody></table>}</section>
      </div>
    </Scroll>
  );
}

function Notifications({ app, read, onRead }: { app: App; read: boolean; onRead: () => void }) {
  const list = app.tasks.filter((t) => t.who === app.ctx.me).slice(0, 3);
  return (
    <Scroll>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pt-1 pb-3"><h3 className={h3}>Notifications</h3>{!read && <><span className="text-[14px] text-muted">2 unread</span><button type="button" onClick={onRead} className={clsx(pillBtn, "ml-auto")}><CheckCheck className="size-4" /> Mark all as read</button></>}</div>
      <ul className={box}>{list.map((t, i) => { const m = app.schema.modules.find((x) => x.key === t.mod)!, r = app.recs(m).find((x) => x.id === t.rec)!; return (
        <li key={t.id} className={line}><button type="button" onClick={() => app.open(m, r.id)} className="w-full flex items-start gap-3 py-2.5 text-left text-[14px] cursor-pointer"><span className={clsx("mt-1.5 size-2 shrink-0 rounded-full", !read && i < 2 && "bg-[var(--crm)]")} /><span className={clsx("flex-1 min-w-0", !read && i < 2 ? "font-medium" : "text-muted")}>{TEAM[i]} gave you a task on {app.title(m, r)}: {t.body}</span><span className="shrink-0 text-[13px] text-muted">{AGO[i + 1]}</span></button></li>
      ); })}</ul>
    </Scroll>
  );
}

function SearchAll({ app, q, setQ }: { app: App; q: string; setQ: (v: string) => void }) {
  const ql = q.trim().toLowerCase();
  const groups = ql.length < 2 ? [] : app.schema.modules.map((m) => ({ m, hits: app.recs(m).flatMap((r) => { const f = m.fields.find((x) => !x.sensitive && show(x, r.data[x.key], app.ctx).toLowerCase().includes(ql)); return f ? [{ r, f }] : []; }) })).filter((g) => g.hits.length);
  return (
    <Scroll>
      <h3 className={clsx(h3, "pt-1 pb-3")}>Search</h3>
      <label className="h-11 rounded-full bg-white px-4 flex items-center gap-2.5 text-[15px] ring-1 ring-transparent focus-within:ring-[var(--crm)]"><Search className="size-4 text-[var(--crm-text)]" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search every module" aria-label="Search every module" className="flex-1 min-w-0 bg-transparent outline-none placeholder:text-muted" /></label>
      {ql.length < 2 ? <p className="mt-3 px-1 text-[14px] text-muted">Type at least 2 letters to search every module at once.</p> : !groups.length ? <p className="mt-3 px-1 text-[14px] text-muted">Nothing matches “{q.trim()}”.</p> : groups.map(({ m, hits }) => (
        <section key={m.id} className={clsx(box, "mt-2.5")}><h4 className={clsx(h4, "flex items-center gap-2")}><Icon name={m.icon} className="size-4 text-[var(--crm-text)]" /> {m.name} <span className="text-muted font-normal">{hits.length}</span></h4>
          <ul className="mt-1">{hits.map(({ r, f }) => <li key={r.id} className={line}><button type="button" onClick={() => app.open(m, r.id)} className="w-full flex items-baseline gap-3 py-2 text-left text-[14px] cursor-pointer"><span className="font-medium truncate">{app.title(m, r)}</span>{f !== m.fields[0] && <span className="text-[13px] text-muted truncate">{f.label}: {show(f, r.data[f.key], app.ctx)}</span>}</button></li>)}</ul></section>
      ))}
    </Scroll>
  );
}
