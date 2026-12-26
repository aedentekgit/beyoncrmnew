"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import QRCode from "qrcode";
import { currentSession, requireCrmOwner, requireUser, roleFor } from "@/lib/auth";
import { sendVerification } from "@/lib/account";
import { appUrl, sendMail } from "@/lib/mail";
import { audit } from "@/lib/audit";
import fs from "node:fs/promises";
import path from "node:path";
import { id, mutate, now, read } from "@/lib/db";
import { dropRecordExtras, filePath, unlinkAll } from "@/lib/records";
import { schemaDiff, type SchemaChange } from "@/lib/schema-diff";
import { dropCrm, removeCrmFiles } from "@/lib/purge";
import { decryptField, newTotpSecret, randomToken, sha256, verifyTotp } from "@/lib/crypto";
import { newRecoveryCodes } from "@/lib/recovery";
import { awaitingConfirmation, emailConfirmed, hasSubscription, memberMatches } from "@/lib/saas-core";
import { checkDomain, createCrm, createProblem, listRecords, newDomainToken, normaliseHost, PLATFORM_DOMAIN, sanitizeSchema, serverRegion, updateCrm } from "@/lib/crm";
import { isCurrency, isDateFormat, isTimeZone } from "@/lib/format";
import { plan } from "@/lib/plans";
import { count } from "@/lib/plans-core";
import { template } from "@/lib/templates";
import { stripeCancel, stripeChangePlan, stripeCheckout, stripeKeep, StripeError, stripePortal } from "@/lib/integrations";
import { deleteAppsOf } from "@/lib/totalum";
import { demoBilling, endSubscription, paymentProvider, planProblem } from "@/lib/billing";
import { PaddleError, paddleCancel, paddleChangePlan, paddleCheckout, paddleKeep, paddlePortal, type PaidPlan } from "@/lib/paddle";
import type { CrmSchema, PlanId, SecuritySettings } from "@/lib/types";
import { SchemaZ } from "@/lib/schema-check";

/** link: a URL to show with the success line (e.g. an invite link when email isn't configured). */
export type ActionState = { error?: string; ok?: string; link?: string; codes?: string[] } | undefined;

// ---- Create ------------------------------------------------------------------------
export async function createFromTemplate(fd: FormData) {
  const user = await requireUser();
  const problem = createProblem(user);
  if (problem) redirect("/app/crms?notice=limit");
  const t = template(String(fd.get("template")));
  const name = String(fd.get("name") || "").trim() || t.name;
  const crm = await createCrm(user, { name, description: t.description, color: t.color, template: t.id, schema: t.build() });
  await audit(crm.id, user.email, "crm.created", crm.name, { template: t.id });
  redirect(`/build/${crm.id}`);
}

// ---- Builder -----------------------------------------------------------------------
export async function saveSchema(crmId: string, schema: CrmSchema, meta: { name: string; color: string }): Promise<ActionState> {
  const { user, crm } = await requireCrmOwner(crmId);
  const parsed = SchemaZ.safeParse(schema);
  if (!parsed.success) return { error: `Can't save: ${parsed.error.issues[0].path.join(".")} ${parsed.error.issues[0].message}` };
  const clean = sanitizeSchema(parsed.data as CrmSchema);
  // A CRM that already has more (its plan or the plan's limits changed) can still be edited, just not grown.
  const limit = plan(crm.plan).limits.modules;
  if (parsed.data.modules.length > Math.max(limit, crm.schema.modules.length)) return { error: `The ${plan(crm.plan).name} plan includes ${count(limit, "module")}. Upgrade to a bigger plan to add more.` };
  const keys = parsed.data.modules.map((m) => m.key);
  if (new Set(keys).size !== keys.length) return { error: "Two modules share the same key. Rename one." };
  for (const m of clean.modules) {
    const fk = m.fields.map((f) => f.key);
    if (new Set(fk).size !== fk.length) return { error: `Two fields in ${m.name} share the same key. Rename one.` };
  }
  await updateCrm(crmId, (c) => {
    c.schema = clean;
    c.name = meta.name.trim().slice(0, 60) || c.name;
    if (/^#[0-9a-fA-F]{6}$/.test(meta.color)) c.color = meta.color;
  });
  await audit(crmId, user.email, "schema.saved", `${parsed.data.modules.length} modules`);
  revalidatePath(`/app/crm/${crmId}`, "layout");
  return { ok: "Draft saved" };
}

/**
 * What publishing this draft would change for the live CRM, so the owner can check before it goes live.
 * Read-only. `first` is true when the CRM has never been published (nothing live to compare with).
 */
export async function previewPublish(crmId: string, draft?: CrmSchema): Promise<{ first: boolean; changes: SchemaChange[]; error?: string }> {
  const { crm } = await requireCrmOwner(crmId);
  const parsed = SchemaZ.safeParse(draft ?? crm.schema);
  if (!parsed.success) return { first: false, changes: [], error: "Check the draft for errors first." };
  if (!crm.published) return { first: true, changes: [] };
  const changes = schemaDiff(crm.published, sanitizeSchema(parsed.data as CrmSchema), (k) => listRecords(crm.id, k));
  return { first: false, changes: changes.slice(0, 40) };
}

const PUBLISH_NEEDS_PLAN = "Publishing needs a paid plan. Free lets you build and preview a draft; pick a plan in Plan & billing to put it live.";

export async function publish(crmId: string): Promise<ActionState> {
  const { user, crm } = await requireCrmOwner(crmId);
  if (!plan(crm.plan).canPublish) return { error: PUBLISH_NEEDS_PLAN, link: `/app/crm/${crmId}/billing?need=publish` };
  if (crm.kind === "custom") return { error: "This is a Custom CRM. Publish it from its builder.", link: `/build/${crmId}` };
  const limit = plan(crm.plan).limits.modules;
  if (crm.schema.modules.length > Math.max(limit, crm.published?.modules.length ?? 0)) return { error: `${plan(crm.plan).name} allows ${limit} modules. Remove some in the builder or upgrade.` };
  const version = (crm.versions.at(-1)?.version ?? 0) + 1;
  const schema = sanitizeSchema(crm.schema);
  await updateCrm(crmId, (c) => {
    c.schema = schema;
    c.published = structuredClone(schema);
    c.status = "live";
    c.versions.push({ version, publishedAt: now(), publishedBy: user.email, schema: structuredClone(schema) });
    if (c.versions.length > 50) c.versions.shift();
  });
  await audit(crmId, user.email, "crm.published", `v${version}`);
  revalidatePath(`/app/crm/${crmId}`, "layout");
  revalidatePath("/s/[slug]", "layout");
  return { ok: `Version ${version} is live` };
}

export async function rollback(crmId: string, version: number) {
  const { user, crm } = await requireCrmOwner(crmId);
  if (!plan(crm.plan).canPublish) return;
  // Rolling back publishes the old schema as a new version, so history stays linear and you can
  // always roll forward again. The draft follows only if it had no unpublished edits.
  let next = 0;
  await updateCrm(crmId, (c) => {
    const v = c.versions.find((x) => x.version === version);
    if (!v) return;
    const draftClean = JSON.stringify(c.schema) === JSON.stringify(c.published);
    next = (c.versions.at(-1)?.version ?? 0) + 1;
    c.published = structuredClone(v.schema);
    if (draftClean) c.schema = structuredClone(v.schema);
    c.status = "live";
    c.versions.push({ version: next, publishedAt: now(), publishedBy: user.email, schema: structuredClone(v.schema), restoredFrom: version });
    if (c.versions.length > 50) c.versions.shift();
  });
  await audit(crmId, user.email, "crm.rolled_back", `v${version} -> v${next}`);
  revalidatePath(`/app/crm/${crmId}`, "layout");
  revalidatePath("/s/[slug]", "layout");
}

// ---- Rename / delete ---------------------------------------------------------------
export async function renameCrm(crmId: string, name: string): Promise<ActionState> {
  const { user, crm } = await requireCrmOwner(crmId);
  const clean = name.trim().slice(0, 60);
  if (!clean) return { error: "Give the CRM a name." };
  if (clean === crm.name) return { ok: "Saved" };
  await updateCrm(crmId, (c) => void (c.name = clean));
  await audit(crmId, user.email, "crm.renamed", `${crm.name} -> ${clean}`);
  revalidatePath("/app", "layout");
  return { ok: "Saved" };
}

/** Owner only. Removes the CRM, all its records and its audit log. Its link stops working at once. */
export async function deleteCrm(crmId: string, confirmName: string): Promise<ActionState> {
  const { user, crm } = await requireCrmOwner(crmId);
  if (roleFor(crm, user) !== "owner") return { error: "Only the owner can delete this CRM." };
  if (confirmName.trim() !== crm.name) return { error: "Type the CRM's name exactly to confirm." };
  // Stop the subscription first: if that fails, the CRM stays, so nobody pays for something that's gone.
  try { await endSubscription(crm); } catch (e) { return { error: (e as Error).message }; }
  await deleteAppsOf(crm);
  await mutate((db) => dropCrm(db, crmId));
  await removeCrmFiles(crmId);
  // The CRM's own log went with it; the platform log keeps the fact that it was deleted.
  await audit(null, user.email, "crm.deleted", crm.name, { crmId });
  revalidatePath("/app", "layout");
  revalidatePath("/s/[slug]", "layout");
  return { ok: "Deleted" };
}

// ---- General settings (per CRM) ------------------------------------------------------

export async function saveCrmDetails(_: ActionState, fd: FormData): Promise<ActionState> {
  const crmId = String(fd.get("crmId"));
  const { user, crm } = await requireCrmOwner(crmId);
  const name = String(fd.get("name") || "").trim().slice(0, 60);
  const description = String(fd.get("description") || "").trim().slice(0, 280);
  if (!name) return { error: "Give the CRM a name." };
  await updateCrm(crmId, (c) => { c.name = name; c.description = description; });
  await audit(crmId, user.email, "crm.details_updated", name !== crm.name ? `${crm.name} -> ${name}` : undefined);
  revalidatePath("/app", "layout");
  revalidatePath("/s/[slug]", "layout");
  return { ok: "Saved" };
}

const RESERVED_SLUGS = new Set(["www", "app", "api", "admin", "cname", "mail", "docs", "status", "billing", "s", "login", "signup", "help", "support"]);

/** Changes the CRM's free link (slug.beyoncrm.app and /s/slug). The old link stops working at once. */
export async function changeSlug(_: ActionState, fd: FormData): Promise<ActionState> {
  const crmId = String(fd.get("crmId"));
  const { user, crm } = await requireCrmOwner(crmId);
  const slug = String(fd.get("slug") || "").trim().toLowerCase();
  if (slug === crm.slug) return { ok: "That's already the link." };
  if (!/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/.test(slug)) return { error: "Use 3–40 lower-case letters, numbers and dashes, not starting or ending with a dash." };
  if (RESERVED_SLUGS.has(slug)) return { error: "That name is reserved. Pick another." };
  if (read().crms.some((c) => c.slug === slug)) return { error: "Another CRM already uses that link." };
  await updateCrm(crmId, (c) => void (c.slug = slug));
  await audit(crmId, user.email, "crm.link_changed", `${crm.slug} -> ${slug}`);
  revalidatePath("/app", "layout");
  revalidatePath("/s/[slug]", "layout");
  return { ok: `The link is now ${slug}.${PLATFORM_DOMAIN}. Share the new link with your team.` };
}

export async function saveCrmLocale(_: ActionState, fd: FormData): Promise<ActionState> {
  const crmId = String(fd.get("crmId"));
  const { user } = await requireCrmOwner(crmId);
  const currency = fd.get("currency");
  const dateFormat = fd.get("dateFormat");
  const timeZone = fd.get("timeZone");
  if (!isCurrency(currency)) return { error: "Pick a currency." };
  if (!isDateFormat(dateFormat)) return { error: "Pick a date format." };
  if (!isTimeZone(timeZone)) return { error: "Pick a time zone." };
  await updateCrm(crmId, (c) => void (c.locale = { currency, dateFormat, timeZone }));
  await audit(crmId, user.email, "crm.locale_updated", undefined, { currency, dateFormat, timeZone });
  revalidatePath(`/app/crm/${crmId}`, "layout");
  revalidatePath("/s/[slug]", "layout");
  return { ok: "Saved. Your team now sees amounts and dates this way." };
}

/** Owner only. Hands the CRM to a teammate who has an account; the old owner stays on as an admin. */
export async function transferOwnership(_: ActionState, fd: FormData): Promise<ActionState> {
  const crmId = String(fd.get("crmId"));
  const { user, crm } = await requireCrmOwner(crmId);
  if (roleFor(crm, user) !== "owner") return { error: "Only the owner can transfer this CRM." };
  const email = String(fd.get("email") || "").trim().toLowerCase();
  const target = read().users.find((u) => u.email === email);
  if (!crm.members.some((m) => m.email.toLowerCase() === email)) return { error: "Pick someone on this CRM's team." };
  if (!target) return { error: "They need to create their BeyonCRM account with that email first." };
  if (!crm.members.some((m) => memberMatches(m, target))) return { error: "They need to confirm their email or open their invite link first." };
  const previous = read().users.find((u) => u.id === crm.ownerId);
  await updateCrm(crmId, (c) => {
    c.ownerId = target.id;
    c.members = c.members.filter((m) => m.email.toLowerCase() !== email);
    if (previous) c.members.push({ email: previous.email, role: "admin", addedAt: now(), userId: previous.id });
  });
  await audit(crmId, user.email, "crm.ownership_transferred", email);
  await sendMail({ to: email, subject: `You now own ${crm.name}`, text: `${user.name} transferred ${crm.name} to you. You now manage its plan, billing, domains and team.\n\n${await appUrl()}/app/crm/${crmId}` });
  revalidatePath("/app", "layout");
  return { ok: `${crm.name} now belongs to ${email}. ${user.superAdmin ? "The previous owner is" : "You're"} an admin.` };
}

/** Form version of deleteCrm for the General tab: on success it leaves the deleted CRM's pages. */
export async function deleteCrmForm(_: ActionState, fd: FormData): Promise<ActionState> {
  const r = await deleteCrm(String(fd.get("crmId")), String(fd.get("confirm") || ""));
  if (r?.error) return r;
  redirect("/app/crms");
}

// ---- Branding ----------------------------------------------------------------------

/** Accepts PNG, JPEG or WebP by their file signature (not the browser's claimed type). No SVG: it can carry script. */
function imageType(b: Buffer): string | null {
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length > 12 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  return null;
}

export async function uploadLogo(_: ActionState, fd: FormData): Promise<ActionState> {
  const crmId = String(fd.get("crmId"));
  const { user, crm } = await requireCrmOwner(crmId);
  const file = fd.get("logo");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose an image." };
  if (file.size > 1024 * 1024) return { error: "Logos can be up to 1 MB." };
  const bytes = Buffer.from(await file.arrayBuffer());
  const type = imageType(bytes);
  if (!type) return { error: "Use a PNG, JPG or WebP image." };
  const fid = id("fil_");
  const dest = filePath(crmId, fid);
  await fs.mkdir(path.dirname(dest), { recursive: true });
  await fs.writeFile(dest, bytes, { mode: 0o600 });
  const old = crm.logo;
  await mutate((db) => {
    db.files = db.files.filter((f) => !(f.crmId === crmId && f.recordId === "__logo"));
    db.files.push({ id: fid, crmId, module: "", recordId: "__logo", name: "logo", type, size: bytes.length, by: user.email, at: now() });
    const c = db.crms.find((x) => x.id === crmId);
    if (c) { c.logo = fid; c.updatedAt = now(); }
  });
  if (old) await fs.rm(filePath(crmId, old), { force: true });
  await audit(crmId, user.email, "branding.logo_updated");
  revalidatePath(`/app/crm/${crmId}`, "layout");
  revalidatePath("/s/[slug]", "layout");
  return { ok: "Logo updated" };
}

export async function removeLogo(crmId: string): Promise<void> {
  const { user, crm } = await requireCrmOwner(crmId);
  if (!crm.logo) return;
  await mutate((db) => {
    db.files = db.files.filter((f) => !(f.crmId === crmId && f.recordId === "__logo"));
    const c = db.crms.find((x) => x.id === crmId);
    if (c) { delete c.logo; c.updatedAt = now(); }
  });
  await fs.rm(filePath(crmId, crm.logo), { force: true });
  await audit(crmId, user.email, "branding.logo_removed");
  revalidatePath(`/app/crm/${crmId}`, "layout");
  revalidatePath("/s/[slug]", "layout");
}

export async function saveBranding(_: ActionState, fd: FormData): Promise<ActionState> {
  const crmId = String(fd.get("crmId"));
  const { user, crm } = await requireCrmOwner(crmId);
  const color = String(fd.get("color") || "");
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) return { error: "Pick a colour like #3355FF." };
  const showBranding = fd.get("showBranding") === "on";
  if (!showBranding && crm.plan === "free") return { error: "Removing “Built with BeyonCRM” starts on the Starter plan." };
  await updateCrm(crmId, (c) => { c.color = color; c.showBranding = showBranding; });
  await audit(crmId, user.email, "branding.updated", undefined, { color, showBranding });
  revalidatePath(`/app/crm/${crmId}`, "layout");
  revalidatePath("/s/[slug]", "layout");
  revalidatePath("/app", "layout");
  return { ok: "Branding saved" };
}

// ---- Domains -----------------------------------------------------------------------
export async function addDomain(_: ActionState, fd: FormData): Promise<ActionState> {
  const crmId = String(fd.get("crmId"));
  const { user, crm } = await requireCrmOwner(crmId);
  if (!plan(crm.plan).customDomain) return { error: "Custom domains start on the Starter plan." };
  const host = normaliseHost(String(fd.get("host") || ""));
  if (!host) return { error: "Enter a domain like crm.yourcompany.com" };
  if (read().crms.some((c) => c.domains.some((d) => d.host === host))) return { error: "That domain is already connected to a CRM." };
  if (crm.domains.length >= 5) return { error: "Up to 5 domains per CRM." };
  await updateCrm(crmId, (c) => void c.domains.push({ host, token: newDomainToken(), status: "pending" }));
  await audit(crmId, user.email, "domain.added", host);
  revalidatePath(`/app/crm/${crmId}/domains`);
  return { ok: `${host} added. Create the two DNS records below.` };
}

export async function verifyDomain(crmId: string, host: string) {
  const { user, crm } = await requireCrmOwner(crmId);
  const d = crm.domains.find((x) => x.host === host);
  if (!d) return;
  const r = await checkDomain(host, d.token);
  await updateCrm(crmId, (c) => {
    const x = c.domains.find((y) => y.host === host)!;
    x.checkedAt = now();
    x.status = r.ok ? "verified" : "pending";
    x.lastError = r.error;
    if (r.ok) x.verifiedAt = now();
  });
  if (r.ok) await audit(crmId, user.email, "domain.verified", host);
  revalidatePath(`/app/crm/${crmId}/domains`);
}

export async function removeDomain(crmId: string, host: string) {
  const { user } = await requireCrmOwner(crmId);
  await updateCrm(crmId, (c) => void (c.domains = c.domains.filter((d) => d.host !== host)));
  await audit(crmId, user.email, "domain.removed", host);
  revalidatePath(`/app/crm/${crmId}/domains`);
}

// ---- Security ----------------------------------------------------------------------
export async function saveSecurity(_: ActionState, fd: FormData): Promise<ActionState> {
  const crmId = String(fd.get("crmId"));
  const { user, crm } = await requireCrmOwner(crmId);
  const p = plan(crm.plan);
  const ips = String(fd.get("ipAllowlist") || "").split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);
  const bad = ips.find((ip) => !/^(\d{1,3}\.){3}\d{1,3}(\/(\d|[12]\d|3[0-2]))?$/.test(ip));
  if (bad) return { error: `"${bad}" is not an IPv4 address or CIDR range.` };
  if (ips.length && !p.ipAllowlist) return { error: "IP allowlists start on the Pro plan." };
  const requireMfa = fd.get("requireMfa") === "on";
  if (requireMfa && !user.mfaEnabled) return { error: "Turn on two-factor for your own account first, so you don't lock yourself out." };
  const next: SecuritySettings = {
    requireMfa: p.securityPack ? requireMfa : false,
    ipAllowlist: ips,
    sessionTimeoutMin: Math.min(Math.max(Number(fd.get("sessionTimeoutMin")) || 720, 15), 10080),
    maskSensitive: fd.get("maskSensitive") === "on",
    auditLog: true,
    // Data lives where this server runs; the setting records that region (one region per server for now).
    dataRegion: serverRegion() ?? crm.security.dataRegion,
    retentionDays: Math.max(0, Math.min(3650, Number(fd.get("retentionDays")) || 0)),
    consentTracking: fd.get("consentTracking") === "on",
    editorsCanDelete: fd.get("editorsCanDelete") === "on",
  };
  if (requireMfa && !p.securityPack) return { error: "Enforcing MFA for the whole team is part of the security pack (Starter and up)." };
  await updateCrm(crmId, (c) => void (c.security = next));
  await audit(crmId, user.email, "security.updated", undefined, next as unknown as Record<string, unknown>);
  revalidatePath(`/app/crm/${crmId}/security`);
  return { ok: "Security settings saved" };
}

export async function eraseByEmail(_: ActionState, fd: FormData): Promise<ActionState> {
  const crmId = String(fd.get("crmId"));
  const { user, crm } = await requireCrmOwner(crmId);
  const email = String(fd.get("email") || "").trim().toLowerCase();
  if (!email.includes("@")) return { error: "Enter the person's email address." };
  let removed = 0;
  // Check every stored module (draft and live schemas can differ) and decrypt before comparing.
  const emailKeysFor = (key: string) => new Set([...(crm.published?.modules ?? []), ...crm.schema.modules]
    .filter((m) => m.key === key).flatMap((m) => m.fields.filter((f) => f.type === "email").map((f) => f.key)));
  const files = await mutate((db) => {
    const recs = db.records[crmId] ?? {};
    const gone = new Set<string>();
    for (const key of Object.keys(recs)) {
      const emailKeys = [...emailKeysFor(key)];
      if (!emailKeys.length) continue;
      const before = recs[key].length;
      recs[key] = recs[key].filter((r) => {
        const hit = emailKeys.some((k) => decryptField(crmId, r.data[k]).trim().toLowerCase() === email);
        if (hit) gone.add(r.id);
        return !hit;
      });
      removed += before - recs[key].length;
    }
    // Their notes, tasks and attachments are personal data too.
    return dropRecordExtras(db, crmId, gone);
  });
  unlinkAll(files);
  await audit(crmId, user.email, "privacy.erased", email.replace(/(.).+@/, "$1•••@"), { records: removed });
  return { ok: removed ? `Erased ${removed} record${removed > 1 ? "s" : ""} for that person.` : "No records matched that email." };
}

// ---- Team --------------------------------------------------------------------------
export async function addMember(_: ActionState, fd: FormData): Promise<ActionState> {
  const crmId = String(fd.get("crmId"));
  const { user, crm } = await requireCrmOwner(crmId);
  const email = String(fd.get("email") || "").trim().toLowerCase();
  const role = String(fd.get("role")) as "admin" | "editor" | "viewer";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email" };
  if (!["admin", "editor", "viewer"].includes(role)) return { error: "Pick a role" };
  if (crm.members.length + 1 >= plan(crm.plan).limits.seats) return { error: `${plan(crm.plan).name} includes ${plan(crm.plan).limits.seats} seats. Upgrade for more.` };
  if (crm.members.some((m) => m.email === email)) return { error: "Already a member" };
  if (read().users.find((u) => u.id === crm.ownerId)?.email === email) return { error: "That's the owner's email." };
  await updateCrm(crmId, (c) => void c.members.push({ email, role, addedAt: now() }));
  await audit(crmId, user.email, "member.added", email, { role });
  const r = await sendInvite(crmId, crm.name, crm.slug, email, role, inviterName(user));
  revalidatePath(`/app/crm/${crmId}/team`);
  return r.sent
    ? { ok: `Invite emailed to ${email}.` }
    : { ok: `${email} was added. ${NOT_SENT}`, link: r.link };
}

const INVITE_DAYS = 14;
const NOT_SENT = "The invite email wasn't sent, so give them this private link yourself. Whoever opens it with that email gets in, so send it only to them:";
const inviterName = (u: { name: string; superAdmin?: boolean }) => (u.superAdmin ? "BeyonCRM support" : u.name);

/**
 * Sends (or re-sends) the invite email. Someone with a confirmed account just gets the CRM's address.
 * Everyone else gets a private link: opening it shows the invite really reached them, which is what
 * lets them in. Only the link's hash is kept, and a new link replaces the old one.
 */
async function sendInvite(crmId: string, crmName: string, slug: string, email: string, role: string, inviter: string) {
  const base = await appUrl();
  const account = read().users.find((u) => u.email === email);
  const hasAccount = !!account && emailConfirmed(account);
  let link = `${base}/s/${slug}`;
  if (!hasAccount) {
    const token = randomToken(24);
    await updateCrm(crmId, (c) => {
      const m = c.members.find((x) => x.email === email);
      if (m) { m.inviteHash = sha256(token); m.inviteExpires = new Date(Date.now() + INVITE_DAYS * 864e5).toISOString(); }
    });
    link = `${base}/join?token=${token}`;
  }
  const r = await sendMail({
    to: email,
    subject: `${inviter} invited you to ${crmName}`,
    text: `${inviter} added you to ${crmName} as ${role === "admin" ? "an admin" : `an ${role}`}.\n\n${hasAccount ? "Sign in with this email to open it:" : `Create your account with this email address, then the CRM opens. The link is only for you and works for ${INVITE_DAYS} days:`}\n\n${link}`,
  });
  return { ...r, link };
}

export async function resendInvite(crmId: string, email: string, _: ActionState, _fd: FormData): Promise<ActionState> {
  const { user, crm } = await requireCrmOwner(crmId);
  const m = crm.members.find((x) => x.email === email);
  if (!m) return { error: "They're no longer on this team." };
  const r = await sendInvite(crmId, crm.name, crm.slug, m.email, m.role, inviterName(user));
  await audit(crmId, user.email, "member.invite_resent", email);
  return r.sent ? { ok: `Invite emailed to ${email}.` } : { ok: NOT_SENT, link: r.link };
}

/** The signed-in person takes up an invite with its private link (see /join). */
export async function acceptInvite(_: ActionState, fd: FormData): Promise<ActionState> {
  const token = String(fd.get("token") || "");
  const user = await requireUser(`/join?token=${encodeURIComponent(token)}`);
  if (user.superAdmin) return { error: "You're in super admin mode. Exit it first." };
  const hash = sha256(token);
  const joined = token && await mutate((db) => {
    for (const c of db.crms) {
      const m = c.members.find((x) => x.inviteHash === hash);
      if (!m) continue;
      if (m.email.toLowerCase() !== user.email.toLowerCase() || !m.inviteExpires || m.inviteExpires < now()) return null;
      m.userId = user.id;
      delete m.inviteHash;
      delete m.inviteExpires;
      return { id: c.id, slug: c.slug };
    }
    return null;
  });
  if (!joined) return { error: "This invite link has expired or isn't for this account. Ask for a new one." };
  await audit(joined.id, user.email, "member.joined");
  revalidatePath("/app", "layout");
  redirect(`/s/${joined.slug}`);
}

/** Changes a teammate's role without removing them. */
export async function setMemberRole(crmId: string, email: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const { user } = await requireCrmOwner(crmId);
  const role = String(fd.get("role")) as "admin" | "editor" | "viewer";
  if (!["admin", "editor", "viewer"].includes(role)) return { error: "Pick a role" };
  await updateCrm(crmId, (c) => { const m = c.members.find((x) => x.email === email); if (m) m.role = role; });
  await audit(crmId, user.email, "member.role_changed", email, { role });
  revalidatePath(`/app/crm/${crmId}/team`);
  return { ok: "Role saved" };
}

export async function removeMember(crmId: string, email: string) {
  const { user } = await requireCrmOwner(crmId);
  await updateCrm(crmId, (c) => void (c.members = c.members.filter((m) => m.email !== email)));
  await audit(crmId, user.email, "member.removed", email);
  revalidatePath(`/app/crm/${crmId}/team`);
}

// ---- Billing -----------------------------------------------------------------------
export async function changePlan(fd: FormData) {
  const crmId = String(fd.get("crmId"));
  const target = String(fd.get("plan")) as PlanId;
  const { user, crm } = await requireCrmOwner(crmId);
  if (!["free", "starter", "pro", "business"].includes(target) || target === crm.plan) return;
  const back = `/app/crm/${crmId}/billing`;
  const fail = (msg: string): never => redirect(`${back}?status=error&reason=${encodeURIComponent(msg.slice(0, 300))}`);
  if (roleFor(crm, user) !== "owner") fail("Only the owner can change the plan.");
  const tooBig = planProblem(crm, target);
  if (tooBig) fail(tooBig);
  const provider = paymentProvider();
  const h = await headers();
  const origin = process.env.NEXT_PUBLIC_APP_URL || `${h.get("x-forwarded-proto") || "http"}://${h.get("host")}`;

  // A super admin gives a plan directly, unless a subscription is paying for the current one.
  if (user.superAdmin && !hasSubscription(crm)) {
    await updateCrm(crmId, (c) => void (c.plan = target));
    await audit(crmId, user.email, "plan.changed", target, { from: crm.plan, given: true });
    revalidatePath(`/app/crm/${crmId}`, "layout");
    redirect(`${back}?status=given`);
  }

  if (provider === "paddle") {
    const sub = crm.billing?.provider === "paddle" && crm.billing.subscriptionId && crm.billing.status !== "canceled" ? crm.billing.subscriptionId : null;
    let to: string;
    try {
      if (sub && target === "free") {
        // Keep what's paid for until the period ends; the webhook drops the plan to Free then.
        const r = await paddleCancel(sub);
        await updateCrm(crmId, (c) => { if (c.billing) { c.billing.cancelsAt = r.scheduled_change?.effective_at ?? undefined; c.billing.updatedAt = now(); } });
        await audit(crmId, user.email, "plan.cancel_scheduled", crm.plan, { provider: "paddle" });
        to = `${back}?status=cancel_scheduled`;
      } else if (sub) {
        if (crm.billing?.cancelsAt) await paddleKeep(sub);
        await paddleChangePlan(sub, target as PaidPlan);
        await updateCrm(crmId, (c) => { c.plan = target; if (c.billing) { delete c.billing.cancelsAt; c.billing.updatedAt = now(); } });
        await audit(crmId, user.email, "plan.changed", target, { provider: "paddle", prorated: true });
        to = `${back}?status=changed`;
      } else if (target === "free") {
        await updateCrm(crmId, (c) => void (c.plan = "free"));
        await audit(crmId, user.email, "plan.changed", target);
        to = back;
      } else {
        const txn = await paddleCheckout(crmId, target as PaidPlan, origin);
        await audit(crmId, user.email, "plan.checkout_started", target, { provider: "paddle", transaction: txn });
        to = `/pay?_ptxn=${encodeURIComponent(txn)}&crm=${encodeURIComponent(crmId)}`;
      }
    } catch (e) {
      const msg = e instanceof PaddleError ? e.message : "The payment service didn't respond.";
      to = `${back}?status=error&reason=${encodeURIComponent(msg.slice(0, 200))}`;
    }
    revalidatePath(`/app/crm/${crmId}`, "layout");
    redirect(to);
  }

  if (provider === "stripe") {
    const sub = crm.billing?.provider === "stripe" && hasSubscription(crm) ? crm.billing.subscriptionId : undefined;
    let to = back;
    try {
      if (sub && target === "free") {
        // Keep what's paid for until the period ends; the webhook drops the plan to Free then.
        const ends = await stripeCancel(sub);
        await updateCrm(crmId, (c) => { if (c.billing) { c.billing.cancelsAt = ends; c.billing.updatedAt = now(); } });
        await audit(crmId, user.email, "plan.cancel_scheduled", crm.plan, { provider: "stripe" });
        to = `${back}?status=cancel_scheduled`;
      } else if (sub) {
        await stripeChangePlan(sub, target as PaidPlan);
        await updateCrm(crmId, (c) => { c.plan = target; if (c.billing) { delete c.billing.cancelsAt; c.billing.updatedAt = now(); } });
        await audit(crmId, user.email, "plan.changed", target, { provider: "stripe", prorated: true });
        to = `${back}?status=changed`;
      } else if (target === "free") {
        await updateCrm(crmId, (c) => void (c.plan = "free"));
        await audit(crmId, user.email, "plan.changed", target);
      } else to = await stripeCheckout(crm, target as PaidPlan, user.email, origin);
    } catch (e) {
      to = `${back}?status=error&reason=${encodeURIComponent((e instanceof StripeError ? e.message : "The payment service didn't respond.").slice(0, 200))}`;
    }
    revalidatePath(`/app/crm/${crmId}`, "layout");
    redirect(to);
  }

  // No payment provider. Moving to Free always works; paid plans only switch by themselves in demo mode.
  if (target !== "free" && !demoBilling()) fail("Online payments aren't switched on yet. Contact support to upgrade.");
  if (hasSubscription(crm)) fail("Your subscription can't be changed right now. Contact support.");
  await updateCrm(crmId, (c) => void (c.plan = target));
  await audit(crmId, user.email, "plan.changed", target, { demo: !provider });
  revalidatePath(`/app/crm/${crmId}`, "layout");
}

/** Takes back a cancellation before it happens. */
export async function keepPlan(crmId: string) {
  const { user, crm } = await requireCrmOwner(crmId);
  const b = crm.billing;
  const back = `/app/crm/${crmId}/billing`;
  if (roleFor(crm, user) !== "owner" || !b?.cancelsAt || !b.subscriptionId) redirect(back);
  let to = `${back}?status=kept`;
  try {
    await (b.provider === "paddle" ? paddleKeep(b.subscriptionId) : stripeKeep(b.subscriptionId));
    await updateCrm(crmId, (c) => { if (c.billing) { delete c.billing.cancelsAt; c.billing.updatedAt = now(); } });
    await audit(crmId, user.email, "plan.cancel_withdrawn", crm.plan, { provider: b.provider });
  } catch (e) {
    to = `${back}?status=error&reason=${encodeURIComponent((e as Error).message.slice(0, 200))}`;
  }
  revalidatePath(`/app/crm/${crmId}`, "layout");
  redirect(to);
}

/** Opens the payment provider's customer portal for this CRM's subscription: invoices, card, cancel. */
export async function openBillingPortal(crmId: string) {
  const { user, crm } = await requireCrmOwner(crmId);
  const b = crm.billing;
  if (!b?.customerId || roleFor(crm, user) !== "owner") redirect(`/app/crm/${crmId}/billing`);
  let url: string;
  try {
    url = b.provider === "paddle" ? await paddlePortal(b.customerId, b.subscriptionId) : await stripePortal(b.customerId, `${await appUrl()}/app/crm/${crmId}/billing`);
  } catch (e) {
    redirect(`/app/crm/${crmId}/billing?status=error&reason=${encodeURIComponent(e instanceof PaddleError || e instanceof StripeError ? e.message : "The payment service didn't respond.")}`);
  }
  redirect(url);
}

// ---- Account: email verification and sessions -------------------------------------
export async function resendVerification(): Promise<ActionState> {
  const user = await requireUser();
  if (user.emailVerified !== false) return { ok: "Your email is already confirmed." };
  const r = await sendVerification(user);
  if (r.sent) return { ok: `Sent. Check ${user.email} for the link.` };
  return r.devLink ? { ok: "Email isn't configured in development. Use this link:", link: r.devLink } : { error: "We couldn't send the email. Try again in a few minutes." };
}

export async function revokeSession(sessionId: string): Promise<void> {
  const user = await requireUser("/app/settings/security");
  await mutate((db) => void (db.sessions = db.sessions.filter((s) => !(s.id === sessionId && s.userId === user.id))));
  await audit(null, user.email, "session.revoked");
  revalidatePath("/app/settings", "layout");
}

export async function revokeOtherSessions(): Promise<void> {
  const user = await requireUser("/app/settings/security");
  const current = (await currentSession())?.session.id;
  let n = 0;
  await mutate((db) => {
    const before = db.sessions.length;
    db.sessions = db.sessions.filter((s) => s.userId !== user.id || s.id === current);
    n = before - db.sessions.length;
  });
  await audit(null, user.email, "session.revoked_others", undefined, { count: n });
  revalidatePath("/app/settings", "layout");
}

// ---- Account MFA -------------------------------------------------------------------
export async function startMfa(): Promise<{ secret: string; qr: string }> {
  const user = await requireUser();
  const secret = newTotpSecret();
  await mutate((db) => {
    const u = db.users.find((x) => x.id === user.id)!;
    if (!u.mfaEnabled) u.mfaSecret = secret;
  });
  const uri = `otpauth://totp/BeyonCRM:${encodeURIComponent(user.email)}?secret=${secret}&issuer=BeyonCRM`;
  return { secret, qr: await QRCode.toDataURL(uri, { margin: 1, width: 200 }) };
}

export async function confirmMfa(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const fresh = read().users.find((u) => u.id === user.id)!;
  if (!fresh.mfaSecret || !verifyTotp(fresh.mfaSecret, String(fd.get("code") || ""))) return { error: "That code didn't match. Try the newest code." };
  const r = newRecoveryCodes(user.id);
  await mutate((db) => {
    const u = db.users.find((x) => x.id === user.id)!;
    u.mfaEnabled = true;
    u.recoveryCodes = r.hashes;
  });
  await audit(null, user.email, "mfa.enabled");
  revalidatePath("/app/settings", "layout");
  return { ok: "Two-factor is on.", codes: r.codes };
}

/** Replaces the recovery codes (the old ones stop working). Needs a current code from the app. */
export async function renewRecoveryCodes(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  if (!user.mfaEnabled || !user.mfaSecret || !verifyTotp(user.mfaSecret, String(fd.get("code") || ""))) return { error: "Enter a current code from your authenticator app." };
  const r = newRecoveryCodes(user.id);
  await mutate((db) => { const u = db.users.find((x) => x.id === user.id); if (u) u.recoveryCodes = r.hashes; });
  await audit(null, user.email, "mfa.recovery_codes_renewed");
  return { ok: "New recovery codes made. The old ones no longer work.", codes: r.codes };
}

export async function disableMfa(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  if (!user.mfaSecret || !verifyTotp(user.mfaSecret, String(fd.get("code") || ""))) return { error: "Enter a current code to turn two-factor off." };
  const enforced = read().crms.filter((c) => c.ownerId === user.id && c.security.requireMfa);
  if (enforced.length) return { error: `${enforced[0].name} requires two-factor. Turn that off first.` };
  await mutate((db) => {
    const u = db.users.find((x) => x.id === user.id)!;
    u.mfaEnabled = false;
    u.mfaSecret = undefined;
    delete u.recoveryCodes;
  });
  await audit(null, user.email, "mfa.disabled");
  revalidatePath("/app/settings", "layout");
  return { ok: "Two-factor is off." };
}
