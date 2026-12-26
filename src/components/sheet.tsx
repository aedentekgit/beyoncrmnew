"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Loader2, Trash2, X } from "lucide-react";

/** A panel that slides up from the bottom, for phones and tablets. Tapping outside, swiping it down or Escape closes it. */
export function Sheet({ open, onClose, title, action, children }: { open: boolean; onClose: () => void; title: string; action?: ReactNode; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  const from = useRef<number | null>(null);
  useEffect(() => {
    const d = box.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={box} aria-label={title} className="sheet" onClose={onClose} onClick={(e) => { if (e.target === box.current) onClose(); }}>
      <div className="sheet-head" onTouchStart={(e) => { from.current = e.touches[0].clientY; }}
        onTouchEnd={(e) => { if (from.current !== null && e.changedTouches[0].clientY - from.current > 50) onClose(); from.current = null; }}>
        <span aria-hidden className="sheet-grip" />
        <div className="flex items-center gap-3">
          <h2 className="flex-1 min-w-0 truncate text-[20px] tracking-[-0.02em]">{title}</h2>
          {action}
          <button type="button" onClick={onClose} aria-label="Close" className="size-11 -mr-2 grid place-items-center rounded-full text-ink-2"><X className="size-5" /></button>
        </div>
      </div>
      <div className="sheet-body">{children}</div>
    </dialog>
  );
}

/** Deleting from a panel: the first tap asks, the second one does it. Put it inside the form that deletes. */
export function DeleteInSheet({ title, body, label = "Delete" }: { title: string; body: string; label?: string }) {
  const [sure, setSure] = useState(false);
  const { pending } = useFormStatus();
  const btn = "w-full min-h-[52px] rounded-[18px] text-[16.5px] font-medium inline-flex items-center justify-center gap-2.5 cursor-pointer";
  if (!sure) return <button type="button" onClick={() => setSure(true)} className={`${btn} bg-[#fde5e2] text-[#8c1d15]`}><Trash2 className="size-[18px]" /> {label}</button>;
  return (
    <div role="alertdialog" aria-label={title} className="rounded-[20px] bg-[#fde5e2] p-4 text-[#8c1d15]">
      <p className="text-[16.5px] font-medium">{title}</p><p className="mt-1 mb-4 text-[15px]">{body}</p>
      <div className="flex gap-2.5"><button type="button" onClick={() => setSure(false)} className={`${btn} bg-white text-ink`}>Keep it</button><button type="submit" disabled={pending} autoFocus className={`${btn} bg-[#b3261e] text-white`}>{pending && <Loader2 className="size-4 animate-spin" />} Delete</button></div>
    </div>
  );
}

/** A button and the panel it opens. What's in the panel can come from the server. */
export function SheetButton({ title, label, className, icon, children }: { title: string; label: string; className?: string; icon: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={label} aria-haspopup="dialog" className={className}>{icon}</button>
      <Sheet open={open} onClose={() => setOpen(false)} title={title}>{children}</Sheet>
    </>
  );
}
