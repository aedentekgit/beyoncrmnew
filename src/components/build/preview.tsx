"use client";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Loader2, Lock, Maximize2, Minimize2, Monitor, MousePointerClick, Smartphone, Sparkles } from "lucide-react";
import type { CrmSchema } from "@/lib/types";
import { crmTheme } from "@/lib/brand-color";
import { PreviewApp, type PreviewContext } from "./preview-app";

export function Preview({ schema, name, color, sel, onSelect, host, state, aside, ctx }: {
  schema: CrmSchema | null; name: string; color: string; sel?: string; onSelect?: (id: string) => void; host: string;
  /** empty: nothing built yet; building: the first draft is being made. */
  state?: "empty" | "choosing" | "building";
  /** The signed-in person and the CRM's own currency and dates, so the preview matches the real CRM. */
  ctx: PreviewContext;
  /** Shown at the end of the bar on top. */
  aside?: React.ReactNode;
}) {
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  // Without room for the computer layout (a phone, or a small window) the phone layout is used, and there's nothing to switch.
  const frame = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    if (!frame.current) return;
    const ro = new ResizeObserver(([e]) => { if (e.contentRect.width) setNarrow(e.contentRect.width < 640); });
    ro.observe(frame.current);
    return () => ro.disconnect();
  }, []);
  const mobile = narrow || device === "mobile";
  // The same preview, over the whole window. Esc closes an open record first, then this.
  const [full, setFull] = useState(false);
  useEffect(() => {
    if (!full) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && !frame.current?.querySelector("[role=dialog]")) setFull(false); };
    document.addEventListener("keydown", esc, true);
    return () => document.removeEventListener("keydown", esc, true);
  }, [full]);
  const mod = schema?.modules.find((m) => m.id === sel) ?? schema?.modules[0];

  // Fields added or changed since the last render (e.g. by an AI change) are shown as columns with a
  // "New" badge, and the preview jumps to the module they're in, so a change is always visible.
  const prev = useRef<CrmSchema | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  useEffect(() => {
    const before = prev.current;
    prev.current = schema;
    if (!before || !schema) return;
    const old = new Map(before.modules.flatMap((m) => m.fields.map((f) => [`${m.key}.${f.key}`, JSON.stringify([f.label, f.type, f.options, f.sensitive, f.required])] as const)));
    const oldMods = new Set(before.modules.map((m) => m.key));
    const added = schema.modules.find((m) => !oldMods.has(m.key));
    const changed = schema.modules.filter((m) => oldMods.has(m.key)).flatMap((m) => m.fields
      .filter((f) => old.get(`${m.key}.${f.key}`) !== JSON.stringify([f.label, f.type, f.options, f.sensitive, f.required])).map((f) => `${m.key}.${f.key}`));
    if (!changed.length && !added) return;
    setFresh(new Set(changed));
    const target = added ?? schema.modules.find((m) => changed.some((k) => k.startsWith(`${m.key}.`)));
    if (target && target.id !== mod?.id) onSelect?.(target.id);
  }, [schema]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={clsx("flex flex-col min-w-0", full ? "fixed inset-0 z-40 bg-white" : "h-full")}>
      <div className={clsx("@container shrink-0 px-5 sm:px-6", full ? "py-2.5" : "py-3")}><div className="flex items-center gap-3 sm:gap-4">
        <h2 className="text-[18px] tracking-[-0.02em] whitespace-nowrap">Live preview</h2>
        <div className={clsx("items-center rounded-full bg-[#eaf0ff] p-1", narrow ? "hidden" : "flex")} role="group" aria-label="Screen size">
          {([["desktop", Monitor], ["mobile", Smartphone]] as const).map(([d, I]) => (
            <button key={d} type="button" onClick={() => setDevice(d)} aria-label={d === "desktop" ? "Computer" : "Phone"} title={d === "desktop" ? "Computer" : "Phone"} aria-pressed={device === d}
              className={clsx("h-8 w-10 grid place-items-center rounded-full cursor-pointer transition-colors", device === d ? "bg-white text-home-link" : "text-muted hover:text-ink")}>
              <I className="size-[18px]" />
            </button>
          ))}
        </div>
        {!full && aside && <div className="ml-auto min-w-0">{aside}</div>}
        {schema && mod && (
          <button type="button" onClick={() => setFull(!full)} title={full ? "Exit full page (Esc)" : "See the preview on the full page"} aria-label={full ? "Exit full page" : "Full page"}
            className={clsx("shrink-0 h-10 rounded-full text-[15px] font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer", full ? "ml-auto px-5 bg-ink text-white hover:bg-ink-2" : clsx("bg-[#eaf0ff] hover:bg-[#dbe4ff] w-10 @[640px]:w-auto @[640px]:px-4", !aside && "ml-auto"))}>
            {full ? <><Minimize2 className="size-[18px]" /> Exit full page</> : <><Maximize2 className="size-[18px]" /> <span className="hidden @[640px]:inline">Full page</span></>}
          </button>
        )}
      </div></div>

      <div ref={frame} className={clsx("flex-1 min-h-0 overflow-auto pt-0", full ? "p-0" : "p-3 sm:p-5 sm:pt-0")}>
        <div className={clsx("mx-auto h-full min-h-[460px] border-line-strong bg-white", full && !mobile ? "border-t [zoom:1.12]" : "border", full && (narrow || !mobile) ? "rounded-none" : device === "mobile" && !narrow ? "rounded-[34px]" : "rounded-[20px]", "overflow-hidden flex flex-col transition-[max-width] duration-300",
          device === "mobile" && !narrow ? "max-w-[390px]" : "max-w-none", schema && mod && "crm-look !bg-[var(--crm-page)]")} style={schema && mod ? crmTheme(color) : undefined}>
          {/* Browser bar */}
          <div className="shrink-0 px-3 pt-2.5 flex justify-center min-w-0"><span className="min-w-0 h-7 px-3.5 rounded-full bg-white/80 text-[13px] text-muted inline-flex items-center gap-1.5"><Lock className="size-3 shrink-0" /> <span className="truncate">{host}</span></span></div>

          {!schema || !mod ? (
            <div className="relative flex-1 min-h-0 overflow-hidden">
              <GhostCrm mobile={mobile} />
              <div className="absolute inset-0 grid place-items-center p-6 bg-white/55">
                <div className="max-w-[380px] text-center rounded-[24px] bg-white px-8 py-7 shadow-[0_24px_60px_-24px_rgba(16,25,63,.35)]">
                  <span className="mx-auto size-14 rounded-[18px] bg-home text-white grid place-items-center">
                    {state === "building" ? <Loader2 className="size-6 animate-spin" /> : state === "choosing" ? <MousePointerClick className="size-6" /> : <Sparkles className="size-6" />}
                  </span>
                  <div className="mt-4 font-semibold text-[19px] tracking-[-0.02em]">
                    {state === "building" ? "Building your CRM…" : state === "choosing" ? "One last choice" : "Your CRM appears here"}
                  </div>
                  <p className="mt-1.5 text-[15px] text-muted leading-relaxed">
                    {state === "building" ? "Modules, fields and the pipeline appear here in a moment."
                      : state === "choosing" ? "Pick Quick CRM or Custom CRM on the left, and you'll see it take shape here."
                      : "Describe your business in the chat and watch it take shape."}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <PreviewApp schema={schema} name={name} mod={mod} onSelect={onSelect} mobile={mobile} fresh={fresh} ctx={ctx} />
          )}
        </div>
      </div>
    </div>
  );
}

/** A faded outline of a CRM (sidebar, toolbar, pipeline) shown behind the empty state. */
function GhostCrm({ mobile }: { mobile: boolean }) {
  const bar = "rounded bg-[#dbe4ff]/70";
  return (
    <div aria-hidden className={clsx("absolute inset-0 flex", mobile && "flex-col")}>
      <div className={clsx("shrink-0 bg-paper", mobile ? "h-11 border-b border-line flex items-center gap-2 px-3" : "w-[190px] border-r border-line p-4 space-y-3")}>
        {mobile ? [40, 56, 48].map((w) => <div key={w} className={clsx("h-5", bar)} style={{ width: w }} />) : (
          <>
            <div className="flex items-center gap-2 mb-5"><div className="size-6 rounded-md bg-brand/20" /><div className={clsx("h-3 w-24", bar)} /></div>
            {[80, 64, 72, 56].map((w, i) => <div key={i} className={clsx("h-3", bar)} style={{ width: `${w}%` }} />)}
          </>
        )}
      </div>
      <div className="flex-1 min-w-0 p-5">
        <div className="flex items-center gap-3 mb-5"><div className={clsx("h-4 w-32", bar)} /><div className={clsx("ml-auto h-7 w-20 rounded-lg", "bg-[#dbe4ff]/70")} /></div>
        <div className={clsx("grid gap-3", mobile ? "grid-cols-1" : "grid-cols-3")}>
          {(mobile ? [3] : [3, 2, 1]).map((n, c) => (
            <div key={c} className="rounded-xl bg-paper p-2.5 space-y-2">
              <div className={clsx("h-2.5 w-16 mb-3", bar)} />
              {Array.from({ length: n }, (_, i) => (
                <div key={i} className="rounded-lg bg-white border border-line p-2.5 space-y-1.5">
                  <div className={clsx("h-2.5 w-3/4", bar)} /><div className={clsx("h-2 w-1/2", bar)} />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
