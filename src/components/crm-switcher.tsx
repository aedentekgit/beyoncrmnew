"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Check, ChevronsUpDown } from "lucide-react";
import { inkOn } from "@/lib/brand-color";

/** Jumps to another CRM, staying on the same tab. */
export function CrmSwitcher({ current, crms }: { current: string; crms: { id: string; name: string; color: string; state: string }[] }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const tab = usePathname().split("/")[4];
  useEffect(() => {
    if (!open) return;
    const shut = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key !== "Escape" : box.current?.contains(e.target as Node)) return;
      setOpen(false);
      if (e instanceof KeyboardEvent) btn.current?.focus();
    };
    document.addEventListener("mousedown", shut);
    document.addEventListener("keydown", shut);
    return () => { document.removeEventListener("mousedown", shut); document.removeEventListener("keydown", shut); };
  }, [open]);
  return (
    <div ref={box} className="relative shrink-0">
      <button ref={btn} type="button" aria-expanded={open} aria-label="Switch to another CRM" title="Switch CRM" onClick={() => setOpen((o) => !o)}
        className={clsx("size-9 grid place-items-center rounded-full text-ink-2 cursor-pointer hover:bg-[#eaf0ff]", open && "bg-[#eaf0ff]")}><ChevronsUpDown className="size-[18px]" /></button>
      {open && (
        <ul className="absolute z-30 left-0 max-sm:-left-40 top-11 w-[290px] max-h-[380px] overflow-y-auto rounded-[22px] bg-white border border-[#dbe4ff] p-2 shadow-[0_28px_56px_-20px_rgba(16,25,63,.4)]">
          {crms.map((c) => (
            <li key={c.id}>
              <Link href={`/app/crm/${c.id}${tab ? `/${tab}` : ""}`} onClick={() => setOpen(false)} aria-current={c.id === current ? "true" : undefined} className="flex items-center gap-3 h-12 px-2.5 rounded-2xl hover:bg-paper">
                <span className="size-8 shrink-0 rounded-[10px] grid place-items-center text-[14px] font-medium" style={{ background: c.color, color: inkOn(c.color) }}>{c.name.slice(0, 1).toUpperCase()}</span>
                <span className="flex-1 min-w-0 truncate text-[15px] font-medium">{c.name}</span>
                {c.id === current ? <Check className="size-4 text-home-link" /> : <span className="text-[13px] text-muted">{c.state}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
