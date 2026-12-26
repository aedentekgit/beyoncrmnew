import "server-only";
import { canSee, display, recordTitle, visibleFields } from "./crm";
import type { Crm, CrmRecord, Module } from "./types";
import type { Role } from "./crm";
import { stageTone } from "./stage-tone";

/** What a record shows as a card: its name, its value, its stage, and up to two more details. */
export interface CardInfo { title: string; value?: string; sub: string; stage?: string; tone?: string }

export function cardsFor(crm: Crm, mod: Module, role: Role): (r: CrmRecord) => CardInfo {
  const fields = visibleFields(mod, role);
  const stage = fields.find((f) => f.key === mod.pipelineField) ?? fields.find((f) => f.type === "select" && f.showInTable !== false && !f.sensitive);
  const money = fields.find((f) => f.key === mod.valueField && canSee(f, role)) ?? fields.find((f) => f.type === "currency" && f.showInTable !== false && !f.sensitive);
  const rest = fields.filter((f, i) => i > 0 && f !== stage && f !== money && f.showInTable !== false && !f.sensitive && !["longtext", "checkbox", "url"].includes(f.type));
  return (r) => {
    const s = stage && display(crm, mod, r, stage.key);
    return {
      title: recordTitle(crm, mod, r), value: money && display(crm, mod, r, money.key) || undefined,
      sub: rest.map((f) => display(crm, mod, r, f.key)).filter(Boolean).slice(0, 2).join(", "),
      stage: s || undefined, tone: s ? stageTone(s, Math.max(0, stage!.options?.indexOf(s) ?? 0)) : undefined,
    };
  };
}
