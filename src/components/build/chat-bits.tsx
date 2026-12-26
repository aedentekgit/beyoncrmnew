"use client";
import clsx from "clsx";
import { ArrowUp, Sparkles } from "lucide-react";

export function Composer({ value, onChange, onSend, disabled, placeholder, rows = 2, hint }: {
  value: string; onChange: (v: string) => void; onSend: () => void; disabled?: boolean; placeholder: string; rows?: number; hint?: string;
}) {
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSend(); }}
      className="relative rounded-[22px] border border-line-strong bg-white focus-within:border-home-link focus-within:ring-4 focus-within:ring-home-link/15 transition">
      <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={rows} maxLength={4000} disabled={disabled} placeholder={placeholder} aria-label="Message"
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); onSend(); } }}
        className="block w-full resize-none bg-transparent px-4 pt-3.5 pb-1 max-md:pr-[62px] max-md:pb-3 text-[15.5px] leading-relaxed outline-none placeholder:text-faint disabled:opacity-60" />
      {hint && <p role="status" className="md:hidden px-4 pb-3 -mt-1 text-[14px] text-muted">{hint}</p>}
      <div className="flex items-center gap-2 px-2.5 pb-2.5 max-md:absolute max-md:right-0 max-md:bottom-0">
        <span className="max-md:hidden pl-1.5 text-[13.5px] text-muted">{hint ?? <span className="max-sm:hidden">Press Enter to send</span>}</span>
        <button type="submit" disabled={disabled || !value.trim()} aria-label="Send"
          className="ml-auto size-11 rounded-full bg-home text-white grid place-items-center hover:bg-home-hover transition disabled:bg-[#e4ebff] disabled:text-[#6f7aa3] disabled:cursor-not-allowed cursor-pointer">
          <ArrowUp className="size-5" />
        </button>
      </div>
    </form>
  );
}

export function Bot({ children, tone }: { children: React.ReactNode; tone?: "upgrade" | "error" | "live" }) {
  return (
    <div className="msg-in flex gap-3">
      <span className="max-md:hidden size-9 shrink-0 rounded-[12px] bg-[#e4ebff] text-home-link grid place-items-center"><Sparkles className="size-[18px]" /></span>
      <div className={clsx("min-w-0 text-[15px] leading-relaxed pt-1 whitespace-pre-wrap max-md:text-[16px] max-md:max-w-[90%] max-md:rounded-[20px] max-md:rounded-bl-[6px] max-md:px-4 max-md:py-3", !tone && "max-md:bg-paper",
        tone === "upgrade" && "rounded-[18px] bg-[#fff4dc] px-4 py-3 text-[#5c3e00]",
        tone === "error" && "rounded-[18px] bg-[#fde5e2] px-4 py-3 text-[#8c1d15]",
        tone === "live" && "rounded-[18px] bg-[#ddf5e8] px-4 py-3 text-[#0a5c40]")}>
        {children}
      </div>
    </div>
  );
}

export function User({ children }: { children: React.ReactNode }) {
  return <div className="msg-in flex justify-end"><div className="max-w-[85%] rounded-[20px] rounded-br-[6px] bg-[#e4ebff] text-ink max-md:bg-home max-md:text-white px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap">{children}</div></div>;
}
