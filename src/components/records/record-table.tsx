"use client";
import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import clsx from "clsx";
import { ArrowDown, ArrowUp, ArrowUpDown, Check, Loader2, Trash2, X } from "lucide-react";
import type { CardInfo } from "@/lib/record-card";
import { confirmDialog } from "../confirm-dialog";
import { CardBody } from "./record-card";

export interface Column { key: string; label: string; sortHref?: string; sorted?: "asc" | "desc"; mono?: boolean; /** Shown as a tag. */ chip?: boolean }
export interface Row { id: string; href: string; cells: string[]; /** The same record as a card, for phones and tablets held upright. */ card: CardInfo }
export interface BulkField { key: string; label: string; type: "select" | "checkbox"; options: string[]; required?: boolean }
type R = { error?: string; ok?: string } | undefined;

/**
 * The table view of a module. Column headers sort; with edit rights, rows can be selected for
 * bulk delete or for setting a choice / yes-no field on all of them at once.
 */
export function RecordTable({ columns, rows, editable, deletable = editable, bulkFields, onDelete, onSet, noun }: {
  columns: Column[];
  rows: Row[];
  editable: boolean;
  /** Show the bulk delete button. */
  deletable?: boolean;
  bulkFields: BulkField[];
  onDelete: (ids: string[]) => Promise<R>;
  onSet: (ids: string[], key: string, value: string) => Promise<R>;
  noun: { one: string; many: string };
}) {
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [picking, setPicking] = useState(false);
  const [msg, setMsg] = useState<R>();
  const [pending, start] = useTransition();
  const [fieldKey, setFieldKey] = useState(bulkFields[0]?.key ?? "");
  const field = bulkFields.find((f) => f.key === fieldKey);
  const values = field ? (field.type === "checkbox" ? ["yes", "no"] : field.options) : [];
  const [value, setValue] = useState("");
  const ids = useMemo(() => rows.map((r) => r.id), [rows]);

  // Rows change after a bulk action or a page/filter change: forget selections that are gone.
  useEffect(() => setSel((s) => new Set([...s].filter((x) => ids.includes(x)))), [ids]);
  useEffect(() => setValue(values[0] ?? ""), [fieldKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const all = rows.length > 0 && sel.size === rows.length;
  const toggle = (rid: string) => setSel((s) => { const n = new Set(s); if (n.has(rid)) n.delete(rid); else n.add(rid); return n; });
  const run = (fn: () => Promise<R>) => start(async () => { const r = await fn(); setMsg(r); if (r?.ok) { setSel(new Set()); setPicking(false); } });

  return (
    <div className="space-y-3">
      {editable && sel.size > 0 && (
        <div className="sticky top-4 z-20 max-md:fixed max-md:top-auto max-md:inset-x-3 max-md:bottom-[calc(100px+env(safe-area-inset-bottom))] rounded-[22px] bg-white px-4 py-3 flex flex-wrap items-center gap-2 text-[15px] shadow-[0_20px_44px_-20px_rgba(20,24,43,.45)]">
          <span className="font-medium px-1 max-md:mr-auto">{sel.size} selected</span>
          <button type="button" onClick={() => setSel(new Set())} className="inline-flex items-center gap-1 h-10 max-md:h-11 px-3 max-md:order-2 rounded-full text-muted hover:bg-black/[.04] cursor-pointer"><X className="size-3.5" /> Clear</button>
          <span className="max-md:hidden w-px h-5 bg-line mx-1" />
          {bulkFields.length > 0 && (
            <>
              <span className="md:hidden order-3 basis-full" />
              <span className="max-md:hidden text-muted">Set</span>
              <select value={fieldKey} onChange={(e) => setFieldKey(e.target.value)} aria-label="Field to change" className="field !h-10 !w-auto !text-[14.5px] max-md:!h-11 max-md:order-4 max-md:flex-1 max-md:min-w-0">
                {bulkFields.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
              </select>
              <span className="max-md:hidden text-muted">to</span>
              <select value={value} onChange={(e) => setValue(e.target.value)} aria-label="New value" className="field !h-10 !w-auto !text-[14.5px] max-w-[180px] max-md:!h-11 max-md:order-4 max-md:flex-1 max-md:min-w-0">
                {field?.type === "select" && !field.required && <option value="">(empty)</option>}
                {values.map((v) => <option key={v} value={v}>{field?.type === "checkbox" ? (v === "yes" ? "Yes" : "No") : v}</option>)}
              </select>
              <button type="button" disabled={pending} onClick={() => run(() => onSet([...sel], fieldKey, value))}
                className="inline-flex items-center gap-1 h-10 max-md:h-11 max-md:order-4 px-4 rounded-full font-medium text-[var(--crm-ink,#fff)] bg-[var(--crm,#0b0d12)] hover:brightness-95 disabled:opacity-50 cursor-pointer">
                {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />} Apply
              </button>
              <span className="max-md:hidden w-px h-5 bg-line mx-1" />
            </>
          )}
          <button type="button" disabled={pending} hidden={!deletable}
            onClick={async () => {
              const ids = [...sel];
              const ok = await confirmDialog({
                title: `Delete ${ids.length} ${ids.length === 1 ? noun.one : noun.many}?`,
                body: "Their notes, tasks and files are deleted too, for the whole team. This can't be undone.",
                confirmLabel: `Delete ${ids.length}`,
              });
              if (ok) run(() => onDelete(ids));
            }}
            className="inline-flex items-center gap-1 h-10 max-md:h-11 max-md:order-1 px-4 rounded-full font-medium text-coral hover:bg-coral-soft disabled:opacity-50 cursor-pointer">
            <Trash2 className="size-3.5" /> Delete
          </button>
        </div>
      )}
      {msg && (
        <p role={msg.error ? "alert" : "status"} className={clsx("text-sm", msg.error ? "text-coral" : "text-mint")}>{msg.error ?? msg.ok}</p>
      )}
      <div className="md:hidden tabup:block">
        {editable && (
          <div className="mb-2 flex items-center justify-between min-h-11 pl-1 text-[15px]">
            {picking ? <label className="inline-flex items-center gap-3 min-h-11"><input type="checkbox" checked={all} onChange={() => setSel(all ? new Set() : new Set(ids))} className="size-[22px] accent-[var(--crm,#131d4f)]" /> Select all</label> : <span className="text-muted">Tap one to open it</span>}
            <button type="button" data-picking={picking || undefined} onClick={() => { setPicking(!picking); setSel(new Set()); }} className="h-11 px-3 -mr-1 rounded-full font-medium text-[var(--crm-text,#2339a7)]">{picking ? "Done" : "Select"}</button>
          </div>
        )}
        <ul className="grid gap-2.5 tabup:grid-cols-2">
          {rows.map((r) => (
            <li key={r.id} className={clsx("rounded-[22px] bg-white flex", sel.has(r.id) && "ring-2 ring-[var(--crm)]")}>
              {picking ? (
                <label className="flex-1 min-w-0 flex items-center gap-3.5 p-4"><input type="checkbox" checked={sel.has(r.id)} onChange={() => toggle(r.id)} aria-label={`Select ${r.card.title}`} className="size-[22px] shrink-0 accent-[var(--crm,#131d4f)]" /><span className="flex-1 min-w-0"><CardBody c={r.card} /></span></label>
              ) : <Link href={r.href} className="block flex-1 min-w-0 rounded-[22px] p-4 active:bg-paper"><CardBody c={r.card} /></Link>}
            </li>
          ))}
        </ul>
      </div>
      <div className="card overflow-x-auto max-md:hidden tabup:hidden">
        <table className="w-full text-[15px]">
          <thead className="text-left text-[14px] text-muted">
            <tr>
              {editable && (
                <th className="w-10 pl-5 py-3.5">
                  <input type="checkbox" aria-label="Select all on this page" checked={all} onChange={() => setSel(all ? new Set() : new Set(ids))}
                    ref={(el) => { if (el) el.indeterminate = sel.size > 0 && !all; }} className="size-[18px] align-middle accent-[var(--crm,#131d4f)] cursor-pointer" />
                </th>
              )}
              {columns.map((c) => (
                <th key={c.key} className="px-4 py-3.5 font-normal whitespace-nowrap" aria-sort={c.sorted === "asc" ? "ascending" : c.sorted === "desc" ? "descending" : undefined}>
                  {c.sortHref ? (
                    <Link href={c.sortHref} className={clsx("group inline-flex items-center gap-1 hover:text-ink", c.sorted && "text-ink")}>
                      {c.label}
                      {c.sorted === "asc" ? <ArrowUp className="size-3" /> : c.sorted === "desc" ? <ArrowDown className="size-3" /> : <ArrowUpDown className="size-3 opacity-0 group-hover:opacity-60" />}
                    </Link>
                  ) : c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={clsx("border-t border-line hover:bg-paper", sel.has(r.id) && "bg-brand-soft")}>
                {editable && (
                  <td className="pl-5 py-4 w-10">
                    <input type="checkbox" aria-label="Select row" checked={sel.has(r.id)} onChange={() => toggle(r.id)} className="size-[18px] align-middle accent-[var(--crm,#131d4f)] cursor-pointer" />
                  </td>
                )}
                {r.cells.map((cell, i) => (
                  <td key={columns[i].key} className="px-4 py-4 whitespace-nowrap max-w-[280px] truncate">
                    {i === 0 ? <Link href={r.href} className="font-medium hover:underline">{cell || "Untitled"}</Link>
                      
                      : columns[i].chip && cell ? <span className="inline-flex h-7 items-center px-2.5 rounded-full bg-brand-soft text-[14px] text-ink">{cell}</span>
                      : <span className={columns[i].mono ? "font-mono text-[13px] text-muted" : "text-ink-2"}>{cell}</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
