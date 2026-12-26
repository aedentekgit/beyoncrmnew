"use client";
import Link from "next/link";
import { useOptimistic, useRef, useState, useTransition, type CSSProperties } from "react";
import clsx from "clsx";
import { ArrowRight, Ellipsis } from "lucide-react";
import { formatMoney, type CurrencyCode } from "@/lib/format";
import type { CardInfo } from "@/lib/record-card";
import { stageAfter, stageTone } from "@/lib/stage-tone";
import { CardBody } from "./records/record-card";

export const stageColor = stageTone;

export interface KCard { id: string; title: string; stage: string; sub?: string; value?: number; /** The same record as a card, for phones. */ card: CardInfo }

export function Kanban({ stages, cards, href, move, editable, money, currency = "USD" }: {
  stages: string[]; cards: KCard[]; href: string; color?: string; editable: boolean; money: boolean;
  /** The CRM's currency for column totals and card values. */
  currency?: CurrencyCode;
  move: (rid: string, stage: string) => Promise<void>;
}) {
  const [optimistic, setOptimistic] = useOptimistic(cards, (s, p: { id: string; stage: string }) => s.map((c) => (c.id === p.id ? { ...c, stage: p.stage } : c)));
  const [, start] = useTransition();
  const fmt = (n: number) => formatMoney(n, currency);
  // Records with an empty or retired stage get their own column instead of vanishing.
  const NONE = "\u0000none";
  const orphaned = optimistic.some((c) => !stages.includes(c.stage));
  const columns = orphaned ? [NONE, ...stages] : stages;
  const inStage = (st: string) => (st === NONE ? optimistic.filter((c) => !stages.includes(c.stage)) : optimistic.filter((c) => c.stage === st));
  const [moved, setMoved] = useState<string>();
  const moveTo = (id: string, stage: string) => { setMoved(id); start(async () => { setOptimistic({ id, stage }); await move(id, stage); }); };

  // Phones show one stage at a time: tap its name, or swipe.
  const [picked, setPicked] = useState<string>();
  const now = picked && columns.includes(picked) ? picked : columns.find((c) => inStage(c).length) ?? columns[0];
  const touch = useRef<{ x: number; y: number } | null>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const [side, setSide] = useState(1);
  const show = (st: string | undefined) => {
    if (!st) return;
    setSide(columns.indexOf(st) < columns.indexOf(now) ? -1 : 1);
    setPicked(st);
    const el = tabs.current?.children[columns.indexOf(st)] as HTMLElement | undefined;
    if (el && tabs.current) tabs.current.scrollTo({ left: el.offsetLeft - 60, behavior: "smooth" });
  };

  return (
    <div onTouchStart={(e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
      onTouchEnd={(e) => {
        const t = touch.current, dx = e.changedTouches[0].clientX - (t?.x ?? 0), dy = e.changedTouches[0].clientY - (t?.y ?? 0);
        touch.current = null;
        if (!t || window.innerWidth >= 768 || Math.abs(dx) < 60 || Math.abs(dy) > 45 || tabs.current?.contains(e.target as Node)) return;
        show(columns[columns.indexOf(now) + (dx < 0 ? 1 : -1)]);
      }}>
      <div ref={tabs} role="group" aria-label="Stage" className={clsx("md:hidden relative mb-3.5 rounded-[20px] bg-white p-1.5 text-center text-[14.5px] leading-tight", columns.length <= 4 ? "grid" : "flex overflow-x-auto [scrollbar-width:none]")} style={columns.length <= 4 ? { gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` } : undefined}>
        {columns.map((st) => (
          <button key={st} type="button" aria-pressed={st === now} onClick={() => show(st)} className={clsx("min-h-[52px] px-2 rounded-[15px]", columns.length > 4 && "shrink-0 px-4", st === now ? "bg-[var(--crm)] text-[var(--crm-ink)] font-medium" : "text-ink-2")}>
            <span className="block truncate">{st === NONE ? "No stage" : st}</span><span className="block mt-0.5 text-[13.5px] tabular-nums">{inStage(st).length}</span>
          </button>
        ))}
      </div>
      <div className="flex gap-3 overflow-x-auto pb-4" style={{ "--side": side } as CSSProperties}>
      {columns.map((st, ci) => {
        const none = st === NONE;
        const i = orphaned ? ci - 1 : ci;
        const cs = inStage(st);
        const total = cs.reduce((a, c) => a + (c.value ?? 0), 0);
        const next = none ? stages[0] : stageAfter(stages, st);
        return (
          <div key={st} className={clsx("stage-in w-[284px] shrink-0 rounded-[22px] bg-white/60 p-2.5 max-md:w-full max-md:bg-transparent max-md:p-0 tab:w-auto tab:min-w-[214px] tab:flex-1", st !== now && "max-md:hidden")}
            onDragOver={(e) => editable && !none && e.preventDefault()}
            onDrop={(e) => {
              if (none) return;
              const id = e.dataTransfer.getData("text/plain");
              if (id) moveTo(id, st);
            }}>
            <div className="flex items-center justify-between px-2 py-2 max-md:py-1">
              <span className="text-[15px] font-medium flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: none ? "#9aa0ad" : stageColor(st, i) }} />{none ? "No stage" : st}<span className="text-faint font-normal">{cs.length}</span></span>
              {money && <span className="text-[14px] tabular-nums text-muted tab:pl-2">{fmt(total)}</span>}
            </div>
            <div className="space-y-2 min-h-16 mt-1 max-md:space-y-2.5">
              {cs.length === 0 && <p className="md:hidden rounded-[22px] bg-white px-5 py-8 text-center text-[15.5px] text-muted">Nothing in {none ? "this column" : st} yet.</p>}
              {cs.map((c) => (
                <div key={c.id} className={clsx(moved === c.id && "settle-in", "max-md:rounded-[22px] max-md:bg-white tab:rounded-[18px] tab:bg-white")}>
                  <Link href={`${href}/${c.id}`} draggable={editable} onDragStart={(e) => e.dataTransfer.setData("text/plain", c.id)}
                    className={clsx("block rounded-[16px] bg-white p-3.5 hover:shadow-[0_14px_30px_-18px_rgba(20,24,43,.5)] transition-shadow max-md:p-4 max-md:shadow-none tab:shadow-none", editable && "cursor-grab active:cursor-grabbing")}>
                    <span className="md:hidden block"><CardBody c={c.card} hideStage /></span>
                    <span className="max-md:hidden block">
                      <span className="block text-[15px] font-medium">{c.title}</span>
                      {(c.sub || c.value != null) && <span className="text-[14px] text-muted mt-1 flex justify-between gap-2"><span className="truncate">{c.sub}</span>{money && c.value != null && <span className="tabular-nums text-ink-2">{fmt(c.value)}</span>}</span>}
                    </span>
                  </Link>
                  {/* Dragging doesn't work with a finger, so touch screens get buttons. */}
                  {editable && (
                    <div className="hidden max-md:flex tab:flex gap-2 px-4 pb-4 tab:px-3 tab:pb-3">
                      {next && <button type="button" onClick={() => moveTo(c.id, next)} className="flex-1 min-w-0 h-11 px-3 tab:px-2 rounded-[14px] bg-paper text-[15px] tab:text-[13.5px] font-medium inline-flex items-center justify-center gap-2 tab:gap-1"><span className="truncate"><span className="tab:hidden">Move to </span>{next}</span><ArrowRight className="size-4 shrink-0" /></button>}
                      <label className={clsx("relative h-11 rounded-[14px] bg-paper grid place-items-center", next ? "w-12 shrink-0" : "flex-1 text-[15px] font-medium")}>{next ? <Ellipsis className="size-5" /> : "Move to another stage"}
                        <select aria-label={`Move ${c.title} to another stage`} value={none ? "" : st} onChange={(e) => moveTo(c.id, e.target.value)} className="absolute inset-0 size-full opacity-0">{none && <option value="" disabled>No stage</option>}{stages.map((s) => <option key={s}>{s}</option>)}</select></label>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      })}
      </div>
    </div>
  );
}
