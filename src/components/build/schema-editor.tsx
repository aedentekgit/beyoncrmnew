"use client";
import type { CSSProperties } from "react";
import clsx from "clsx";
import { ArrowDown, ArrowUp, Eye, Lock, Plus, Trash2 } from "lucide-react";
import type { CrmSchema, Field, FieldAccess, FieldType, Module } from "@/lib/types";
import { ENCRYPTABLE, ICONS, keyify } from "@/lib/templates";
import { Icon } from "../icon";
import { Button } from "../ui";
import { confirmDialog } from "../confirm-dialog";

export const FIELD_TYPES: { v: FieldType; l: string }[] = [
  { v: "text", l: "Text" }, { v: "longtext", l: "Long text" }, { v: "email", l: "Email" }, { v: "phone", l: "Phone" },
  { v: "number", l: "Number" }, { v: "currency", l: "Money" }, { v: "date", l: "Date" }, { v: "select", l: "Choice" },
  { v: "checkbox", l: "Yes / no" }, { v: "url", l: "Link" }, { v: "relation", l: "Link to record" },
  { v: "multiselect", l: "Multiple choice" }, { v: "rating", l: "Rating (1–5)" }, { v: "user", l: "Teammate" },
];
export const COLORS = ["#131D4F", "#3355FF", "#0F9D7A", "#E2552D", "#7C4DFF", "#D9A400", "#0B0D12", "#E0457B", "#0891B2"];
const head = "text-[18px] tracking-[-0.02em]";
const uid = () => Math.random().toString(36).slice(2, 10);

/** Edit modules and fields by hand. The workspace owns the draft; changes come back through `update`. */
export function SchemaEditor({ schema, savedKeys, update, sel, setSel, limit, planName, onLimit, color, setColor }: {
  schema: CrmSchema;
  /** Field keys already saved, which must not change (stored records use them). */
  savedKeys: Set<string>;
  update: (fn: (s: CrmSchema) => void) => void;
  sel?: string;
  setSel: (id: string | undefined) => void;
  limit: number;
  planName: string;
  onLimit: () => void;
  color: string;
  setColor: (c: string) => void;
}) {
  const mod = schema.modules.find((m) => m.id === sel) ?? schema.modules[0];
  const updMod = (fn: (m: Module) => void) => update((s) => fn(s.modules.find((m) => m.id === mod.id)!));
  const updField = (fid: string, patch: Partial<Field>) => updMod((m) => Object.assign(m.fields.find((f) => f.id === fid)!, patch));
  const atLimit = schema.modules.length >= limit;

  const addModule = () => {
    if (atLimit) return onLimit();
    const id = `m_${uid()}`;
    update((s) => {
      let k = "newModule", i = 2;
      while (s.modules.some((m) => m.key === k)) k = `newModule${i++}`;
      s.modules.push({ id, key: k, name: "New module", singular: "Record", icon: "Package", fields: [{ id: uid(), key: "name", label: "Name", type: "text", required: true, showInTable: true }] });
    });
    setSel(id);
  };

  const selectFields = mod?.fields.filter((f) => f.type === "select") ?? [];
  const numFields = mod?.fields.filter((f) => f.type === "currency" || f.type === "number") ?? [];

  return (
    <div className="space-y-8">
      {/* Brand colour */}
      <section>
        <h2 className={head}>Colour</h2>
        <div className="mt-3 flex flex-wrap gap-2.5 max-sm:grid max-sm:grid-cols-[repeat(var(--n),minmax(0,1fr))] max-sm:gap-2" style={{ "--n": COLORS.length } as CSSProperties} role="radiogroup" aria-label="Brand colour">
          {COLORS.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={color.toLowerCase() === c.toLowerCase()} onClick={() => setColor(c)} aria-label={c}
              className={clsx("size-10 max-sm:size-auto max-sm:aspect-square max-sm:rounded-[11px] rounded-[13px] cursor-pointer transition-shadow", color.toLowerCase() === c.toLowerCase() ? "ring-2 ring-ink ring-offset-[3px]" : "hover:ring-2 hover:ring-[#b9c8ff] hover:ring-offset-2")} style={{ background: c }} />
          ))}
        </div>
      </section>

      {/* Modules */}
      <section>
        <div className="flex items-baseline justify-between gap-4">
          <h2 className={head}>Modules</h2>
          <span className={clsx("text-[14px]", atLimit ? "text-[#7a4b00]" : "text-muted")}>{schema.modules.length} of {limit} on {planName}</span>
        </div>
        <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2" style={{ "--a": 2 - (schema.modules.length % 2), "--b": 3 - (schema.modules.length % 3) } as CSSProperties}>
          {schema.modules.map((m) => (
            <button key={m.id} type="button" onClick={() => setSel(m.id)}
              className={clsx("h-12 max-lg:h-[52px] px-4 rounded-[17px] text-[15px] inline-flex items-center gap-2 min-w-0 text-left cursor-pointer transition-colors",
                m.id === mod?.id ? "bg-home text-white font-medium" : "bg-[#eaf0ff] text-ink hover:bg-[#dbe4ff]")}>
              <Icon name={m.icon} className="size-4 shrink-0" /> <span className="truncate">{m.name}</span>
              <span className={clsx("text-[13.5px] tabular-nums ml-auto", m.id === mod?.id ? "text-white" : "text-muted")}>{m.fields.length}</span>
            </button>
          ))}
          <button type="button" onClick={addModule}
            className={clsx("h-12 max-lg:h-[52px] px-2 rounded-[17px] text-[15px] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer border-2 border-dashed transition-colors [grid-column:span_var(--a)] sm:[grid-column:span_var(--b)]",
              atLimit ? "border-[#ecc979] text-[#7a4b00] hover:bg-[#fff4dc]" : "border-[#b9c8ff] text-home-link hover:bg-paper")}>
            {atLimit ? <Lock className="size-4" /> : <Plus className="size-4" />} {atLimit ? "Upgrade for more" : "Add module"}
          </button>
        </div>
      </section>

      {mod && (
        <>
          <section className="rounded-[22px] bg-paper p-4 sm:p-5">
            <h2 className={clsx(head, "mb-4")}>About {mod.name}</h2>
            <div className="grid sm:grid-cols-2 gap-x-3 gap-y-4">
              <div><label className="label" htmlFor="m-mod">Module name (plural)</label><input id="m-mod" className="field" value={mod.name} maxLength={40} onChange={(e) => updMod((m) => { m.name = e.target.value; })} /></div>
              <div><label className="label" htmlFor="m-one">One record is called</label><input id="m-one" className="field" value={mod.singular} maxLength={40} onChange={(e) => updMod((m) => { m.singular = e.target.value; })} /></div>
              <div>
                <label className="label" htmlFor="m-icon">Icon</label>
                <select id="m-icon" className="field" value={mod.icon} onChange={(e) => updMod((m) => { m.icon = e.target.value; })}>
                  {ICONS.map((i) => <option key={i}>{i}</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="m-board">Board</label>
                <select id="m-board" className="field" value={mod.pipelineField ?? ""} onChange={(e) => updMod((m) => { m.pipelineField = e.target.value || undefined; })}>
                  <option value="">No board</option>
                  {selectFields.map((f) => <option key={f.key} value={f.key}>Stages from {f.label}</option>)}
                </select>
              </div>
              {mod.pipelineField && (
                <div>
                  <label className="label" htmlFor="m-total">Total for each stage</label>
                  <select id="m-total" className="field" value={mod.valueField ?? ""} onChange={(e) => updMod((m) => { m.valueField = e.target.value || undefined; })}>
                    <option value="">Nothing</option>
                    {numFields.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
                  </select>
                </div>
              )}
            </div>
            <div className="mt-4">
              <Button variant="ghost" size="sm" className="!h-10 !px-3 -ml-3 !text-[14.5px] !text-[#a3261c] hover:!bg-[#fde5e2]" disabled={schema.modules.length < 2}
                onClick={async () => {
                  const target = mod;
                  const ok = await confirmDialog({
                    title: `Delete the ${target.name} module?`,
                    body: "It's removed from the draft. Its records stay stored but hidden. Nothing changes for your team until you publish.",
                    confirmLabel: "Delete module",
                  });
                  if (!ok) return;
                  update((s) => { s.modules = s.modules.filter((m) => m.id !== target.id); });
                  setSel(schema.modules.find((m) => m.id !== target.id)?.id);
                }}>
                <Trash2 className="size-4" /> Delete module
              </Button>
            </div>
          </section>

          <section>
            <h2 className={head}>Fields in {mod.name}</h2>
            <p className="mt-0.5 text-[14.5px] text-muted">The first one is the title of each record.</p>
            <ul className="mt-4 space-y-2.5">
              {mod.fields.map((f, i) => (
                <li key={f.id} className="rounded-[20px] bg-paper p-3 sm:p-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <input className="field flex-1 min-w-[150px]" value={f.label} maxLength={60} aria-label="Field label"
                      onChange={(e) => updField(f.id, { label: e.target.value, ...(!savedKeys.has(f.key) ? { key: uniqueKey(mod, e.target.value, f.id) } : {}) })} />
                    <select className="field !w-[172px] max-sm:flex-1" value={f.type} aria-label="Field type"
                      onChange={(e) => updField(f.id, {
                        type: e.target.value as FieldType,
                        options: e.target.value === "select" || e.target.value === "multiselect" ? f.options ?? ["Option 1", "Option 2"] : undefined,
                        relation: e.target.value === "relation" ? schema.modules.find((m) => m.id !== mod.id)?.key : undefined,
                        ...(ENCRYPTABLE.has(e.target.value) ? {} : { sensitive: false }),
                      })}>
                      {FIELD_TYPES.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}
                    </select>
                    <div className="flex">
                      <IconBtn label="Move up" disabled={i === 0} onClick={() => updMod((m) => { [m.fields[i - 1], m.fields[i]] = [m.fields[i], m.fields[i - 1]]; })}><ArrowUp className="size-4" /></IconBtn>
                      <IconBtn label="Move down" disabled={i === mod.fields.length - 1} onClick={() => updMod((m) => { [m.fields[i + 1], m.fields[i]] = [m.fields[i], m.fields[i + 1]]; })}><ArrowDown className="size-4" /></IconBtn>
                      <IconBtn label="Delete field" disabled={mod.fields.length < 2} onClick={() => updMod((m) => { m.fields = m.fields.filter((x) => x.id !== f.id); })}><Trash2 className="size-4" /></IconBtn>
                    </div>
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <Toggle on={!!f.required} onClick={() => updField(f.id, { required: !f.required })}>Required</Toggle>
                    {ENCRYPTABLE.has(f.type) && <Toggle on={!!f.sensitive} onClick={() => updField(f.id, { sensitive: !f.sensitive })}><Lock className="size-3.5" /> Encrypt</Toggle>}
                    <Toggle on={f.showInTable !== false} onClick={() => updField(f.id, { showInTable: f.showInTable === false })}><Eye className="size-3.5" /> In list</Toggle>
                    {i > 0 && (
                      <select value={f.visibleTo ?? "everyone"} aria-label="Who can see this field"
                        onChange={(e) => updField(f.id, { visibleTo: e.target.value === "everyone" ? undefined : (e.target.value as FieldAccess) })}
                        className={clsx("h-9 pl-3.5 rounded-full text-[14px] cursor-pointer", f.visibleTo ? "bg-[#fff0d2] text-[#7a4b00] font-medium" : "bg-white text-ink-2")}>
                        <option value="everyone">Everyone sees</option>
                        <option value="editors">Hide from viewers</option>
                        <option value="admins">Admins only</option>
                      </select>
                    )}
                  </div>
                  {(f.type === "select" || f.type === "multiselect") && (
                    <input className="field mt-2.5" value={(f.options ?? []).join(", ")} placeholder="Choices, separated by commas" aria-label={`${f.label} choices`}
                      onChange={(e) => updField(f.id, { options: e.target.value.split(",").map((s) => s.trimStart()).filter((s, idx, arr) => s || idx === arr.length - 1) })}
                      onBlur={(e) => updField(f.id, { options: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })} />
                  )}
                  {f.type === "relation" && (
                    <div className="mt-2.5 flex items-center gap-2.5 text-[14.5px] text-muted">
                      Links to
                      <select aria-label="Links to" className="field !w-56" value={f.relation ?? ""} onChange={(e) => updField(f.id, { relation: e.target.value || undefined })}>
                        <option value="">Choose a module…</option>
                        {schema.modules.filter((m) => m.id !== mod.id).map((m) => <option key={m.key} value={m.key}>{m.name}</option>)}
                      </select>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            <div className="mt-3">
              <Button variant="ghost" size="sm" className="!h-12 w-full !rounded-[20px] !text-[15px] !text-home-link border-2 border-dashed border-[#b9c8ff] hover:!bg-paper"
                onClick={() => updMod((m) => { m.fields.push({ id: uid(), key: uniqueKey(m, "New field", ""), label: "New field", type: "text", showInTable: true }); })}>
                <Plus className="size-4" /> Add field
              </Button>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function uniqueKey(m: Module, label: string, selfId: string) {
  const base = keyify(label);
  let k = base, i = 2;
  while (m.fields.some((f) => f.key === k && f.id !== selfId)) k = `${base}${i++}`;
  return k;
}

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      className={clsx("h-9 px-3.5 rounded-full text-[14px] inline-flex items-center gap-1.5 transition-colors cursor-pointer",
        on ? "bg-[#d9e3ff] text-[#1c36b0] font-medium" : "bg-white text-ink-2 hover:text-ink")}>
      {children}
    </button>
  );
}

function IconBtn({ children, label, ...p }: React.ComponentProps<"button"> & { label: string }) {
  return <button type="button" aria-label={label} title={label} {...p} className="size-10 grid place-items-center rounded-full text-ink-2 hover:bg-white hover:text-ink disabled:opacity-35 cursor-pointer">{children}</button>;
}
