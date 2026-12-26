import { stageAfter } from "@/lib/stage-tone";
import Link from "next/link";
import clsx from "clsx";
import { ArrowLeft, ArrowRight, Check, Ellipsis, Link2, MessageSquare, Pencil, Phone, Plus, X, Mail, CalendarClock, CheckCircle2, Circle, FileText, History, Lock, Paperclip, StickyNote, Trash2, User } from "lucide-react";
import { audit } from "@/lib/audit";
import { decryptField } from "@/lib/crypto";
import { CONSENT_SOURCES, canSee, crmLocale, display, listRecords, moduleOf, recordTitle, teamEmails, teamMembers, tracksConsent, visibleFields } from "@/lib/crm";
import { ownerOf, relatedLists } from "@/lib/records-core";
import { formatDateTime, formatDayShort, todayIn } from "@/lib/format";
import { read } from "@/lib/db";
import { canDelete, canEdit, runtimeAccess } from "@/lib/runtime";
import { FileDrop } from "@/components/file-drop";
import { Blocked, RuntimeShell } from "@/components/runtime-shell";
import { RecordForm } from "@/components/record-form";
import { ActionForm, IconSubmit, Submit } from "@/components/form";
import { ago } from "@/components/crm-card";
import { DeleteInSheet, SheetButton } from "@/components/sheet";
import { CardBody, StageTag } from "@/components/records/record-card";
import { cardsFor } from "@/lib/record-card";
import { deleteRecord, moveStage, setOwner, updateRecord } from "../../../actions";
import { addNote, addTask, deleteActivity, deleteFile, sendRecordEmail, toggleTask, uploadFile } from "../../../activity-actions";
import { mailEnabled } from "@/lib/mail";

const HISTORY: Record<string, string> = {
  "record.created": "created this record",
  "record.updated": "edited fields",
  "record.stage_changed": "moved the stage",
  "file.uploaded": "attached a file",
  "file.deleted": "removed a file",
  "task.completed": "completed a task",
  "task.reopened": "reopened a task",
};

export default async function RecordPage({ params, searchParams }: { params: Promise<{ slug: string; module: string; rid: string }>; searchParams: Promise<{ edit?: string }> }) {
  const { slug, module, rid } = await params;
  const wantsEdit = (await searchParams).edit === "1";
  const a = await runtimeAccess(slug, `/m/${module}/${rid}`);
  if (!a.ok) return <Blocked reason={a.reason} name={a.crm?.name} />;
  const { crm, base, role, user } = a;
  const mod = moduleOf(crm, module);
  const rec = mod && listRecords(crm.id, mod.key).find((r) => r.id === rid);
  if (!mod || !rec) return <Blocked reason="not_found" />;

  const fields = visibleFields(mod, role);
  const canSeeField = (f: (typeof mod.fields)[number]) => fields.includes(f);
  const values = Object.fromEntries(fields.map((f) => [f.key, Array.isArray(rec.data[f.key]) ? (rec.data[f.key] as string[]).join(";") : decryptField(crm.id, rec.data[f.key])]));
  const sensitive = fields.filter((f) => f.sensitive && rec.data[f.key]);
  if (sensitive.length) await audit(crm.id, user.email, "record.revealed", `${mod.key}/${rid}`, { fields: sensitive.map((f) => f.key) });
  const relations = Object.fromEntries(fields.filter((f) => f.type === "relation" && f.relation).map((f) => {
    const tm = moduleOf(crm, f.relation!);
    return [f.relation!, tm ? listRecords(crm.id, tm.key).map((r) => ({ id: r.id, title: recordTitle(crm, tm, r) })) : []];
  }));
  const editable = canEdit(role);
  // Records in other modules that link here (a Company shows its Contacts and Deals).
  const related = relatedLists(crm.schema, mod.key, rid, (k) => listRecords(crm.id, k), (_, f) => canSee(f, role));
  const admin = role === "owner" || role === "admin";

  const db = read();
  const acts = (db.activities[crm.id] ?? []).filter((x) => x.recordId === rid);
  const loc = crmLocale(crm);
  const today = todayIn(loc.timeZone);
  const open = acts.filter((x) => x.kind === "task" && !x.done).sort((x, y) => (x.due ?? "9999").localeCompare(y.due ?? "9999"));
  const done = acts.filter((x) => x.kind === "task" && x.done).sort((x, y) => (y.doneAt ?? "").localeCompare(x.doneAt ?? "")).slice(0, 5);
  const files = db.files.filter((f) => f.crmId === crm.id && f.recordId === rid).sort((x, y) => y.at.localeCompare(x.at));
  const names = new Map(db.users.map((u) => [u.email, u.name]));
  const who = (email: string) => (email === user.email ? "You" : names.get(email) ?? email);
  const history = db.audit.filter((e) => e.crmId === crm.id && e.target === `${mod.key}/${rid}` && HISTORY[e.action]);
  const timeline = [
    ...acts.filter((x) => x.kind === "note" || x.kind === "email").map((n) => ({ at: n.at, note: n })),
    ...history.map((h) => ({ at: h.at, event: h })),
  ].sort((x, y) => y.at.localeCompare(x.at)).slice(0, 60);
  const team = teamEmails(crm);
  const fileHref = (id: string) => `${base}/files/${id}`;
  // Addresses this record can be emailed at (encrypted fields are decrypted for the person viewing).
  const emailTo = mod.fields.filter((f) => f.type === "email" && canSeeField(f)).map((f) => decryptField(crm.id, rec.data[f.key]).trim()).filter(Boolean);

  // Phones and tablets read the record first and edit it on its own page (?edit=1).
  const here = `${base}/m/${mod.key}/${rid}`, one = mod.singular.toLowerCase();
  const edit = wantsEdit && editable;
  const cardOf = cardsFor(crm, mod, role), card = cardOf(rec);
  const stageField = fields.find((f) => f.key === mod.pipelineField);
  const nextStage = editable && stageField?.options ? stageAfter(stageField.options, String(rec.data[stageField.key] ?? "")) : undefined;
  const filled = fields.filter((f, i) => i > 0 && f.key !== mod.pipelineField && f.key !== mod.valueField && rec.data[f.key] != null && rec.data[f.key] !== "");
  const tel = values[fields.find((f) => f.type === "phone" && values[f.key])?.key ?? ""];
  const quick = "min-h-[72px] rounded-[20px] bg-white grid justify-items-center content-center gap-1.5 text-[14px] [&>svg]:size-[21px] [&>svg]:text-[var(--crm-text)]";
  const ownerForm = editable ? (
    <form action={setOwner.bind(null, slug, mod.key, rid)} className="space-y-3">
      <label className="block"><span className="block mb-2 text-[14.5px] text-muted">Owner</span><select name="owner" defaultValue={ownerOf(rec)} className="field">
        {teamMembers(crm).map((t) => <option key={t.email} value={t.email}>{t.name}</option>)}
        {!teamMembers(crm).some((t) => t.email === ownerOf(rec)) && <option value={ownerOf(rec)}>{ownerOf(rec)} (left the team)</option>}
      </select></label>
      <button className="app-btn">Change owner</button>
    </form>
  ) : null;

  return (
    <RuntimeShell a={a} active={mod.key}>
      <div data-focus className="tab:grid tab:grid-cols-[minmax(230px,300px)_minmax(0,1fr)] tab:gap-4 tab:items-start">
        {/* Tablets keep the list beside the open record. */}
        <nav aria-label={`All ${mod.name.toLowerCase()}`} className="hidden tab:block sticky top-5 max-h-[calc(100dvh-40px)] overflow-y-auto [scrollbar-width:none]">
          <Link href={`${base}/m/${mod.key}?view=table`} className="flex items-baseline gap-2 pb-3 text-[26px] leading-tight tracking-[-0.035em]">{mod.name}<span className="text-[16px] tracking-normal text-muted tabular-nums">{listRecords(crm.id, mod.key).length}</span></Link>
          <ul className="space-y-2.5 p-0.5">
            {[rec, ...listRecords(crm.id, mod.key).filter((r) => r.id !== rid).sort((x, y) => y.createdAt.localeCompare(x.createdAt)).slice(0, 40)].map((r) => <li key={r.id}><Link href={`${base}/m/${mod.key}/${r.id}`} aria-current={r.id === rid ? "page" : undefined} className={clsx("block rounded-[20px] bg-white p-3.5", r.id === rid && "ring-2 ring-[var(--crm)]")}><CardBody c={cardOf(r)} /></Link></li>)}
          </ul>
        </nav>
        <div className="min-w-0">
        {/* The record as a page of an app. */}
        <div className="md:hidden tab:block">
          {edit ? (
            <div className="mb-4 flex items-center gap-3"><Link href={here} aria-label="Close" className="size-[46px] shrink-0 grid place-items-center rounded-full bg-white"><X className="size-5" /></Link><h1 className="min-w-0 truncate text-[22px] tracking-[-0.03em]">Edit {one}</h1></div>
          ) : (
            <div className="mb-3 tab:mb-4">
              <div className="flex items-center justify-between">
                <Link href={`${base}/m/${mod.key}`} aria-label={`Back to ${mod.name.toLowerCase()}`} className="tab:invisible size-[46px] grid place-items-center rounded-full bg-white"><ArrowLeft className="size-5" /></Link>
                {(ownerForm || canDelete(role, crm)) && (
                  <SheetButton title={card.title} label="More actions" icon={<Ellipsis className="size-[22px]" />} className="size-[46px] grid place-items-center rounded-full bg-white">
                    {ownerForm}
                    {canDelete(role, crm) && <form action={deleteRecord.bind(null, slug, mod.key, rid)} className="mt-3"><DeleteInSheet title={`Delete this ${one}?`} body={`“${recordTitle(crm, mod, rec)}” and its notes, tasks and files are deleted for the whole team. This can't be undone.`} /></form>}
                  </SheetButton>
                )}
              </div>
              <h1 className="mt-3.5 tab:mt-0 text-[30px] leading-[1.12] tracking-[-0.04em] break-words">{card.title}</h1>
              {(card.stage || card.sub) && <div className="mt-2.5 flex items-center gap-3 text-[15px] text-muted">{card.stage && card.tone && <StageTag stage={card.stage} tone={card.tone} />}<span className="min-w-0 truncate">{card.sub}</span></div>}
              {card.value && <div className="mt-2.5 text-[36px] leading-tight font-medium tracking-[-0.045em] tabular-nums">{card.value}</div>}
              <div className="mt-4 grid grid-flow-col auto-cols-fr gap-2">
                {tel && <a href={`tel:${tel.replace(/[^+\d]/g, "")}`} className={quick}><Phone /> Call</a>}
                {emailTo[0] && <a href={`mailto:${emailTo[0]}`} className={quick}><Mail /> Email</a>}
                <a href="#tasks" className={quick}><Check /> Tasks</a>
                <a href="#notes" className={quick}><MessageSquare /> Notes</a>
              </div>
              <dl className="mt-2.5 rounded-[22px] bg-white px-4 py-1.5">
                {[...filled.map((f) => [f.key, f.label, display(crm, mod, rec, f.key, { reveal: true }), f.type === "longtext"] as const), ["_owner", "Owner", who(ownerOf(rec)), false] as const].map(([k, label, v, long]) => (
                  <div key={k} className={clsx("py-3 border-t border-line first:border-0 text-[16px]", long ? "" : "flex justify-between gap-5")}><dt className="shrink-0 text-muted">{label}</dt><dd className={clsx("min-w-0 break-words", long ? "mt-1 whitespace-pre-wrap" : "text-right")}>{v}</dd></div>
                ))}
              </dl>
              {editable && (
                <div className="phone-bar tab:mt-2.5 tab:flex tab:gap-2.5">
                  <Link href={`${here}?edit=1`} className="app-btn is-soft !w-auto !flex-none max-md:min-w-[104px] tab:!bg-white tab:min-w-[120px]"><Pencil className="size-[18px]" /> Edit</Link>
                  {nextStage && <form action={moveStage.bind(null, slug, mod.key, rid, nextStage)} className="flex-1 min-w-0"><button className="app-btn"><span className="truncate">Move to {nextStage}</span><ArrowRight className="size-[18px] shrink-0" /></button></form>}
                </div>
              )}
            </div>
          )}
        </div>
        <div className="max-md:hidden tab:hidden">
        <Link href={`${base}/m/${mod.key}`} className="text-[15px] text-muted inline-flex items-center gap-1.5 hover:text-ink"><ArrowLeft className="size-4" /> {mod.name}</Link>
        <div className="flex flex-wrap items-center gap-3 mt-2 mb-5">
          <h1 className="text-[30px] leading-tight tracking-[-0.035em]">{recordTitle(crm, mod, rec)}</h1>
          {canDelete(role, crm) && <form action={deleteRecord.bind(null, slug, mod.key, rid)} className="ml-auto"><Submit variant="ghost" confirm={{ title: `Delete this ${mod.singular.toLowerCase()}?`, body: `“${recordTitle(crm, mod, rec)}” and its notes, tasks and files are deleted for the whole team. This can't be undone.`, confirmLabel: "Delete" }}><Trash2 className="size-3.5" /> Delete</Submit></form>}
        </div>
        <div className="-mt-3 mb-5 flex flex-wrap items-center gap-2 text-[15px] text-muted">
          <User className="size-4" /> Owner
          {editable ? (
            <form action={setOwner.bind(null, slug, mod.key, rid)} className="flex items-center gap-2">
              <select name="owner" defaultValue={ownerOf(rec)} aria-label="Record owner" className="field !h-9 !w-auto !text-[14.5px] !py-0">
                {teamMembers(crm).map((t) => <option key={t.email} value={t.email}>{t.name}</option>)}
                {!teamMembers(crm).some((t) => t.email === ownerOf(rec)) && <option value={ownerOf(rec)}>{ownerOf(rec)} (left the team)</option>}
              </select>
              <Submit>Change</Submit>
            </form>
          ) : <span className="text-ink-2">{who(ownerOf(rec))}</span>}
        </div>
        </div>
        {sensitive.length > 0 && <p className="text-[14px] text-muted mb-4 max-md:mt-4 max-md:items-start max-md:[&>svg]:mt-1 max-md:[&>svg]:shrink-0 flex items-center gap-1.5"><Lock className="size-3.5 text-brand" /> Encrypted fields are shown to you and this view was recorded in the audit log.</p>}

        <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_380px] tab:!flex tab:flex-col tab:!items-stretch gap-4 items-start max-md:flex max-md:flex-col max-md:items-stretch max-md:gap-3">
          <div className={clsx("space-y-4 min-w-0 max-md:contents max-md:[&>*]:!m-0 max-md:[&>*]:order-2 tab:contents tab:[&>*]:!m-0 tab:[&>*]:order-2", edit && "max-md:[&>*:not(:first-child)]:hidden tab:[&>*:not(:first-child)]:hidden")}>
            <div className={clsx("card p-5 sm:p-6", !edit && "max-md:hidden tab:hidden")}>
              <RecordForm doneHref={edit ? here : undefined} fields={fields} values={values} relations={relations} team={teamMembers(crm)} action={updateRecord.bind(null, slug, mod.key, rid)} submit="Save changes" readOnly={!editable}
                consent={tracksConsent(crm, mod) ? { current: rec.consent ?? null, sources: CONSENT_SOURCES, recorded: rec.consent ? `Recorded ${formatDateTime(rec.consent.at, loc)} by ${who(rec.consent.by)}` : undefined } : undefined} />
            </div>

            {related.map(({ module: rm, field: rf, records: rr }) => {
              const sub = visibleFields(rm, role).find((f) => f.key !== rf.key && f.showInTable !== false && !f.sensitive && f.type !== "longtext" && f !== visibleFields(rm, role)[0]);
              const label = related.filter((x) => x.module.key === rm.key).length > 1 ? `${rm.name} (${rf.label})` : rm.name;
              return (
                <section key={`${rm.key}.${rf.key}`} className="card p-5 sm:p-6">
                  <div className="flex items-center gap-2 font-semibold text-[17px] mb-3">
                    <Link2 className="size-4 text-[var(--crm-text)]" /> {label} <span className="text-faint font-normal text-[15px]">{rr.length}</span>
                    {editable && (
                      <Link href={`${base}/m/${rm.key}?new=1&link=${encodeURIComponent(`${rf.key}:${rid}`)}`} className="ml-auto inline-flex items-center gap-1 text-[14px] font-medium text-[var(--crm-text)] hover:underline">
                        <Plus className="size-3.5" /> Add {rm.singular.toLowerCase()}
                      </Link>
                    )}
                  </div>
                  {rr.length === 0 ? <p className="text-[15px] text-muted">No {rm.name.toLowerCase()} linked to this {mod.singular.toLowerCase()} yet.</p> : (
                    <ul className="divide-y divide-line">
                      {rr.slice(0, 10).map((r) => (
                        <li key={r.id} className="py-2.5 flex items-center gap-3 text-[15px]">
                          <Link href={`${base}/m/${rm.key}/${r.id}`} className="font-medium truncate hover:underline">{recordTitle(crm, rm, r)}</Link>
                          {sub && display(crm, rm, r, sub.key) && <span className="ml-auto text-muted text-[13.5px] truncate max-w-[50%]">{display(crm, rm, r, sub.key)}</span>}
                        </li>
                      ))}
                    </ul>
                  )}
                  {rr.length > 10 && <Link href={`${base}/m/${rm.key}?f_${rf.key}=${encodeURIComponent(rid)}`} className="mt-2 inline-block text-[14px] text-muted hover:text-ink">See all {rr.length}</Link>}
                </section>
              );
            })}

            {editable && emailTo.length > 0 && (
              <section className="card p-5 sm:p-6">
                <div className="flex items-center gap-2 font-semibold text-[17px] mb-4"><Mail className="size-4 text-[var(--crm-text)]" /> Send an email</div>
                {mailEnabled() ? (
                  <ActionForm action={sendRecordEmail.bind(null, slug, mod.key, rid)} submit="Send email" variant="secondary" className="[&_.space-y-4]:space-y-2">
                    <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-[180px_minmax(0,1fr)] gap-2">
                      <select name="to" aria-label="To" className="field" defaultValue={emailTo[0]}>{emailTo.map((e) => <option key={e}>{e}</option>)}</select>
                      <input name="subject" required maxLength={200} placeholder="Subject" aria-label="Subject" className="field" />
                    </div>
                    <textarea name="body" required rows={5} maxLength={20000} placeholder={`Hi ${recordTitle(crm, mod, rec).split(" ")[0]},`} aria-label="Message" className="field" />
                    <p className="text-[13.5px] text-faint">Sent as {user.name} via {crm.name}. Replies go to {user.email}. The email is saved below in Notes &amp; history.</p>
                  </ActionForm>
                ) : <p className="text-[15px] text-muted">Email isn&rsquo;t set up on this server yet, so the CRM can&rsquo;t send emails. Ask the platform admin to add a Resend key.</p>}
              </section>
            )}

            {/* Files */}
            <section className="card p-5 sm:p-6">
              <div className="flex items-center gap-2 font-semibold text-[17px] mb-4"><Paperclip className="size-4 text-[var(--crm-text)]" /> Files <span className="text-faint font-normal text-[15px]">{files.length}</span></div>
              {files.length > 0 && (
                <ul className="divide-y divide-line mb-4">
                  {files.map((f) => (
                    <li key={f.id} className="py-2.5 flex items-center gap-3 text-[15px]">
                      <FileText className="size-4 text-faint shrink-0" />
                      <a href={fileHref(f.id)} target="_blank" rel="noreferrer" className="font-medium truncate hover:underline">{f.name}</a>
                      <span className="text-faint text-[13.5px] shrink-0">{size(f.size)}, {who(f.by)}, {ago(f.at)}</span>
                      <div className="ml-auto flex items-center gap-1 shrink-0">
                        <a href={`${fileHref(f.id)}?download=1`} className="text-[13.5px] text-muted hover:text-ink px-2">Download</a>
                        {editable && (f.by === user.email || admin) && (
                          <form action={deleteFile.bind(null, slug, mod.key, rid, f.id)}><Submit variant="ghost" label={`Delete ${f.name}`} confirm={{ title: `Delete ${f.name}?`, body: "The file is removed for everyone. This can't be undone.", confirmLabel: "Delete file" }}><Trash2 className="size-3.5" /></Submit></form>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {editable ? (
                <ActionForm action={uploadFile.bind(null, slug, mod.key, rid)} submit="Upload" variant="secondary" inline>
                  <FileDrop compact label="File to upload" prompt="Choose a file or drop it here" required />
                </ActionForm>
              ) : files.length === 0 && <p className="text-[15px] text-muted">No files yet.</p>}
              {editable && <p className="text-[13.5px] text-faint mt-2">Up to 10 MB per file. Downloads are recorded in the audit log.</p>}
            </section>

            <p className="text-[13.5px] text-faint">Created by {who(rec.createdBy)} on {formatDateTime(rec.createdAt, loc)}. Updated {formatDateTime(rec.updatedAt, loc)}</p>
          </div>

          {/* Activity */}
          <aside className={clsx("space-y-4 max-md:contents max-md:[&>*]:!m-0 tab:contents tab:[&>*]:!m-0", edit && "max-md:[&>*]:hidden tab:[&>*]:hidden")}>
            <section id="tasks" className="card p-5 sm:p-6 scroll-mt-4">
              <div className="flex items-center gap-2 font-semibold text-[17px] mb-3"><CalendarClock className="size-4 text-[var(--crm-text)]" /> Tasks <span className="text-faint font-normal text-[15px]">{open.length} open</span></div>
              {open.length + done.length > 0 && (
                <ul className="space-y-1 mb-4">
                  {[...open, ...done].map((t) => {
                    const overdue = !t.done && t.due && t.due < today;
                    return (
                      <li key={t.id} className="group flex items-start gap-2 text-[15px] py-1">
                        {editable ? (
                          <form action={toggleTask.bind(null, slug, mod.key, rid, t.id)}>
                            <button aria-label={t.done ? "Mark as not done" : "Mark as done"} className="hit mt-0.5 cursor-pointer text-faint hover:text-[var(--crm-text)]">
                              {t.done ? <CheckCircle2 className="size-5 text-mint" /> : <Circle className="size-5" />}
                            </button>
                          </form>
                        ) : t.done ? <CheckCircle2 className="size-4 mt-0.5 text-mint" /> : <Circle className="size-4 mt-0.5 text-faint" />}
                        <div className="min-w-0 flex-1">
                          <div className={clsx("break-words", t.done && "line-through text-faint")}>{t.body}</div>
                          <div className="text-[13.5px] text-faint flex flex-wrap gap-x-2">
                            {t.due && <span className={clsx(overdue && "text-[#a3261c] font-medium")}>{overdue ? "Late, " : "Due "}{formatDayShort(t.due, loc.dateFormat)}</span>}
                            {t.assignee && <span className="inline-flex items-center gap-1"><User className="size-3" />{who(t.assignee)}</span>}
                          </div>
                        </div>
                        {editable && (t.by === user.email || admin) && (
                          <form action={deleteActivity.bind(null, slug, mod.key, rid, t.id)} className="md:opacity-0 group-hover:opacity-100 focus-within:opacity-100">
                            <IconSubmit label="Delete task" className="hit text-faint hover:text-coral cursor-pointer"
                              confirm={{ title: "Delete this task?", body: `“${t.body.length > 80 ? `${t.body.slice(0, 80)}…` : t.body}” is removed for everyone.`, confirmLabel: "Delete task" }}>
                              <Trash2 className="size-3.5" />
                            </IconSubmit>
                          </form>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
              {editable ? (
                <ActionForm action={addTask.bind(null, slug, mod.key, rid)} submit="Add task" variant="secondary" className="[&_.space-y-4]:space-y-2">
                  <input name="body" aria-label="New task" required maxLength={500} placeholder="e.g. Call back about the quote" className="field" />
                  <div className="grid grid-cols-2 gap-2">
                    <input name="due" type="date" aria-label="Due date" className="field" />
                    <select name="assignee" aria-label="Assign to" defaultValue={user.email.toLowerCase()} className="field">
                      <option value="">Unassigned</option>
                      {team.map((e) => <option key={e} value={e}>{e === user.email.toLowerCase() ? "Me" : names.get(e) ?? e}</option>)}
                    </select>
                  </div>
                </ActionForm>
              ) : open.length + done.length === 0 && <p className="text-[15px] text-muted">No tasks.</p>}
            </section>

            <section id="notes" className="card p-5 sm:p-6 scroll-mt-4">
              <div className="flex items-center gap-2 font-semibold text-[17px] mb-3"><StickyNote className="size-4 text-[var(--crm-text)]" /> Notes &amp; history</div>
              {editable && (
                <div className="mb-4">
                  <ActionForm action={addNote.bind(null, slug, mod.key, rid)} submit="Add note" variant="secondary" className="[&_.space-y-4]:space-y-2">
                    <textarea name="body" aria-label="New note" required rows={3} maxLength={5000} placeholder="Write a note for the team…" className="field" />
                  </ActionForm>
                </div>
              )}
              {timeline.length === 0 ? <p className="text-[15px] text-muted">Nothing yet.</p> : (
                <ol className="space-y-3">
                  {timeline.map((x) => "note" in x && x.note ? (
                    <li key={x.note.id} className="group rounded-[18px] bg-paper p-4 text-[15px]">
                      <div className="flex items-center gap-2 text-[13.5px] text-faint mb-1">
                        <span className="font-medium text-ink-2">{who(x.note.by)}</span> {ago(x.note.at)}
                        {editable && (x.note.by === user.email || admin) && (
                          <form action={deleteActivity.bind(null, slug, mod.key, rid, x.note.id)} className="ml-auto md:opacity-0 group-hover:opacity-100 focus-within:opacity-100">
                            <IconSubmit label="Delete note" className="hit text-faint hover:text-coral cursor-pointer"
                              confirm={{ title: "Delete this note?", body: "It's removed for everyone. This can't be undone.", confirmLabel: "Delete note" }}>
                              <Trash2 className="size-3.5" />
                            </IconSubmit>
                          </form>
                        )}
                      </div>
                      {x.note.kind === "email" && (
                        <div className="flex items-center gap-1.5 text-[13.5px] text-ink-2 mb-1"><Mail className="size-3.5 text-[var(--crm-text)]" /> Email to {x.note.to}: <span className="font-medium">{x.note.subject}</span></div>
                      )}
                      <p className="whitespace-pre-wrap break-words text-ink-2">{x.note.body}</p>
                    </li>
                  ) : "event" in x && x.event ? (
                    <li key={x.event.id} className="flex items-center gap-2 text-[13.5px] text-muted px-1">
                      <History className="size-3.5 text-faint shrink-0" />
                      <span><span className="text-ink-2">{who(x.event.actor)}</span> {HISTORY[x.event.action]}{x.event.action === "record.stage_changed" && x.event.meta?.stage ? ` to ${String(x.event.meta.stage)}` : ""}</span>
                      <span className="ml-auto text-faint shrink-0">{ago(x.event.at)}</span>
                    </li>
                  ) : null)}
                </ol>
              )}
            </section>
          </aside>
        </div>
        </div>
      </div>
    </RuntimeShell>
  );
}

function size(n: number) {
  return n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1)} MB`;
}
