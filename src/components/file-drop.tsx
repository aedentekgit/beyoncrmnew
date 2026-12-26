"use client";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { FileCheck2, Upload } from "lucide-react";

const size = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

/** A file box: click it or drop a file on it, and it shows what was picked. `compact` is one line, next to a button. */
export function FileDrop({ name = "file", label, prompt, hint, accept, required, compact }: {
  name?: string; label: string; prompt: string; hint?: string; accept?: string; required?: boolean; compact?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<{ name: string; size: number }>();
  const [over, setOver] = useState(false);
  // The form empties itself after it was sent, so the box does too.
  useEffect(() => {
    const form = input.current?.form, clear = () => setFile(undefined);
    form?.addEventListener("reset", clear);
    return () => form?.removeEventListener("reset", clear);
  }, []);
  const I = file ? FileCheck2 : Upload;
  return (
    <div onDragOver={() => setOver(true)} onDragLeave={() => setOver(false)} onDrop={() => setOver(false)}
      className={clsx("relative min-w-0 border border-dashed transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--crm,#131d4f)]",
        compact ? "flex-1 basis-[240px] h-11 rounded-[14px] px-3.5 flex items-center gap-2.5" : "w-full min-h-[148px] rounded-[20px] p-5 flex flex-col items-center justify-center text-center",
        over || file ? "border-[var(--crm,#131d4f)] bg-brand-soft" : "border-line-strong bg-paper hover:border-[var(--crm,#131d4f)]")}>
      {/* The real file field covers the box, so clicking and dropping both work without any script. */}
      <input ref={input} type="file" name={name} aria-label={label} accept={accept} required={required} title=""
        onChange={(e) => { const f = e.target.files?.[0]; setFile(f && { name: f.name, size: f.size }); }}
        className="absolute inset-0 z-10 size-full opacity-0 cursor-pointer" />
      <I aria-hidden className={clsx("shrink-0 text-[var(--crm-text,#2339a7)]", compact ? "size-[18px]" : "size-7")} />
      <span className={clsx("max-w-full truncate text-[15px]", compact ? "min-w-0" : "mt-2.5 text-[16px] font-medium")}>{file ? file.name : prompt}</span>
      {file ? <span className={clsx("shrink-0 text-[14px] text-muted", compact && "ml-auto")}>{size(file.size)}{!compact && ". Click to choose another."}</span> : hint && <span className={clsx("text-[14px] text-muted", compact && "hidden")}>{hint}</span>}
    </div>
  );
}
