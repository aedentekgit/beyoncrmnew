import Link from "next/link";
import { ChevronLeft, ChevronRight, Columns3, Download, Plus, Search, Table2, Upload, X } from "lucide-react";
import clsx from "clsx";
import { CONSENT_SOURCES, canSee, crmLocale, display, listRecords, moduleOf, recordTitle, teamMembers, tracksConsent, visibleFields } from "@/lib/crm";
import { dedupeFields } from "@/lib/records-core";
import { read } from "@/lib/db";
import { filterableFields, listQuery, NONE, PAGE_SIZE, sortableFields, viewQuery, withParams } from "@/lib/records";
import { canDelete, canEdit, runtimeAccess } from "@/lib/runtime";
import { Blocked, RuntimeShell } from "@/components/runtime-shell";
import { Kanban } from "@/components/kanban";
import { RecordForm } from "@/components/record-form";
import { ActionForm } from "@/components/form";
import { ListBar } from "@/components/records/list-bar";
import { cardsFor } from "@/lib/record-card";
import { FilterBar, type FilterDef } from "@/components/records/filter-bar";
import { FileDrop } from "@/components/file-drop";
import { RecordTable, type BulkField, type Column } from "@/components/records/record-table";
import { ViewsMenu } from "@/components/records/views-menu";
import { buttonClass, Empty } from "@/components/ui";
import { Icon } from "@/components/icon";
import { bulkDelete, bulkSetField, createRecord, deleteView, importCsv, moveStage, saveView } from "../../actions";

type SP = Record<string, string | undefined>;

export default async function ModulePage({ params, searchParams }: { params: Promise<{ slug: string; module: string }>; searchParams: Promise<SP> }) {
  const { slug, module } = await params;
  const sp = Object.fromEntries(Object.entries(await searchParams).filter(([, v]) => typeof v === "string")) as Record<string, string>;
  const a = await runtimeAccess(slug, `/m/${module}`);
  if (!a.ok) return <Blocked reason={a.reason} name={a.crm?.name} />;
  const { crm, base, role, user } = a;
  const mod = moduleOf(crm, module);
  if (!mod) return <Blocked reason="not_found" />;

  const href = `${base}/m/${mod.key}`;
  const fields = visibleFields(mod, role);
  const stageField = mod.fields.find((f) => f.key === mod.pipelineField && canSee(f, role));
  const valueField = mod.fields.find((f) => f.key === mod.valueField && canSee(f, role));
  const view = sp.view === "table" || !stageField ? "table" : "kanban";
  const editable = canEdit(role);
  const admin = role === "owner" || role === "admin";
  const all = listRecords(crm.id, mod.key);
  // The board shows every match (columns need them all); the table pages.
  const res = listQuery(crm, mod, role, all, sp, { paged: view === "table" });
  const filtering = !!res.q || Object.keys(res.filters).length > 0;

  const relations = Object.fromEntries(fields.filter((f) => f.type === "relation" && f.relation).map((f) => {
    const tm = moduleOf(crm, f.relation!);
    return [f.relation!, tm ? listRecords(crm.id, tm.key).map((r) => ({ id: r.id, title: recordTitle(crm, tm, r) })) : []];
  }));
  const newDefaults: Record<string, string> = stageField?.options?.[0] ? { [stageField.key]: stageField.options[0] } : {};
  // "Add" from a related list: ?new=1&link=<relation field>:<record id> pre-selects the parent record.
  const [linkKey, linkId] = (sp.link ?? "").split(":");
  const linkField = fields.find((f) => f.key === linkKey && f.type === "relation" && f.relation);
  const linkParent = linkField && moduleOf(crm, linkField.relation!);
  const linked = linkField && linkParent && listRecords(crm.id, linkParent.key).some((r) => r.id === linkId) ? { field: linkField.key, back: `/m/${linkParent.key}/${linkId}` } : undefined;
  if (linked) newDefaults[linked.field] = linkId;
  const sub = fields.find((f, i) => i > 0 && f.showInTable !== false && f.key !== mod.pipelineField && f.key !== mod.valueField && !f.sensitive);

  // Filters
  const filters: FilterDef[] = filterableFields(mod, role).slice(0, 5).map((f) => ({
    key: f.key,
    label: f.label,
    value: res.filters[f.key],
    options: f.type === "checkbox" ? [{ value: "yes", label: "Yes" }, { value: "no", label: "No" }]
      : f.type === "select" ? [...(f.options ?? []).map((o) => ({ value: o, label: o })), { value: NONE, label: "(empty)" }]
      : f.type === "multiselect" ? (f.options ?? []).map((o) => ({ value: o, label: o }))
      : f.type === "rating" ? [5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} star${n === 1 ? "" : "s"}` }))
      : f.type === "user" ? [...teamMembers(crm).map((t) => ({ value: t.email, label: t.name })), { value: NONE, label: "(empty)" }]
      : [...relationOptions(crm, f.relation), { value: NONE, label: "(empty)" }],
  }));
  // Owner: whose records these are (defaults to whoever created them).
  filters.push({ key: "_owner", label: "Owner", value: res.filters._owner, options: teamMembers(crm).map((t) => ({ value: t.email, label: t.email === user.email.toLowerCase() ? `${t.name} (me)` : t.name })) });

  // Saved views: mine plus shared ones.
  const views = read().views
    .filter((v) => v.crmId === crm.id && v.module === mod.key && (v.by === user.email || v.shared))
    .sort((x, y) => Number(y.shared) - Number(x.shared) || x.name.localeCompare(y.name))
    .map((v) => ({ id: v.id, name: v.name, query: v.query, shared: v.shared, canDelete: v.by === user.email || (v.shared && admin) }));

  // Table
  const sortable = new Set(sortableFields(mod, role).map((f) => f.key));
  const cols = fields.filter((f) => f.showInTable !== false).slice(0, 6);
  const columns: Column[] = cols.map((c) => {
    const sorted = res.sort === c.key ? res.dir : undefined;
    const next = sorted === "asc" ? { sort: c.key, dir: "desc" } : sorted === "desc" ? { sort: undefined, dir: undefined } : { sort: c.key, dir: undefined };
    return { key: c.key, label: c.label, mono: !!c.sensitive, chip: c.type === "select", sorted, sortHref: sortable.has(c.key) ? withParams(href, sp, { ...next, page: undefined }) : undefined };
  });
  const bulkFields: BulkField[] = fields
    .filter((f) => (f.type === "select" && f.options?.length) || f.type === "checkbox")
    .map((f) => ({ key: f.key, label: f.label, type: f.type as "select" | "checkbox", options: f.options ?? [], required: f.required }));

  const card = cardsFor(crm, mod, role), focused = editable && (!!sp.new || !!sp.import);
  const listParams = Object.fromEntries(Object.entries(sp).filter(([k]) => k !== "new" && k !== "import" && k !== "link"));

  return (
    <RuntimeShell a={a} active={mod.key}>
      <div data-focus={focused || undefined}>
        {/* Phones and tablets: one search box, one Filter button and a + button. */}
        <div className={clsx("md:hidden tab:block", focused && "max-md:hidden")}>
          <ListBar title={mod.name} count={filtering ? `${res.total} of ${all.length}` : String(all.length)} href={href} params={listParams} q={res.q} noun={mod.name.toLowerCase()} view={view}
            views={stageField ? { board: withParams(href, listParams, { view: undefined, page: undefined }), list: withParams(href, listParams, { view: "table" }) } : undefined}
            filters={filters} sorts={cols.filter((c) => sortable.has(c.key)).flatMap((c) => [{ value: `${c.key}:asc`, label: `${c.label}, low to high` }, { value: `${c.key}:desc`, label: `${c.label}, high to low` }])}
            saved={views} current={viewQuery(sp)} canShare={admin} save={saveView.bind(null, slug, mod.key)} remove={deleteView.bind(null, slug, mod.key)}
            newHref={editable ? withParams(href, listParams, { new: "1", import: undefined }) : undefined} newLabel={`New ${mod.singular.toLowerCase()}`}
            importHref={editable ? withParams(href, listParams, { import: "1", new: undefined }) : undefined}
            exportHref={admin && all.length > 0 ? withParams(`${href}/csv`, listParams, { page: undefined, view: undefined }) : undefined} />
          {editable && <Link href={withParams(href, listParams, { new: "1", import: undefined })} aria-label={`New ${mod.singular.toLowerCase()}`} className="fab"><Plus /></Link>}
        </div>
        <div className="max-md:hidden tab:hidden flex flex-wrap items-center gap-x-3 gap-y-3 mb-4">
          <h1 className="text-[30px] leading-tight tracking-[-0.035em]">{mod.name}</h1>
          <span className="text-muted text-[17px] tabular-nums">{filtering ? `${res.total} of ${all.length}` : all.length}</span>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <form className="relative" action={href}>
              {Object.entries(listParams).filter(([k]) => k !== "q" && k !== "page").map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
              <Search className="size-[18px] absolute left-4 top-[13px] text-[var(--crm-text)]" />
              <input name="q" type="search" defaultValue={res.q} aria-label={`Search ${mod.name.toLowerCase()}`} placeholder={`Search ${mod.name.toLowerCase()}`} className="h-11 w-60 max-w-full rounded-full bg-white pl-11 pr-4 text-[15px] placeholder:text-muted outline-none border border-transparent focus:border-[var(--crm)]" />
            </form>
            <ViewsMenu href={href} views={views} current={viewQuery(sp)} canShare={admin}
              save={saveView.bind(null, slug, mod.key)} remove={deleteView.bind(null, slug, mod.key)} />
            {stageField && (
              <div className="flex rounded-full bg-white p-1">
                <Link href={withParams(href, listParams, { view: undefined, page: undefined })} className={clsx("h-9 px-3.5 rounded-full inline-flex items-center gap-1.5 text-[14.5px]", view === "kanban" ? "bg-ink text-white font-medium" : "text-ink-2 hover:bg-paper")}><Columns3 className="size-4" /> Board</Link>
                <Link href={withParams(href, listParams, { view: "table" })} className={clsx("h-9 px-3.5 rounded-full inline-flex items-center gap-1.5 text-[14.5px]", view === "table" ? "bg-ink text-white font-medium" : "text-ink-2 hover:bg-paper")}><Table2 className="size-4" /> List</Link>
              </div>
            )}
            {editable && (
              <Link href={withParams(href, listParams, { import: "1", new: undefined })} className={buttonClass("secondary", "md", "!h-11 !border-transparent")} title="Import from a CSV file"><Upload className="size-4" /> Import</Link>
            )}
            {admin && all.length > 0 && (
              <a href={withParams(`${href}/csv`, listParams, { page: undefined, view: undefined })} className={buttonClass("secondary", "md", "!h-11 !border-transparent")} title={filtering ? "Export the matching records as CSV" : "Export all records as CSV"}>
                <Download className="size-4" /> Export
              </a>
            )}
            {editable && <Link href={withParams(href, listParams, { new: "1", import: undefined })} className={buttonClass("primary", "md", "!h-11 !px-5 !text-[15px]")}><Plus className="size-4" /> New {mod.singular.toLowerCase()}</Link>}
          </div>
        </div>

        <div className="max-md:hidden tab:hidden"><FilterBar href={href} params={listParams} filters={filters} /></div>

        {sp.new && editable && (
          <div className="card phone-page p-5 sm:p-7 mb-4">
            <div className="phone-head flex items-center justify-between mb-5"><h2 className="text-[18px] tracking-[-0.02em]">New {mod.singular.toLowerCase()}</h2><Link href={withParams(href, listParams, {})} aria-label="Close" className="size-10 -mr-2 grid place-items-center rounded-full hover:bg-paper"><X className="size-5 text-ink-2" /></Link></div>
            <RecordForm fields={fields} relations={relations} values={newDefaults} team={teamMembers(crm)} action={createRecord.bind(null, slug, mod.key)} submit={`Create ${mod.singular.toLowerCase()}`}
              hidden={linked ? { $back: linked.back } : undefined}
              consent={tracksConsent(crm, mod) ? { current: null, sources: CONSENT_SOURCES } : undefined} />
          </div>
        )}

        {sp.import && editable && (
          <div className="card phone-page p-5 sm:p-7 mb-4">
            <div className="phone-head flex items-center justify-between mb-4"><h2 className="text-[18px] tracking-[-0.02em]">Import {mod.name.toLowerCase()} from a spreadsheet</h2><Link href={withParams(href, listParams, {})} aria-label="Close" className="size-10 -mr-2 -mt-1 grid place-items-center rounded-full hover:bg-paper"><X className="size-5 text-ink-2" /></Link></div>
            <div className="grid gap-6 lg:gap-8 lg:grid-cols-2">
              <ActionForm action={importCsv.bind(null, slug, mod.key)} submit="Import records">
                <FileDrop label="CSV file" prompt="Choose a CSV file or drop it here" hint="Up to 5,000 rows or 5 MB" accept=".csv,text/csv" required />
                {dedupeFields(mod).length > 0 && (
                  <label className="flex items-start gap-2.5 text-[15px] text-ink-2">
                    <input type="checkbox" name="skipDuplicates" defaultChecked className="mt-[3px] size-4 shrink-0 accent-[var(--crm,#131d4f)]" />
                    <span>Skip rows whose {dedupeFields(mod).map((f) => f.label.toLowerCase()).join(" or ")} is already in {mod.name.toLowerCase()}</span>
                  </label>
                )}
              </ActionForm>
              <div className="text-[15px]">
                <h3 className="font-medium">Columns to use in the first row</h3>
                <ul className="mt-2.5 flex flex-wrap gap-1.5">{fields.map((f) => <li key={f.key} className="h-8 px-3 rounded-full bg-paper inline-flex items-center text-[14.5px]">{f.label}{f.required && <span className="text-coral" title="Required">*</span>}</li>)}</ul>
                <ul className="mt-4 space-y-1.5 text-muted list-disc pl-5">
                  <li>Other columns are ignored.</li>
                  {fields.some((f) => f.type === "select" || f.type === "multiselect") && <li>Choices must match one of the field&rsquo;s options.</li>}
                  {fields.some((f) => f.type === "date") && <li>Dates can be YYYY-MM-DD or DD/MM/YYYY.</li>}
                  {fields.some((f) => f.type === "relation") && <li>Links to other records use the record&rsquo;s title.</li>}
                  <li>In Excel, choose File, Save as, then CSV UTF-8.</li>
                </ul>
                <a href={`${href}/csv?template=1`} className={buttonClass("secondary", "md", "mt-4")}><Download className="size-4" /> Download a template</a>
              </div>
            </div>
          </div>
        )}

        <div className={focused ? "max-md:hidden" : undefined}>
        {res.total === 0 && !sp.new ? (
          <Empty icon={<Icon name={mod.icon} className="size-5" />}
            title={filtering ? "No matches" : `No ${mod.name.toLowerCase()} yet`}
            body={filtering ? "Try a different search or clear the filters." : `Add your first ${mod.singular.toLowerCase()}${editable ? ", or import a CSV file" : ""} to get started.`}
            action={filtering ? <Link href={withParams(href, { view: sp.view }, {})} className={buttonClass("secondary")}>Clear search and filters</Link>
              : editable ? <Link href={`${href}?new=1`} className={buttonClass("primary")}>New {mod.singular.toLowerCase()}</Link> : undefined} />
        ) : view === "kanban" && stageField ? (
          <Kanban stages={stageField.options ?? []} href={href} color={crm.color} editable={editable} money={!!valueField} currency={crmLocale(crm).currency}
            move={moveStage.bind(null, slug, mod.key)}
            cards={res.rows.map((r) => ({ id: r.id, title: recordTitle(crm, mod, r), stage: String(r.data[stageField.key] ?? ""), sub: sub ? display(crm, mod, r, sub.key) : undefined, value: valueField ? Number(r.data[valueField.key]) || 0 : undefined, card: card(r) }))} />
        ) : res.total > 0 && (
          <>
            <RecordTable columns={columns} editable={editable} bulkFields={bulkFields}
              noun={{ one: mod.singular.toLowerCase(), many: mod.name.toLowerCase() }}
              deletable={canDelete(role, crm)} onDelete={bulkDelete.bind(null, slug, mod.key)} onSet={bulkSetField.bind(null, slug, mod.key)}
              rows={res.rows.map((r) => ({ id: r.id, href: `${href}/${r.id}`, cells: cols.map((c) => display(crm, mod, r, c.key)), card: card(r) }))} />
            {res.pages > 1 && (
              <nav className="mt-4 flex items-center justify-between text-[15px] text-muted" aria-label="Pages">
                <span className="tabular-nums">{(res.page - 1) * PAGE_SIZE + 1}–{Math.min(res.page * PAGE_SIZE, res.total)} of {res.total}</span>
                <div className="flex items-center gap-1">
                  <PageLink href={res.page > 1 ? withParams(href, sp, { page: res.page === 2 ? undefined : String(res.page - 1) }) : undefined} label="Previous page"><ChevronLeft className="size-4" /></PageLink>
                  <span className="px-2 tabular-nums">Page {res.page} of {res.pages}</span>
                  <PageLink href={res.page < res.pages ? withParams(href, sp, { page: String(res.page + 1) }) : undefined} label="Next page"><ChevronRight className="size-4" /></PageLink>
                </div>
              </nav>
            )}
          </>
        )}
        </div>
      </div>
    </RuntimeShell>
  );
}

function PageLink({ href, label, children }: { href?: string; label: string; children: React.ReactNode }) {
  const cls = "size-10 grid place-items-center rounded-full bg-white";
  return href
    ? <Link href={href} aria-label={label} className={clsx(cls, "text-ink hover:bg-paper")}>{children}</Link>
    : <span aria-disabled className={clsx(cls, "text-faint opacity-50")}>{children}</span>;
}

function relationOptions(crm: Parameters<typeof recordTitle>[0], moduleKey?: string) {
  const tm = moduleKey ? moduleOf(crm, moduleKey) : undefined;
  if (!tm) return [];
  return listRecords(crm.id, tm.key).slice(0, 200).map((r) => ({ value: r.id, label: recordTitle(crm, tm, r) }));
}
