"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { ArrowRight, Loader2, Search } from "lucide-react";
import { inkOn } from "@/lib/brand-color";

export interface PaletteHit { kind: string; title: string; sub: string; href: string; color?: string; round?: boolean }

/**
 * Ctrl K (or /): one search for everything. `fixed` is filtered here as you type; `remote`, if
 * given, asks the server and its answers come first.
 */
export function CommandPalette({ fixed, remote, placeholder }: {
  fixed: (PaletteHit & { words: string })[];
  remote?: (query: string) => Promise<PaletteHit[]>;
  placeholder: string;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{ q: string; hits: PaletteHit[] }>({ q: "", hits: [] });
  const [at, setAt] = useState(0);
  const term = q.trim().toLowerCase();

  const open = () => { setQ(""); setAt(0); if (!dialog.current?.open) dialog.current?.showModal(); };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // A question on screen is answered first.
      if (document.querySelector("[data-confirm-dialog],[aria-modal=true]")) return;
      const typing = (e.target as HTMLElement)?.closest?.("input,textarea,select,[contenteditable]");
      if ((e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !typing && !document.querySelector("dialog[open]"))) { e.preventDefault(); open(); }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!remote || term.length < 2) return;
    let stale = false;
    const t = setTimeout(() => { remote(term).then((hits) => { if (!stale) setFound({ q: term, hits }); }).catch(() => { if (!stale) setFound({ q: term, hits: [] }); }); }, 160);
    return () => { stale = true; clearTimeout(t); };
  }, [term, remote]);

  const waiting = !!remote && term.length >= 2 && found.q !== term;
  const list = useMemo<PaletteHit[]>(() => {
    const here = fixed.filter((p) => !term || term.split(/\s+/).every((w) => `${p.title} ${p.sub} ${p.words}`.toLowerCase().includes(w)));
    return remote && term.length >= 2 ? [...found.hits, ...here] : here.slice(0, term ? 20 : 7);
  }, [term, found, fixed, remote]);
  const cur = Math.min(at, Math.max(0, list.length - 1));
  const go = (h: PaletteHit | undefined) => { if (!h) return; dialog.current?.close(); router.push(h.href); };
  useEffect(() => { dialog.current?.querySelector(`#cmd-${cur}`)?.scrollIntoView({ block: "nearest" }); }, [cur]);

  return (
    <>
      <button type="button" onClick={open} aria-label={placeholder} aria-keyshortcuts="Control+K"
        className="h-10 max-md:size-11 max-md:!p-0 max-md:justify-center max-md:bg-white rounded-full bg-[#f0f4ff] text-[#55608a] text-[14.5px] inline-flex items-center gap-2.5 px-3 sm:pl-4 sm:pr-2.5 cursor-pointer border border-transparent hover:border-[#b9c8ff] xl:w-[300px]">
        <Search className="size-[18px] text-home-link" />
        <span className="hidden sm:inline max-md:!hidden flex-1 text-left">Find anything</span>
        <kbd className="hidden sm:inline max-md:!hidden tab:!hidden font-[inherit] text-[12px] rounded-lg bg-white text-[#33406f] px-2 py-0.5">Ctrl K</kbd>
      </button>
      <dialog ref={dialog} aria-label="Find anything" onClick={(e) => { if (e.target === dialog.current) dialog.current.close(); }}
        className="adm-dialog m-auto mt-[12vh] max-md:mt-3 w-[min(640px,calc(100vw-24px))] max-h-[70vh] rounded-[24px] bg-white text-[#10193f] p-0 overflow-hidden backdrop:bg-home/45">
        <div className="flex flex-col max-h-[70vh]">
          <div className="flex items-center gap-3 px-5 border-b border-[#e3e9fb]">
            {waiting ? <Loader2 className="size-5 animate-spin text-home-link" /> : <Search className="size-5 text-home-link" />}
            <input value={q} onChange={(e) => { setQ(e.target.value); setAt(0); }} autoFocus placeholder={placeholder}
              role="combobox" aria-expanded aria-controls="cmd-list" aria-activedescendant={list.length ? `cmd-${cur}` : undefined} aria-label={placeholder}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") { e.preventDefault(); setAt(Math.min(cur + 1, list.length - 1)); }
                if (e.key === "ArrowUp") { e.preventDefault(); setAt(Math.max(cur - 1, 0)); }
                if (e.key === "Enter") { e.preventDefault(); if (!waiting) go(list[cur]); }
              }}
              className="flex-1 min-w-0 h-16 bg-transparent text-[17px] outline-none placeholder:text-[#5c6792]" />
            <button type="button" onClick={() => dialog.current?.close()} className="text-[13px] text-[#55608a] hover:text-[#10193f] cursor-pointer">Close</button>
          </div>
          <div id="cmd-list" role="listbox" aria-label="Results" className="overflow-y-auto overscroll-contain p-2">
            {list.map((h, i) => (
              <div key={`${h.href}${i}`} id={`cmd-${i}`} role="option" aria-selected={i === cur} onMouseMove={() => { if (i !== cur) setAt(i); }} onClick={() => go(h)}
                className={clsx("flex items-center gap-3 px-3 h-14 rounded-2xl cursor-pointer", i === cur && "bg-[#eaf0ff]")}>
                <span className={clsx("size-9 shrink-0 grid place-items-center text-[14px] font-semibold", h.round ? "rounded-full bg-[#dbe4ff] text-home-link" : "rounded-xl", !h.round && !h.color && "bg-[#edf0fb] text-[#33406f]")} style={h.color ? { background: h.color, color: inkOn(h.color) } : undefined}>{h.title.charAt(0).toUpperCase()}</span>
                <span className="min-w-0 flex-1"><span className="block text-[14.5px] font-medium truncate">{h.title}</span><span className="block text-[13px] text-[#55608a] truncate">{h.sub}</span></span>
                <span className="text-[12.5px] text-[#55608a]">{h.kind}</span>
                <ArrowRight className={clsx("size-4 text-home-link", i !== cur && "invisible")} />
              </div>
            ))}
            {!list.length && !waiting && <p className="px-4 py-10 text-center text-[14px] text-[#55608a]">Nothing matches “{q.trim()}”. Try part of a name.</p>}
          </div>
          <span className="sr-only" aria-live="polite">{waiting ? "" : `${list.length} results`}</span>
        </div>
      </dialog>
    </>
  );
}
