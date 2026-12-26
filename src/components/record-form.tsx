"use client";
import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { Check, Loader2, Lock } from "lucide-react";
import { Button } from "./ui";
import type { Field } from "@/lib/types";

type S = { error?: string; ok?: string; errors?: Record<string, string>; duplicate?: { title: string; href: string } } | undefined;

export function RecordForm({
  fields, values, relations, action, submit, readOnly, consent, team = [], hidden, doneHref,
}: {
  fields: Field[];
  values?: Record<string, string>;
  relations: Record<string, { id: string; title: string }[]>;
  action: (s: S, fd: FormData) => Promise<S>;
  submit: string;
  readOnly?: boolean;
  /** Teammates for "Teammate" fields. */
  team?: { email: string; name: string }[];
  /** Shown when the CRM tracks consent: the record's current consent (null = none yet) and the allowed sources. */
  consent?: { current: { at: string; source: string; by: string } | null; sources: string[]; recorded?: string };
  /** Extra hidden inputs (e.g. where to go after saving). */
  hidden?: Record<string, string>;
  /** Where to go once it's saved, when the form is a page of its own (phones and tablets). */
  doneHref?: string;
}) {
  const [state, run, pending] = useActionState(action, undefined);
  const router = useRouter();
  useEffect(() => { if (state?.ok && doneHref) router.replace(doneHref); }, [state, doneHref, router]);
  return (
    <form action={run} className="@container space-y-5">
      {hidden && Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <fieldset disabled={readOnly} className="grid grid-cols-[minmax(0,1fr)] @lg:grid-cols-2 @4xl:grid-cols-3 @7xl:grid-cols-4 gap-4">
        {fields.map((f) => {
          const v = values?.[f.key] ?? "";
          const wide = f.type === "longtext";
          const err = state?.errors?.[f.key];
          return (
            <div key={f.key} className={wide ? "col-span-full" : "min-w-0"}>
              <label id={`${f.key}-l`} className="label flex items-center gap-1.5" htmlFor={f.type === "multiselect" ? undefined : f.key}>
                {f.label}{f.required && <span className="text-coral">*</span>}
                {f.sensitive && <span title="Encrypted at rest" className="text-[var(--crm-text,#2339a7)]"><Lock className="size-3.5" /></span>}
                {f.visibleTo && <span title={f.visibleTo === "admins" ? "Only admins can see this field" : "Hidden from viewers"} className="text-[13px] font-normal text-muted">{f.visibleTo === "admins" ? "Admins only" : "Hidden from viewers"}</span>}
              </label>
              {f.type === "longtext" ? <textarea id={f.key} name={f.key} defaultValue={v} rows={4} className="field" />
                : f.type === "select" ? (
                  <select id={f.key} name={f.key} defaultValue={v} className="field">
                    <option value="">—</option>{f.options?.map((o) => <option key={o}>{o}</option>)}
                  </select>
                ) : f.type === "relation" ? (
                  <select id={f.key} name={f.key} defaultValue={v} className="field">
                    <option value="">—</option>{(relations[f.relation!] ?? []).map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}
                  </select>
                ) : f.type === "multiselect" ? (
                  <div className="flex flex-wrap gap-1.5 min-h-10 items-center" role="group" aria-labelledby={`${f.key}-l`}>
                    {f.options?.map((o) => (
                      <label key={o} className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-full border border-line-strong bg-white text-[14.5px] cursor-pointer has-[:checked]:border-[var(--crm,#131d4f)] has-[:checked]:bg-[color-mix(in_srgb,var(--crm,#131d4f)_8%,white)]">
                        <input type="checkbox" name={f.key} value={o} defaultChecked={v.split(";").includes(o)} className="size-4 accent-[var(--crm,#131d4f)]" /> {o}
                      </label>
                    ))}
                  </div>
                ) : f.type === "rating" ? (
                  <select id={f.key} name={f.key} defaultValue={v} className="field">
                    <option value="">—</option>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)}{"☆".repeat(5 - n)} ({n})</option>)}
                  </select>
                ) : f.type === "user" ? (
                  <select id={f.key} name={f.key} defaultValue={v} className="field">
                    <option value="">—</option>{team.map((t) => <option key={t.email} value={t.email}>{t.name || t.email}</option>)}
                    {v && !team.some((t) => t.email === v) && <option value={v}>{v}</option>}
                  </select>
                ) : f.type === "checkbox" ? (
                  <input id={f.key} name={f.key} type="checkbox" defaultChecked={v === "true"} className="size-5 accent-[var(--crm,#131d4f)]" />
                ) : (
                  <input id={f.key} name={f.key} defaultValue={v} className="field"
                    type={{ email: "email", phone: "tel", number: "number", currency: "number", date: "date", url: "text", text: "text" }[f.type as string] ?? "text"}
                    step={f.type === "currency" ? "0.01" : f.type === "number" ? "any" : undefined} />
                )}
              {err && <p className="text-[14px] text-coral mt-1">{err}</p>}
            </div>
          );
        })}
        {consent && (
          <div className="col-span-full rounded-[18px] bg-paper px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <label className="inline-flex items-center gap-2 text-[15px] font-medium">
              <input name="$consent" type="checkbox" defaultChecked={!!consent.current} className="size-4 accent-[var(--crm,#131d4f)]" />
              Consent to be contacted
            </label>
            <label className="inline-flex items-center gap-2 text-[15px] text-muted">
              Source
              <select name="$consentSource" defaultValue={consent.current?.source ?? consent.sources[0]} className="field !h-10 !w-44 !text-[14.5px]">
                {consent.sources.map((o) => <option key={o}>{o}</option>)}
              </select>
            </label>
            {consent.recorded && <span className="text-[14px] text-faint sm:ml-auto">{consent.recorded}</span>}
          </div>
        )}
      </fieldset>
      {state?.error && <p role="alert" className="text-[15px] text-coral">{state.error}{state.duplicate && <> See <a href={state.duplicate.href} className="underline underline-offset-2">{state.duplicate.title}</a>.</>}</p>}
      {state?.duplicate && !readOnly && (
        <label className="inline-flex items-center gap-2 text-[15px] text-ink-2">
          <input type="checkbox" name="$allowDuplicate" className="size-4 accent-[var(--crm,#131d4f)]" /> Create it anyway
        </label>
      )}
      {!readOnly && (
        <div className="phone-save flex items-center gap-3">
          <Button type="submit" disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} {submit}</Button>
          {state?.ok && !pending && <span role="status" className="inline-flex items-center gap-1 text-[15px] text-mint"><Check className="size-4" /> {state.ok}</span>}
        </div>
      )}
    </form>
  );
}
