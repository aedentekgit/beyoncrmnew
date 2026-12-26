"use client";
import Link from "next/link";
import { createPortal } from "react-dom";
import { useEffect, useRef, useState, useTransition } from "react";
import clsx from "clsx";
import { Ban, Blocks, Fingerprint, Loader2, LogOut, MailCheck, MoreHorizontal, PanelRight, RotateCcw, Settings2, Trash2 } from "lucide-react";
import { confirmDialog, type ConfirmOptions } from "./confirm-dialog";

const ICONS = { ban: Ban, builder: Blocks, twofactor: Fingerprint, signout: LogOut, confirm: MailCheck, details: PanelRight, restore: RotateCcw, settings: Settings2, trash: Trash2 };
export interface MenuItem { label: string; icon: keyof typeof ICONS; href?: string; action?: () => Promise<void>; confirm?: ConfirmOptions; danger?: boolean }

/** The "more" button of a row or panel. The menu is drawn above everything, so a table can't cut it off. */
export function RowMenu({ label, items }: { label: string; items: MenuItem[] }) {
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const [pending, start] = useTransition();
  const W = 236;

  const toggle = () => {
    if (pos) return setPos(null);
    const r = btn.current!.getBoundingClientRect(), h = items.length * 42 + 16;
    setPos({ left: Math.max(8, Math.min(r.right - W, window.innerWidth - W - 8)), top: r.bottom + 6 + h > window.innerHeight ? Math.max(8, r.top - h - 6) : r.bottom + 6 });
  };
  const close = (focus = false) => { setPos(null); if (focus) btn.current?.focus(); };

  useEffect(() => {
    if (!pos) return;
    menu.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    const onDown = (e: MouseEvent) => { if (!menu.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setPos(null); };
    const away = () => setPos(null);
    document.addEventListener("mousedown", onDown);
    window.addEventListener("resize", away);
    window.addEventListener("scroll", away, true);
    return () => { document.removeEventListener("mousedown", onDown); window.removeEventListener("resize", away); window.removeEventListener("scroll", away, true); };
  }, [pos]);

  const onKey = (e: React.KeyboardEvent) => {
    const all = [...(menu.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])], i = all.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); e.stopPropagation(); close(true); }
    if (e.key === "ArrowDown") { e.preventDefault(); all[(i + 1) % all.length]?.focus(); }
    if (e.key === "ArrowUp") { e.preventDefault(); all[(i - 1 + all.length) % all.length]?.focus(); }
  };
  const run = async (it: MenuItem) => {
    close(true);
    if (it.confirm && !(await confirmDialog(it.confirm))) return;
    start(async () => { await it.action?.(); });
  };

  return (
    <>
      <button ref={btn} type="button" onClick={toggle} disabled={pending} aria-haspopup="menu" aria-expanded={!!pos} aria-label={label} title="More actions"
        className={clsx("size-9 shrink-0 grid place-items-center rounded-full text-[#33406f] hover:bg-[#dbe4ff] cursor-pointer disabled:opacity-60", pos && "bg-[#dbe4ff]")}>
        {pending ? <Loader2 className="size-[18px] animate-spin" /> : <MoreHorizontal className="size-[18px]" />}
      </button>
      {pos && createPortal(
        <div ref={menu} role="menu" aria-label={label} onKeyDown={onKey} style={{ ...pos, width: W }}
          className="fixed z-[90] rounded-[18px] bg-white border border-[#dbe4ff] p-2 shadow-[0_24px_48px_-20px_rgba(16,25,63,.4)]">
          {items.map((it) => {
            const I = ICONS[it.icon];
            const cls = clsx("flex w-full items-center gap-3 h-[42px] px-3 rounded-xl text-[14px] text-left cursor-pointer outline-none", it.danger ? "text-[#b3261e] hover:bg-[#fdecea] focus:bg-[#fdecea]" : "text-[#10193f] hover:bg-[#f0f4ff] focus:bg-[#f0f4ff]");
            return it.href
              ? <Link key={it.label} role="menuitem" tabIndex={-1} href={it.href} scroll={false} onClick={() => close()} className={cls}><I className="size-4 shrink-0" /> {it.label}</Link>
              : <button key={it.label} type="button" role="menuitem" tabIndex={-1} onClick={() => void run(it)} className={cls}><I className="size-4 shrink-0" /> {it.label}</button>;
          })}
        </div>, document.querySelector(".adm") ?? document.body)}
    </>
  );
}
