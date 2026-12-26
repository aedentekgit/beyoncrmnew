"use client";
import { glide } from "@/lib/motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import clsx from "clsx";
import {
  ArrowLeft, ArrowRight, Blocks, Briefcase, Building2, Check, Code2, ExternalLink, Eye, FileSpreadsheet, GraduationCap,
  Home, LayoutTemplate, Loader2, Lock, MessageSquare, RotateCcw, Rocket, Sparkles, Stethoscope, Truck, Undo2, X, Zap,
} from "lucide-react";
import type { ChatMessage, CrmSchema, PlanId } from "@/lib/types";
import type { BuildQuestion } from "@/lib/ai";
import { inkOn } from "@/lib/brand-color";
import { confirmDialog } from "../confirm-dialog";
import { Preview } from "./preview";
import type { PreviewContext } from "./preview-app";
import { Bot, Composer, User } from "./chat-bits";
import { Studio, type StudioSetup } from "./studio";
import { SchemaEditor } from "./schema-editor";
import { publish, saveSchema } from "@/app/app/actions";
import { confirmPublishChanges } from "../publish-preview";
import { chatChange, clearChat, createFromChat, createFromSheet, getQuestions } from "@/app/build/actions";
import { createCustomCrm } from "@/app/build/custom-actions";

export interface WorkspaceCrm {
  id: string; name: string; color: string; slug: string; host: string; status: "draft" | "live";
  schema: CrmSchema; chat: ChatMessage[];
}
export interface WorkspacePlan { id: PlanId; name: string; modules: number; canPublish: boolean }

const pill = "h-11 px-5 rounded-full text-[15px] font-medium inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors";

type Pane = "chat" | "modules" | "preview" | "studio";

/** Quick starts on the welcome screen: a click fills in a full description to edit. */
const STARTERS = [
  { icon: Home, label: "Real estate", text: "We're a real estate agency. Track property listings, buyer and seller enquiries, site visits, offers and closed deals." },
  { icon: Stethoscope, label: "Clinic", text: "A medical clinic: patients, appointments with doctors, treatments, invoices and follow-up reminders." },
  { icon: GraduationCap, label: "Coaching", text: "A coaching institute: student enquiries, counselling calls, batches, course fees and enrolment status." },
  { icon: Briefcase, label: "Agency", text: "A design agency: clients, projects with stages, proposals, invoices and monthly retainers." },
  { icon: Building2, label: "B2B sales", text: "B2B sales team: leads from our website and LinkedIn, companies, contacts and deals with a 6-stage pipeline." },
  { icon: Truck, label: "Wholesale", text: "A building materials wholesaler: contractor accounts, quotes, orders, deliveries and payment follow-ups." },
];

const EXAMPLES = [
  "We're a real estate agency in Pune. Track property listings, buyer enquiries, site visits and bookings.",
  "B2B software sales team: leads from our website and LinkedIn, companies, and deals with a 6-stage pipeline.",
  "A coaching institute: student enquiries, counselling calls, course fees and enrolment status.",
  "A building materials wholesaler: contractor accounts, quotes, orders and reorder reminders.",
];

export function Workspace({ crm, plan, aiOn, prompt, presetName, studio, initialPane, customOn, preview }: {
  /** null: a new CRM that the chat is about to build. */
  crm: WorkspaceCrm | null; plan: WorkspacePlan; aiOn: boolean; prompt?: string; presetName?: string;
  /** Who is signed in and how this CRM shows money and dates. */
  preview: PreviewContext;
  /** New CRMs can also be built as a Custom CRM (Totalum). */
  customOn?: boolean;
  /** Code Studio for an existing CRM. */
  studio?: StudioSetup; initialPane?: "studio";
}) {
  const router = useRouter();
  const [pane, setPane] = useState<Pane>(initialPane === "studio" && crm && studio ? "studio" : "chat");
  const [schema, setSchema] = useState<CrmSchema | null>(crm?.schema ?? null);
  const [name, setName] = useState(crm?.name ?? presetName ?? "");
  const [color, setColor] = useState(crm?.color ?? "#131D4F");
  const [status, setStatus] = useState(crm?.status ?? "draft");
  const [dirty, setDirty] = useState(false);
  const [sel, setSel] = useState<string | undefined>(crm?.schema.modules[0]?.id);
  const [toast, setToast] = useState<{ tone: "ok" | "error"; text: string; href?: string; hrefLabel?: string }>();
  const [saving, startSave] = useTransition();
  const [building, setBuilding] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const savedKeys = useMemo(() => new Set((crm?.schema.modules ?? []).flatMap((m) => m.fields.map((f) => f.key))), [crm]);
  const billing = crm ? `/app/crm/${crm.id}/billing` : "/app/settings/billing";

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(undefined), toast.href ? 9000 : 4000);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const update = (fn: (s: CrmSchema) => void) => {
    setSchema((s) => {
      if (!s) return s;
      const next = structuredClone(s);
      fn(next);
      return next;
    });
    setDirty(true);
  };

  const upgrade = async (why: "modules" | "publish") => {
    const ok = await confirmDialog(why === "publish"
      ? { title: "Publishing needs a paid plan", body: `On ${plan.name} you can build and preview your CRM as a draft. Pick a plan to put it live for your team. Your draft stays as it is.`, confirmLabel: "See plans", tone: "default" }
      : { title: plan.canPublish ? "More modules need a bigger plan" : "More modules need a paid plan", body: `${plan.name} includes ${plan.modules} module${plan.modules === 1 ? "" : "s"}. Upgrade to add more.`, confirmLabel: "See plans", tone: "default" });
    if (ok) router.push(`${billing}?need=${why}`);
  };

  const saveDraft = () => crm && schema && startSave(async () => {
    const r = await saveSchema(crm.id, schema, { name, color });
    if (r?.error) return setToast({ tone: "error", text: r.error });
    setDirty(false);
    setToast({ tone: "ok", text: "Draft saved" });
  });

  const doPublish = () => {
    if (!crm || !schema) return;
    if (!plan.canPublish) return void upgrade("publish");
    startSave(async () => {
      // Live CRMs: show what changes for the team before it goes live.
      if (status === "live") {
        const c = await confirmPublishChanges(crm.id, schema);
        if (c.error) return setToast({ tone: "error", text: c.error });
        if (!c.go) return;
      }
      if (dirty) {
        const r = await saveSchema(crm.id, schema, { name, color });
        if (r?.error) return setToast({ tone: "error", text: r.error });
        setDirty(false);
      }
      const p = await publish(crm.id);
      if (p?.error) return setToast({ tone: "error", text: p.error });
      setStatus("live");
      setToast({ tone: "ok", text: p?.ok ?? "Published", href: `/s/${crm.slug}`, hrefLabel: "Open CRM" });
    });
  };

  const host = crm?.host ?? "yourname.beyoncrm.app";
  const moduleCount = schema?.modules.length ?? 0;

  return (
    <div className="h-dvh flex flex-col text-ink">
      {/* Top bar: which CRM, what you're doing, and saving or publishing it */}
      <header className="bg-white border-b border-[#dbe4ff] shrink-0 max-md:pt-[max(12px,env(safe-area-inset-top))] px-3 sm:px-5 py-3 flex flex-wrap items-center gap-x-3 gap-y-2.5">
        <Link href={crm ? `/app/crm/${crm.id}` : "/app"} aria-label={crm ? "Back to this CRM" : "Back to home"} title="Back" className="size-11 shrink-0 grid place-items-center rounded-full bg-[#eaf0ff] text-home hover:bg-[#dbe4ff]"><ArrowLeft className="size-5" /></Link>
        <div className="min-w-0 flex items-center gap-3 max-lg:flex-1 max-sm:gap-2.5">
          <span className="size-11 shrink-0 rounded-[14px] grid place-items-center text-[18px] font-medium" style={{ background: color, color: inkOn(color) }}>{(name || "N").slice(0, 1).toUpperCase()}</span>
          <div className="min-w-0 flex-1">
            {crm ? (
              <input value={name} onChange={(e) => { setName(e.target.value); setDirty(true); }} maxLength={60} aria-label="CRM name" title="Click to rename"
                className="block w-full lg:w-[240px] h-7 px-1.5 -ml-1.5 rounded-lg bg-transparent text-[17px] font-medium tracking-[-0.015em] truncate hover:bg-[#f0f4ff] focus:bg-[#f0f4ff] outline-none focus:ring-2 focus:ring-home-accent" />
            ) : <div className="text-[17px] leading-7 font-medium tracking-[-0.015em] truncate">{name || "New CRM"}</div>}
            <div className="flex items-center gap-2 text-[13.5px] text-muted whitespace-nowrap" aria-live="polite">
              <span className={status === "live" ? "text-[#0a5c40] font-medium" : ""}>{status === "live" ? "Live" : "Draft"}</span>
              {crm && <span className="max-sm:hidden inline-flex items-center gap-1.5">{saving ? <><Loader2 className="size-3.5 animate-spin" /> Saving</> : dirty ? <span className="text-[#7a4b00]">Unsaved changes</span> : <><Check className="size-3.5 text-[#0a7a5a]" /> Saved</>}</span>}
            </div>
          </div>
        </div>

        <nav aria-label="Builder" className="max-lg:order-last max-lg:w-full lg:mx-auto flex gap-0.5 rounded-full bg-[#eaf0ff] p-1">
          <Switch icon={MessageSquare} on={pane === "chat"} onClick={() => setPane("chat")}>Chat</Switch>
          <Switch icon={Blocks} on={pane === "modules"} onClick={() => setPane("modules")} disabled={!schema}>Fields</Switch>
          <Switch icon={Eye} on={pane === "preview"} onClick={() => setPane("preview")} className="lg:hidden">Preview</Switch>
          {crm && studio && <Switch icon={studio.allowed ? Code2 : Lock} on={pane === "studio"} onClick={() => setPane("studio")}>Code Studio</Switch>}
        </nav>

        <div className="flex items-center gap-2 max-lg:ml-auto">
          {crm && status === "live" && <Link href={`/s/${crm.slug}`} target="_blank" className={clsx(pill, "max-md:hidden bg-[#eaf0ff] text-home hover:bg-[#dbe4ff]")}>Open <ExternalLink className="size-4" /></Link>}
          {crm && dirty && <button type="button" onClick={saveDraft} disabled={saving} className={clsx(pill, "max-sm:hidden bg-[#eaf0ff] text-home hover:bg-[#dbe4ff] disabled:opacity-60")}>Save draft</button>}
          <button type="button" onClick={doPublish} disabled={!crm || saving}
            className={clsx(pill, "bg-home text-white hover:bg-home-hover disabled:bg-[#e4ebff] disabled:text-[#55608a] disabled:cursor-not-allowed")}>
            {saving ? <Loader2 className="size-4 animate-spin" /> : plan.canPublish ? <Rocket className="size-4" /> : <Lock className="size-4" />}
            Publish{status === "live" && <span className="max-sm:hidden -ml-1">changes</span>}
          </button>
        </div>
      </header>

      <div className="flex-1 min-h-0 flex gap-3 px-3 sm:px-5 pt-3 sm:pt-4 pb-3 sm:pb-5 max-md:p-0">
        {pane === "studio" && crm && studio ? (
          <div className="view-in flex-1 min-w-0 flex rounded-[24px] overflow-hidden"><Studio crmId={crm.id} billing={billing} setup={studio} onExit={() => setPane("chat")} /></div>
        ) : (
          <>
            {/* Left: the chat, or the fields by hand */}
            <main id="main" className={clsx("min-w-0 shrink-0 flex flex-col rounded-[24px] max-md:rounded-none bg-white overflow-hidden",
              pane === "preview" ? "max-lg:hidden" : "max-lg:flex-1",
              pane === "modules" ? "lg:w-[560px] xl:w-[640px]" : "lg:w-[440px] xl:w-[520px]")}>
              {pane === "modules" && schema ? (
                <div className="view-in flex-1 min-h-0 overflow-y-auto p-5 sm:p-6">
                  <SchemaEditor schema={schema} savedKeys={savedKeys} update={update} sel={sel} setSel={setSel}
                    limit={plan.modules} planName={plan.name} onLimit={() => upgrade("modules")} color={color} setColor={(c) => { setColor(c); setDirty(true); }} />
                </div>
              ) : crm && schema ? (
                <Chat crm={crm} aiOn={aiOn} schema={schema} draft={{ name, color }} billing={billing}
                  onSchema={(s) => { setSchema(s); setDirty(false); setSel((cur) => (s.modules.some((m) => m.id === cur) ? cur : s.modules[0]?.id)); }}
                  onToast={setToast} />
              ) : (
                <NewChat freeModules={plan.modules} prompt={prompt} name={name} aiOn={aiOn} customOn={!!customOn} onBuilding={setBuilding} onChoosing={setChoosing} />
              )}
            </main>

            {/* Right: the CRM as your team will see it */}
            <section aria-label="Live preview" className={clsx("view-in flex-1 min-w-0 rounded-[24px] max-md:rounded-none bg-white overflow-hidden", pane === "preview" ? "max-lg:block" : "max-lg:hidden")}>
              <Preview schema={schema} name={name} color={color} sel={sel} onSelect={setSel} host={host} ctx={preview} state={building ? "building" : choosing ? "choosing" : "empty"}
                aside={<PlanMeter plan={plan} used={moduleCount} href={`${billing}?need=${plan.canPublish ? "modules" : "publish"}`} />} />
            </section>
          </>
        )}
      </div>

      {toast && (
        <div role="status" className={clsx("toast-in fixed bottom-7 left-1/2 -translate-x-1/2 z-50 max-w-[min(92vw,560px)] flex items-center gap-3 rounded-full px-5 py-3.5 text-[15px] shadow-[0_12px_30px_-10px_rgba(0,0,0,.35)]",
          toast.tone === "ok" ? "bg-ink text-white" : "bg-coral text-white")}>
          {toast.tone === "ok" ? <Check className="size-4 shrink-0" /> : <X className="size-4 shrink-0" />}
          <span>{toast.text}</span>
          {toast.href && <Link href={toast.href} target="_blank" className="shrink-0 underline underline-offset-2 font-medium">{toast.hrefLabel}</Link>}
          {toast.tone === "error" && /paid plan/.test(toast.text) && <Link href={`${billing}?need=publish`} className="shrink-0 underline underline-offset-2 font-medium">See plans</Link>}
        </div>
      )}
    </div>
  );
}

// ---- Chat on an existing CRM ---------------------------------------------------------------

function Chat({ crm, aiOn, schema, draft, billing, onSchema, onToast }: {
  crm: WorkspaceCrm; aiOn: boolean; schema: CrmSchema; draft: { name: string; color: string }; billing: string;
  onSchema: (s: CrmSchema) => void; onToast: (t: { tone: "ok" | "error"; text: string }) => void;
}) {
  const [chat, setChat] = useState<ChatMessage[]>(crm.chat);
  const [text, setText] = useState("");
  const [sending, setSending] = useState<string>();
  const [error, setError] = useState<string>();
  const [undo, setUndo] = useState<{ schema: CrmSchema; afterId: string }>();
  const [, startUndo] = useTransition();
  const end = useRef<HTMLDivElement>(null);
  const seen = useRef(false);
  useEffect(() => { end.current?.scrollIntoView({ block: "end", behavior: seen.current ? glide() : "auto" }); seen.current = true; }, [chat.length, sending]);

  const first = schema.modules[0];
  const piped = schema.modules.find((m) => m.pipelineField);
  const ideas = [
    first && `Add a GST number field to ${first.name}`,
    piped && `Add a “Lost reason” choice to ${piped.name}`,
    "Make phone numbers encrypted",
    `Add a ${schema.modules.length >= 3 ? "Follow-ups" : "Tasks"} module`,
  ].filter(Boolean) as string[];

  const send = async (raw = text) => {
    const msg = raw.trim();
    if (!msg || sending) return;
    setSending(msg);
    setText("");
    setError(undefined);
    const before = schema;
    const r = await chatChange(crm.id, { schema, ...draft }, msg);
    setSending(undefined);
    if (r.error) { setError(r.error); setText(msg); return; }
    if (r.chat) setChat(r.chat);
    if (r.schema) {
      onSchema(r.schema);
      setUndo({ schema: before, afterId: r.chat?.at(-1)?.id ?? "" });
    }
  };

  const undoLast = () => undo && startUndo(async () => {
    const r = await saveSchema(crm.id, undo.schema, draft);
    if (r?.error) return onToast({ tone: "error", text: r.error });
    onSchema(undo.schema);
    setUndo(undefined);
    onToast({ tone: "ok", text: "Last AI change undone" });
  });

  return (
    <div className="view-in flex-1 min-h-0 flex flex-col">
      <div className="shrink-0 px-5 sm:px-6 pt-5 pb-3 flex items-center justify-between">
        <h2 className="text-[18px] tracking-[-0.02em]">What should change?</h2>
        {chat.length > 0 && (
          <button type="button" className="h-9 px-3 -mr-2 rounded-full text-[14px] text-muted hover:text-ink hover:bg-paper inline-flex items-center gap-1.5 cursor-pointer"
            onClick={async () => {
              if (!(await confirmDialog({ title: "Clear the conversation?", body: "Only the chat is cleared. Your CRM and its draft stay as they are.", confirmLabel: "Clear chat", tone: "default" }))) return;
              await clearChat(crm.id);
              setChat([]);
              setUndo(undefined);
            }}>
            <RotateCcw className="size-4" /> Clear
          </button>
        )}
      </div>

      <div className="chat-scroll flex-1 min-h-0 overflow-y-auto px-5 sm:px-6 py-3 space-y-5">
        {chat.length === 0 && !sending && (
          <Bot>Your CRM is ready to shape. Tell me what to change, and I&rsquo;ll update the draft. Nothing goes live until you publish.</Bot>
        )}
        {chat.map((m) => m.role === "user" ? <User key={m.id}>{m.text}</User> : (
          <Bot key={m.id} tone={m.tone}>
            {m.text}
            {m.tone === "upgrade" && (
              <Link href={`${billing}?need=modules`} className="mt-3 w-fit h-10 px-4 rounded-full bg-home text-white text-[14.5px] font-medium flex items-center gap-1.5 hover:bg-home-hover">
                <Zap className="size-3.5" /> See plans
              </Link>
            )}
            {undo?.afterId === m.id && (
              <button type="button" onClick={undoLast} className="mt-2.5 h-9 px-3.5 rounded-full bg-[#eaf0ff] flex items-center gap-1.5 text-[14px] font-medium hover:bg-[#dbe4ff] cursor-pointer"><Undo2 className="size-4" /> Undo this change</button>
            )}
          </Bot>
        ))}
        {sending && (
          <>
            <User>{sending}</User>
            <Bot><span className="inline-flex items-center gap-2 text-muted"><Loader2 className="size-4 animate-spin" /> Updating your CRM…</span></Bot>
          </>
        )}
        <div ref={end} />
      </div>

      <div className="shrink-0 p-4 sm:p-5 pt-3 sm:pt-3 max-md:pb-[max(16px,env(safe-area-inset-bottom))]">
        {!sending && chat.length < 6 && (
          <div className="flex gap-1.5 overflow-x-auto pb-3 [scrollbar-width:none]">
            {ideas.map((x) => (
              <button key={x} type="button" onClick={() => setText(x)} disabled={!aiOn}
                className="shrink-0 h-9 px-3.5 rounded-full bg-[#eaf0ff] text-[14px] text-ink hover:bg-[#dbe4ff] cursor-pointer disabled:opacity-60">{x}</button>
            ))}
          </div>
        )}
        {error && <p role="alert" className="mb-2 text-[14px] text-coral">{error}</p>}
        <Composer value={text} onChange={setText} onSend={() => send()} disabled={!!sending}
          placeholder={aiOn ? "Ask for a change, e.g. “Add a follow-up date to Leads”" : "AI isn't connected yet. Use Fields to edit by hand."} />
      </div>
    </div>
  );
}

// ---- Chat for a new CRM: describe → quick questions → build ----------------------------------

function NewChat({ freeModules, prompt: initial, name, aiOn, customOn, onBuilding, onChoosing }: {
  freeModules: number; prompt?: string; name: string; aiOn: boolean; customOn: boolean; onBuilding: (b: boolean) => void; onChoosing: (b: boolean) => void;
}) {
  const router = useRouter();
  const [prompt, setPrompt] = useState(initial?.trim() || "");
  const [text, setText] = useState("");
  const [phase, setPhase] = useState<"describe" | "questions" | "choose" | "building">(initial?.trim() ? "questions" : "describe");
  const [kind, setKind] = useState<"quick" | "custom">("quick");
  useEffect(() => { onChoosing(phase === "choose"); }, [phase, onChoosing]);
  const [qs, setQs] = useState<BuildQuestion[] | null>(null);
  const [answers, setAnswers] = useState<{ q: string; a: string }[]>([]);
  const [own, setOwn] = useState("");
  const [error, setError] = useState<string>();
  const [ex, setEx] = useState(0);
  const [aiError, setAiError] = useState<string>();
  const end = useRef<HTMLDivElement>(null);
  const asked = useRef(false);
  const sheet = useRef<HTMLInputElement>(null);
  const [sheetBusy, setSheetBusy] = useState(false);
  const [sheetError, setSheetError] = useState<string>();

  const fromSheet = async (file: File | undefined) => {
    if (!file) return;
    setSheetBusy(true); setSheetError(undefined); onBuilding(true);
    const fd = new FormData();
    fd.set("file", file);
    if (name) fd.set("name", name);
    const r = await createFromSheet(fd).catch(() => ({ error: "Something went wrong. Try again." } as { id?: string; error?: string }));
    if (r.id) return router.replace(`/build/${r.id}`);
    onBuilding(false); setSheetBusy(false);
    setSheetError(r.error ?? "Something went wrong. Try again.");
    if (sheet.current) sheet.current.value = "";
  };

  // The description arrives in the URL from the home page; keep it out of the address bar after that.
  useEffect(() => { if (initial) window.history.replaceState(null, "", "/build"); }, [initial]);
  useEffect(() => {
    if (phase !== "questions" || asked.current || !prompt) return;
    asked.current = true;
    getQuestions(prompt).then((r) => { setQs(r.questions); setAiError(r.error); }).catch(() => setQs([]));
  }, [phase, prompt]);
  // Follow the conversation, but let the welcome screen start at its top.
  useEffect(() => { if (phase !== "describe") end.current?.scrollIntoView({ block: "end", behavior: glide() }); }, [answers.length, qs, phase, error]);

  const build = async (all: { q: string; a: string }[], how: "quick" | "custom" = "quick") => {
    setKind(how);
    setPhase("building");
    onBuilding(true);
    setError(undefined);
    const input = { prompt, answers: all, name: name || undefined };
    const r = await (how === "custom" ? createCustomCrm(input) : createFromChat(input)).catch(() => ({ error: "Something went wrong. Try again." } as { id?: string; error?: string }));
    if (r.id) return router.replace(`/build/${r.id}`);
    onBuilding(false);
    setPhase(customOn ? "choose" : "questions");
    setError(r.error ?? "Something went wrong. Try again.");
  };
  // With Custom CRMs switched on, ask how to build once the questions are done.
  const finish = (all: { q: string; a: string }[]) => (customOn ? setPhase("choose") : void build(all));

  const answer = (a: string) => {
    if (!qs) return;
    const next = [...answers, { q: qs[answers.length].q, a }];
    setAnswers(next);
    setOwn("");
    if (next.length >= qs.length) finish(next);
  };

  const current = qs && answers.length < qs.length && phase === "questions" && !error ? qs[answers.length] : null;

  return (
    <div className="view-in flex-1 min-h-0 flex flex-col">
      <div className="shrink-0 px-5 sm:px-6 pt-5 max-md:pt-4 pb-2 max-md:pb-1">
        <Steps at={phase === "describe" ? 0 : phase === "questions" ? 1 : 2} />
      </div>

      <div className="chat-scroll flex-1 min-h-0 overflow-y-auto px-5 sm:px-6 py-3 space-y-5">
        {phase === "describe" && !prompt ? (
          <div className="pt-3 sm:pt-5">
            <h2 className="text-[28px] sm:text-[32px] leading-[1.1] tracking-[-0.035em]">What should your CRM do?</h2>
            <p className="mt-2.5 text-[15.5px] text-muted leading-relaxed">Tell me about your business and how your team works. I&rsquo;ll ask two or three quick questions, then build it.</p>
            {!aiOn && <p className="mt-3 rounded-[16px] bg-[#fff4dc] px-4 py-3 text-[14.5px] leading-snug text-[#6b4200]">The AI isn&rsquo;t connected yet, so I&rsquo;ll use the template closest to what you write.</p>}
            <h3 className="mt-7 text-[15px] font-medium">Start from an example</h3>
            <div className="mt-3 grid grid-cols-2 md:max-lg:grid-cols-3 gap-2">
              {STARTERS.map(({ icon: I, label, text: full }) => (
                <button key={label} type="button" onClick={() => setText(full)} aria-pressed={text === full}
                  className={clsx("h-12 max-lg:h-[52px] pl-3.5 pr-4 rounded-[17px] inline-flex items-center gap-2.5 text-[15px] max-lg:text-[16px] cursor-pointer transition-colors", text === full ? "bg-home text-white" : "bg-[#eaf0ff] hover:bg-[#dbe4ff]")}>
                  <I className={clsx("size-[18px]", text === full ? "text-white" : "text-home-link")} /> {label}
                </button>
              ))}
            </div>
            <h3 className="mt-7 text-[15px] font-medium">Or bring your spreadsheet</h3>
            <input ref={sheet} type="file" accept=".csv,.tsv,.txt,text/csv" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => void fromSheet(e.target.files?.[0])} />
            <button type="button" onClick={() => sheet.current?.click()} disabled={sheetBusy}
              className="mt-3 w-full flex items-center gap-3.5 rounded-[20px] border-2 border-dashed border-[#b9c8ff] px-4 py-3.5 text-left cursor-pointer hover:bg-paper disabled:opacity-60 disabled:cursor-wait">
              <span className="size-11 shrink-0 rounded-[14px] bg-[#ddf5e8] text-[#0a5c40] grid place-items-center">{sheetBusy ? <Loader2 className="size-5 animate-spin" /> : <FileSpreadsheet className="size-5" />}</span>
              <span className="min-w-0">
                <span className="block text-[15px] font-medium">{sheetBusy ? "Building from your sheet" : "Upload a CSV file"}</span>
                <span className="block text-[14px] text-muted leading-snug">Columns become fields, rows become records. Excel and Google Sheets can save as CSV.</span>
              </span>
            </button>
            {sheetError && <p role="alert" className="mt-2.5 text-[14px] text-coral">{sheetError}</p>}
          </div>
        ) : (
          <Bot>Hi! Describe your business and how your team works. I&rsquo;ll ask a few quick questions, then build your CRM. You&rsquo;ll see it on the right and can change anything before it goes live.</Bot>
        )}
        {prompt && <User>{prompt}</User>}
        {prompt && phase !== "describe" && <Bot>I&rsquo;ll ask a couple of quick questions so the CRM fits how you work.</Bot>}
        {prompt && !qs && phase === "questions" && <Bot><span className="inline-flex items-center gap-2 text-muted"><Loader2 className="size-4 animate-spin" /> Thinking…</span></Bot>}
        {aiError && qs && <Bot tone="error">The AI couldn&rsquo;t answer, so these are general questions. {aiError}</Bot>}
        {answers.map((x, i) => (
          <div key={i} className="space-y-4"><Bot>{x.q}</Bot><User>{x.a || <span className="text-muted italic">Skipped</span>}</User></div>
        ))}

        {current && qs && (
          <div key={answers.length} className="msg-in rounded-[22px] bg-paper p-4 sm:p-5">
            <p className="text-[14px] text-muted">Question {answers.length + 1} of {qs.length}</p>
            <h3 className="mt-1 text-[18px] font-medium leading-snug tracking-[-0.015em]">{current.q}</h3>
            <div className="mt-4 space-y-2">
              {current.options.map((o) => (
                <button key={o} type="button" onClick={() => answer(o)}
                  className="group w-full min-h-12 flex items-center justify-between gap-3 rounded-[16px] bg-white px-4 py-2.5 text-left text-[15px] cursor-pointer ring-1 ring-transparent hover:ring-home-link">
                  {o} <ArrowRight className="size-4 shrink-0 text-[#8b97c2] group-hover:text-home-link" />
                </button>
              ))}
              <form onSubmit={(e) => { e.preventDefault(); if (own.trim()) answer(own.trim()); }} className="flex gap-2">
                <input value={own} onChange={(e) => setOwn(e.target.value)} maxLength={300} placeholder="Or type your own answer" aria-label="Your own answer"
                  className="flex-1 min-w-0 h-12 rounded-[16px] border border-line-strong bg-white px-4 text-[15px] outline-none focus:border-home-link focus:ring-4 focus:ring-home-link/15" />
                {own.trim() && <button type="submit" className="h-12 px-5 rounded-[16px] bg-home text-white text-[15px] font-medium cursor-pointer hover:bg-home-hover">Next</button>}
              </form>
            </div>
            <div className="mt-3 flex justify-between text-[14.5px]">
              <button type="button" onClick={() => answer("")} className="h-10 px-3 -ml-3 rounded-full text-muted hover:text-ink hover:bg-white cursor-pointer">Skip this one</button>
              <button type="button" onClick={() => finish(answers)} className="h-10 px-3 -mr-3 rounded-full font-medium text-home-link hover:bg-white cursor-pointer">Skip all and build</button>
            </div>
          </div>
        )}

        {phase === "choose" && !error && (
          <div className="space-y-3">
            <Bot>Thanks, I have what I need. How should I build it?</Bot>
            <BuildChoice tone="quick" icon={Zap} title="Quick CRM" tag="Ready in seconds" badge="Recommended"
              text="A ready-to-use CRM that runs in BeyonCRM. Shape it any time by chat or by hand."
              points={["Modules, fields and a sales pipeline", "Team roles, security and audit log built in", "Change it instantly, publish when ready"]}
              free={`Free: up to ${freeModules} module${freeModules === 1 ? "" : "s"}`} cta="Build Quick CRM" onClick={() => void build(answers, "quick")} />
            <BuildChoice tone="custom" icon={Code2} title="Custom CRM" tag="A few minutes"
              text="The AI writes a complete CRM app just for you, with any screen or workflow you describe."
              points={["Dashboards, calendars, portals, anything", "Change it by chat, with versions to go back", "Its own sign-in, database and web address"]}
              free="Free: first version + 2 changes" cta="Build Custom CRM" onClick={() => void build(answers, "custom")} />
            <p className="px-1 text-[14px] text-muted">Not sure? Start with Quick CRM. You can build a Custom CRM later.</p>
          </div>
        )}
        {phase === "building" && (
          <Bot><span className="inline-flex items-center gap-2"><Loader2 className="size-4 animate-spin text-brand" /> {kind === "custom" ? "Starting your Custom CRM…" : "Building your CRM: modules, fields and pipeline…"}</span></Bot>
        )}
        {error && (
          <Bot tone="error">
            {error}
            <button type="button" onClick={() => (customOn ? (setError(undefined), setPhase("choose")) : void build(answers))} className="mt-2.5 h-9 px-3.5 rounded-full bg-white flex items-center gap-1.5 text-[14px] font-medium text-ink cursor-pointer"><RotateCcw className="size-4" /> Try again</button>
          </Bot>
        )}
        <div ref={end} />
      </div>

      {phase === "describe" && (
        <div className="shrink-0 p-4 sm:p-5 pt-3 sm:pt-3 max-md:pt-1.5 max-md:pb-[max(16px,env(safe-area-inset-bottom))]">
          <div className="flex gap-1.5 pb-3 max-sm:gap-2">
            <button type="button" onClick={() => { setText(EXAMPLES[ex % EXAMPLES.length]); setEx((i) => i + 1); }}
              className="h-10 px-4 rounded-full text-[14.5px] text-ink-2 hover:bg-paper hover:text-ink inline-flex items-center gap-2 cursor-pointer max-sm:h-11 max-sm:flex-1 max-sm:justify-center max-sm:bg-[#eaf0ff] max-sm:text-home max-sm:text-[15px]">
              <Sparkles className="size-4 text-home-link" /> Inspire me
            </button>
            <Link href="/app/templates" className="h-10 px-4 rounded-full text-[14.5px] text-ink-2 hover:bg-paper hover:text-ink inline-flex items-center gap-2 max-sm:h-11 max-sm:flex-1 max-sm:justify-center max-sm:bg-[#eaf0ff] max-sm:text-home max-sm:text-[15px]"><LayoutTemplate className="size-4 text-home-link" /> Pick a template</Link>
          </div>
          <Composer value={text} onChange={setText} rows={3} placeholder="e.g. A dental clinic: patients, appointments, treatments and payments"
            onSend={() => { if (text.trim().length >= 12) { setPrompt(text.trim()); setText(""); setPhase("questions"); } }}
            hint={text.trim().length > 0 && text.trim().length < 12 ? "A few more words, please." : undefined} />
        </div>
      )}
    </div>
  );
}

// ---- Small pieces --------------------------------------------------------------------------------

/** Describe, Questions, Build: how far along a new CRM is. */
function Steps({ at }: { at: number }) {
  return (
    <ol className="grid grid-cols-3 gap-2 text-[14px]" aria-label="Steps">
      {["Describe", "Questions", "Build"].map((l, i) => (
        <li key={l} aria-current={i === at ? "step" : undefined} className={i === at ? "font-medium text-ink" : "text-muted"}>
          <span aria-hidden className={clsx("block h-1.5 rounded-full mb-2 transition-colors", i <= at ? "bg-home" : "bg-[#dbe4ff]")} />{i + 1}. {l}
        </li>
      ))}
    </ol>
  );
}

/** One choice of the switch in the top bar. */
function Switch({ icon: I, on, onClick, disabled, className, children }: { icon: typeof Sparkles; on: boolean; onClick: () => void; disabled?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-pressed={on} title={disabled ? "Ready once your CRM is built" : undefined}
      className={clsx("max-lg:flex-1 h-10 max-lg:h-11 px-5 rounded-full inline-flex items-center justify-center gap-2 text-[15px] whitespace-nowrap cursor-pointer transition-colors disabled:cursor-not-allowed disabled:text-[#6f7aa3]", on ? "bg-ink text-white font-medium" : "text-ink-2 enabled:hover:bg-paper", className)}>
      <I className="size-[17px]" /> {children}
    </button>
  );
}

/** How much of the plan this CRM uses, and the way to more. */
function PlanMeter({ plan, used, href }: { plan: WorkspacePlan; used: number; href: string }) {
  const full = used >= plan.modules;
  return (
    <div className="flex items-center gap-3 text-[14px]">
      <span className="max-xl:hidden text-muted whitespace-nowrap" title={plan.canPublish ? undefined : `Free builds a draft with up to ${plan.modules} modules. Publishing needs a paid plan.`}>{plan.name} plan, <span className={full ? "text-[#7a4b00] font-medium" : ""}>{used} of {plan.modules} modules</span></span>
      {(full || !plan.canPublish) && <Link href={href} className="h-9 px-4 rounded-full bg-[#eaf0ff] text-[#1c36b0] font-medium inline-flex items-center gap-1.5 whitespace-nowrap hover:bg-[#dbe4ff]"><Zap className="size-4" /> Upgrade</Link>}
    </div>
  );
}

function BuildChoice({ tone, icon: I, title, tag, badge, text, points, free, cta, onClick }: {
  tone: "quick" | "custom"; icon: typeof Sparkles; title: string; tag: string; badge?: string; text: string;
  points: string[]; free: string; cta: string; onClick: () => void;
}) {
  const custom = tone === "custom";
  return (
    <div className="rounded-[22px] bg-paper">
      <div className="p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className={clsx("size-11 shrink-0 rounded-[14px] grid place-items-center",
            custom ? "bg-ink text-white" : "bg-home text-white")}>
            <I className="size-[18px]" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-semibold text-[17px]">{title}</span>
              {badge && <span className="h-6 px-2.5 rounded-full bg-[#ddf5e8] text-[#0a5c40] text-[13px] font-medium inline-flex items-center">{badge}</span>}
              <span className="ml-auto text-[13.5px] text-muted">{tag}</span>
            </div>
            <p className="mt-0.5 text-[14.5px] text-muted leading-snug">{text}</p>
          </div>
        </div>
        <ul className="mt-3 space-y-1.5 pl-[56px]">
          {points.map((p) => (
            <li key={p} className="flex items-start gap-2 text-[14.5px]">
              <Check className={clsx("size-3.5 mt-[3px] shrink-0", "text-home-link")} /> {p}
            </li>
          ))}
        </ul>
        <div className="mt-4 pl-[56px] flex flex-wrap items-center gap-3">
          <span className="text-[14px] text-muted">{free}</span>
          <button type="button" onClick={onClick}
            className={clsx("ml-auto h-11 px-5 rounded-full text-[15px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors",
              custom ? "bg-white text-ink hover:bg-[#eaf0ff]" : "bg-home text-white hover:bg-home-hover")}>
            {cta} <ArrowRight className="size-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
