"use server";
import { revalidatePath } from "next/cache";
import { deleteAppsOf, TotalumError, totalumPing } from "@/lib/totalum";
import Anthropic from "@anthropic-ai/sdk";
import { DEFAULT_GEMINI_MODEL, geminiError } from "@/lib/ai";
import { redirect } from "next/navigation";
import { adminAudit, requireAdminAction } from "@/lib/admin";
import { startSuperAdmin } from "@/lib/admin-token";
import { audit } from "@/lib/audit";
import { issueToken } from "@/lib/auth";
import { backupNow, restoreBackup } from "@/lib/backups";
import { endSubscription } from "@/lib/billing";
import { hashPassword, randomToken } from "@/lib/crypto";
import { device } from "@/lib/device";
import { config, saveSetting, SETTINGS, settingDef, type SettingGroup, type SettingKey } from "@/lib/config";
import { id, mutate, now, read } from "@/lib/db";
import { appUrl, sendMail } from "@/lib/mail";
import { changeUserEmail, hasSubscription } from "@/lib/saas-core";
import { dropCrm, removeCrmFiles } from "@/lib/purge";
import { paddle, type PaddleError } from "@/lib/paddle";
import { plan, PLANS_KEY, planSettings } from "@/lib/plans";
import { cleanPlanSettings, DEFAULT_SETTINGS, PLAN_IDS, PLAN_NAMES, planSettingsProblem, type PlanSettings } from "@/lib/plans-core";
import type { PlanId, User } from "@/lib/types";

export type AdminState = { error?: string; ok?: string; link?: string } | undefined;

const refresh = () => revalidatePath("/admin", "layout");

// ---- Plans -------------------------------------------------------------------------------

type PlansResult = { error: string; field?: string } | { ok: string; settings: PlanSettings };

/** Prices and limits, for every CRM on each plan. Checked again here: the browser's check is only for speed. */
export async function savePlans(input: PlanSettings): Promise<PlansResult> {
  const admin = await requireAdminAction();
  const next = cleanPlanSettings(input);
  const problem = planSettingsProblem(next);
  if (problem) return problem;
  const before = planSettings();
  const changes = PLAN_IDS.flatMap((id) => (Object.keys(next.plans[id]) as (keyof PlanSettings["plans"]["free"])[])
    .filter((k) => next.plans[id][k] !== before.plans[id][k]).map((k) => `${PLAN_NAMES[id]} ${k}: ${before.plans[id][k]} to ${next.plans[id][k]}`));
  if (next.freeCrms !== before.freeCrms) changes.push(`Free CRMs per account: ${before.freeCrms} to ${next.freeCrms}`);
  if (!changes.length) return { ok: "No change.", settings: before };
  await mutate((db) => {
    db.settings ??= {};
    // Nothing is kept when it equals the standard plans, so later improvements to those still arrive.
    if (JSON.stringify(next) === JSON.stringify(cleanPlanSettings(DEFAULT_SETTINGS))) delete db.settings[PLANS_KEY];
    else db.settings[PLANS_KEY] = JSON.stringify(next);
  });
  await adminAudit(admin, "plans.changed", changes.length === 1 ? changes[0] : `${changes.length} changes`, { changes });
  revalidatePath("/", "layout");
  return { ok: "Saved. The new prices and limits are in use now.", settings: next };
}

export async function resetPlans(): Promise<PlansResult> {
  return savePlans(DEFAULT_SETTINGS);
}

// ---- Integrations ------------------------------------------------------------------------

/**
 * Saves one integration's fields. A secret left blank keeps its saved value (the browser never
 * receives it, so it can't send it back). Values set in the environment can't be changed here.
 */
export async function saveIntegration(group: SettingGroup, _: AdminState, fd: FormData): Promise<AdminState> {
  const admin = await requireAdminAction();
  const changed: string[] = [];
  for (const def of SETTINGS.filter((s) => s.group === group)) {
    if (process.env[def.key]) continue;
    const raw = fd.get(def.key);
    if (typeof raw !== "string") continue;
    const value = raw.trim();
    if (def.secret && !value) continue;
    if (value.length > 500) return { error: `${def.label} is too long.` };
    if (/\s/.test(value) && def.key !== "MAIL_FROM") return { error: `${def.label} can't contain spaces.` };
    if (!def.secret && value === (read().settings?.[def.key] ?? "")) continue;
    await saveSetting(def.key, value || null);
    changed.push(def.key);
  }
  if (changed.length) await adminAudit(admin, "integration.updated", group, { keys: changed });
  refresh();
  return { ok: changed.length ? "Saved. It's used right away, no restart needed." : "Nothing changed." };
}

export async function removeSetting(key: SettingKey): Promise<void> {
  const admin = await requireAdminAction();
  if (!settingDef(key) || process.env[key]) return;
  await saveSetting(key, null);
  await adminAudit(admin, "integration.removed", key);
  refresh();
}

/** Calls each provider with the saved key, read-only, to check it works. Nothing is charged or sent. */
export async function testIntegration(group: SettingGroup): Promise<{ ok: boolean; message: string }> {
  const admin = await requireAdminAction();
  const result = await runTest(group);
  await adminAudit(admin, "integration.tested", group, { ok: result.ok });
  return result;
}

async function runTest(group: SettingGroup): Promise<{ ok: boolean; message: string }> {
  try {
    if (group === "gemini") {
      const key = config("GEMINI_API_KEY");
      if (!key) return { ok: false, message: "Add an API key first." };
      const model = (config("GEMINI_MODEL") || DEFAULT_GEMINI_MODEL).replace(/^models\//, "");
      const base = "https://generativelanguage.googleapis.com/v1beta";
      const headers = { "x-goog-api-key": key, "Content-Type": "application/json" };
      // 1. Listing models is free and proves the key.
      const list = await fetch(`${base}/models?pageSize=200`, { headers, cache: "no-store", signal: AbortSignal.timeout(15_000) });
      const lj = (await list.json().catch(() => ({}))) as { models?: { name: string }[]; error?: { message?: string; status?: string; details?: { reason?: string }[] } };
      if (!list.ok) return { ok: false, message: geminiError(list.status, lj.error) };
      const names = (lj.models ?? []).map((m) => m.name.replace(/^models\//, ""));
      if (names.length && !names.includes(model)) {
        const flash = names.filter((n) => /flash/.test(n) && !/(tts|image|audio|live|embedding)/.test(n)).slice(0, 4).join(", ");
        return { ok: false, message: `The key works, but the model ${model} isn't available to it.${flash ? ` Try one of: ${flash}.` : ""}` };
      }
      // 2. A tiny request, to catch quota or billing problems before a customer does.
      const gen = await fetch(`${base}/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST", headers, cache: "no-store", signal: AbortSignal.timeout(30_000),
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Reply with OK." }] }], generationConfig: { maxOutputTokens: 16 } }),
      });
      if (!gen.ok) {
        const gj = (await gen.json().catch(() => ({}))) as { error?: { message?: string; status?: string; details?: { reason?: string }[] } };
        return { ok: false, message: geminiError(gen.status, gj.error) };
      }
      return { ok: true, message: `Connected. The builder now designs CRMs with ${model}.` };
    }
    if (group === "anthropic") {
      const key = config("ANTHROPIC_API_KEY");
      if (!key) return { ok: false, message: "Add an API key first." };
      const client = new Anthropic({ apiKey: key, maxRetries: 0, timeout: 15_000 });
      const page = await client.models.list({ limit: 20 });
      const model = config("BEYONCRM_AI_MODEL") || "claude-opus-5-5";
      // Listing models works even with no credit, so also send a one-token request (a tiny fraction of a cent).
      try {
        await client.messages.create({ model, max_tokens: 1, messages: [{ role: "user", content: "hi" }] });
      } catch (e) {
        if (e instanceof Anthropic.APIError && /credit balance/i.test(e.message)) return { ok: false, message: "The key works, but the Anthropic account has no credit. Add funds in the Anthropic Console (Billing), then test again." };
        if (e instanceof Anthropic.NotFoundError) return { ok: false, message: `The key works, but the model ${model} isn't available to it. Check the Model setting.` };
        throw e;
      }
      const ids = page.data.map((m) => m.id);
      return { ok: true, message: ids.includes(model) || ids.length === 20 ? `Connected. The key works; CRMs will be designed with ${model}.` : `Connected, but ${model} isn't in this key's model list. Check the Model setting.` };
    }
    if (group === "resend") {
      const key = config("RESEND_API_KEY");
      if (!key) return { ok: false, message: "Add an API key first." };
      const res = await fetch("https://api.resend.com/domains", { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15_000) });
      if (res.ok) {
        const body = (await res.json()) as { data?: { name: string; status: string }[] };
        const verified = (body.data ?? []).filter((d) => d.status === "verified").map((d) => d.name);
        return verified.length
          ? { ok: true, message: `Connected. Verified sending domain${verified.length > 1 ? "s" : ""}: ${verified.join(", ")}.` }
          : { ok: false, message: "The key works, but no sending domain is verified in Resend yet, so emails would be rejected." };
      }
      // A "sending access" key can send but isn't allowed to list domains.
      if (res.status === 401 && /restricted/i.test(await res.text())) return { ok: true, message: "Connected with a send-only key. Use “Send test email” to confirm delivery." };
      return { ok: false, message: res.status === 401 || res.status === 403 ? "Resend rejected this key." : `Resend answered ${res.status}.` };
    }
    if (group === "paddle") {
      const key = config("PADDLE_API_KEY");
      if (!key) return { ok: false, message: "Add the API key first." };
      if (!/^pdl_(live|sdbx)_apikey_/.test(key)) return { ok: false, message: "That doesn't look like a Paddle Billing API key (they start pdl_live_apikey_ or pdl_sdbx_apikey_)." };
      const sandbox = key.startsWith("pdl_sdbx_");
      const mode = sandbox ? "sandbox" : "live";
      const token = config("PADDLE_CLIENT_TOKEN") ?? "";
      if (!token) return { ok: false, message: "Add the client-side token (Paddle › Developer tools › Authentication). The checkout can't open without it." };
      if (sandbox ? !token.startsWith("test_") : !token.startsWith("live_")) return { ok: false, message: `The client-side token is for the other environment. Your API key is ${mode}, so the token should start with ${sandbox ? "test_" : "live_"}.` };
      // Each plan's price must exist in this Paddle account (and the key must be allowed to read prices).
      const plans = [["Starter", "PADDLE_PRICE_STARTER", "starter"], ["Pro", "PADDLE_PRICE_PRO", "pro"], ["Business", "PADDLE_PRICE_BUSINESS", "business"]] as const;
      const different: string[] = [];
      const missing = plans.filter(([, k]) => !config(k)).map(([n]) => n);
      if (missing.length) return { ok: false, message: `Connected (${mode}), but these price IDs are missing: ${missing.join(", ")}.` };
      for (const [name, k, planId] of plans) {
        try {
          const p = await paddle<{ status?: string; billing_cycle?: { interval?: string } | null; unit_price?: { amount: string; currency_code: string } }>("GET", `/prices/${encodeURIComponent(config(k)!)}`);
          if (p.status && p.status !== "active") return { ok: false, message: `The ${name} price is ${p.status} in Paddle. Make it active.` };
          if (!p.billing_cycle) return { ok: false, message: `The ${name} price is a one-time price. Plans need a recurring (monthly) price.` };
          // Paddle's price is what's charged, so it should be the one customers were shown.
          const cur = p.unit_price?.currency_code, paid = Number(p.unit_price?.amount) / 100;
          const shown = cur === "USD" ? plan(planId).priceUsd : cur === "INR" ? plan(planId).priceInr : null;
          if (shown !== null && paid !== shown) different.push(`${name} is ${paid} ${cur} in Paddle but ${shown} ${cur} on your Plans page`);
        } catch (e) {
          const err = e as PaddleError;
          if (err.status === 401 || err.status === 403) return { ok: false, message: `Paddle rejected the API key${err.status === 403 ? " (it needs permission to read prices and write transactions)" : ""}.` };
          if (err.status === 404) return { ok: false, message: `The ${name} price ID wasn't found in this ${mode} Paddle account.` };
          return { ok: false, message: `Paddle: ${err.message}` };
        }
      }
      if (!config("PADDLE_WEBHOOK_SECRET")) return { ok: false, message: `Connected (${mode}) and all 3 prices found, but the webhook secret key is missing, so paid plans won't switch on.` };
      if (different.length) return { ok: false, message: `Connected (${mode}), but the prices don't match: ${different.join("; ")}. Customers pay the Paddle price.` };
      return { ok: true, message: `Connected (${mode}). All 3 prices are active and recurring, and the webhook secret is set.` };
    }
    if (group === "stripe") {
      const key = config("STRIPE_SECRET_KEY");
      if (!key) return { ok: false, message: "Add the secret key first." };
      const res = await fetch("https://api.stripe.com/v1/balance", { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15_000) });
      if (!res.ok) return { ok: false, message: res.status === 401 ? "Stripe rejected this key." : `Stripe answered ${res.status}.` };
      const missing = (["STRIPE_PRICE_STARTER", "STRIPE_PRICE_PRO", "STRIPE_PRICE_BUSINESS"] as const).filter((k) => !config(k));
      const mode = key.startsWith("sk_test_") || key.startsWith("rk_test_") ? "test mode" : "live mode";
      if (missing.length) return { ok: false, message: `Connected in ${mode}, but these price IDs are missing: ${missing.join(", ")}. Upgrades will fail until they're set.` };
      if (!config("STRIPE_WEBHOOK_SECRET")) return { ok: false, message: `Connected in ${mode}, but the webhook signing secret is missing, so paid plans won't activate.` };
      return { ok: true, message: `Connected in ${mode}. Prices and webhook secret are set.` };
    }
    if (group === "totalum") {
      if (!config("TOTALUM_VCAAS_API_KEY")) return { ok: false, message: "Add an API key first." };
      try {
        const { apps } = await totalumPing();
        return { ok: true, message: apps === null ? "Connected. Totalum accepted the key." : `Connected. ${apps} app${apps === 1 ? "" : "s"} in this Totalum account.` };
      } catch (e) {
        if (e instanceof TotalumError) {
          if (e.status === 401 || e.status === 403) return { ok: false, message: "Totalum rejected this key. Check it in your Totalum account (API keys start with tlm_sk_)." };
          if (e.code === "NETWORK") return { ok: false, message: "Couldn't reach Totalum. Check the API URL and this server's internet access." };
          return { ok: false, message: `Totalum answered ${e.status || "with an error"}${e.code ? ` (${e.code})` : ""}.` };
        }
        throw e;
      }
    }
    return { ok: false, message: "Unknown integration." };
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return { ok: false, message: "Anthropic rejected this key." };
    if (e instanceof Anthropic.APIError) return { ok: false, message: `Anthropic answered ${e.status ?? "with a network error"}.` };
    return { ok: false, message: `Couldn't reach the service: ${(e as Error).message}` };
  }
}

export async function sendTestEmail(_: AdminState, fd: FormData): Promise<AdminState> {
  const admin = await requireAdminAction();
  const to = String(fd.get("to") || admin.email).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return { error: "Enter a valid email." };
  const r = await sendMail({ to, subject: "BeyonCRM test email", text: `This is a test from the BeyonCRM admin dashboard, sent by ${admin.email}. If you can read it, email delivery works.` });
  await adminAudit(admin, "email.tested", to.replace(/(.).+@/, "$1•••@"), { sent: r.sent });
  return r.sent ? { ok: `Sent to ${to}. Check the inbox (and spam folder).` } : { error: r.error ? `Not sent: ${r.error}` : "Not sent: email isn't configured. Add a Resend API key above." };
}

// ---- Search ------------------------------------------------------------------------------

export interface AdminHit { kind: "CRM" | "User" | "Page" | "Setting"; title: string; sub: string; href: string; color?: string }

/** Ctrl K: CRMs and accounts whose name, link, domain or email holds every word. */
export async function adminSearch(query: string): Promise<AdminHit[]> {
  await requireAdminAction();
  const words = query.trim().toLowerCase().slice(0, 100).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const db = read();
  const email = new Map(db.users.map((u) => [u.id, u.email]));
  const has = (text: string) => { const t = text.toLowerCase(); return words.every((w) => t.includes(w)); };
  const crms = db.crms.filter((c) => has(`${c.name} ${c.slug} ${c.domains.map((d) => d.host).join(" ")} ${email.get(c.ownerId) ?? ""}`)).slice(0, 6)
    .map((c): AdminHit => ({ kind: "CRM", title: c.name, sub: email.get(c.ownerId) ?? "Deleted account", href: `/admin/crms?view=${c.id}`, color: c.color }));
  const users = db.users.filter((u) => has(`${u.name} ${u.email}`)).slice(0, 6)
    .map((u): AdminHit => ({ kind: "User", title: u.name, sub: u.email, href: `/admin/users?view=${u.id}` }));
  // What the person typed appears in the title: those first.
  return [...crms, ...users].sort((a, b) => Number(b.title.toLowerCase().includes(words[0])) - Number(a.title.toLowerCase().includes(words[0])));
}

// ---- Users ---------------------------------------------------------------------------------

async function targetUser(userId: string) {
  const admin = await requireAdminAction();
  const user = read().users.find((u) => u.id === userId);
  if (!user) throw new Error("That account no longer exists.");
  return { admin, user };
}

export async function suspendUser(userId: string, _: AdminState, fd: FormData): Promise<AdminState> {
  const { admin, user } = await targetUser(userId);
  const reason = String(fd.get("reason") || "").trim().slice(0, 200) || undefined;
  await mutate((db) => {
    const u = db.users.find((x) => x.id === userId);
    if (u) u.suspended = { at: now(), by: admin.email, reason };
    db.sessions = db.sessions.filter((s) => s.userId !== userId);
  });
  await adminAudit(admin, "user.suspended", user.email, { reason });
  refresh();
  return { ok: `${user.email} is suspended and was signed out everywhere.` };
}

export async function unsuspendUser(userId: string): Promise<void> {
  const { admin, user } = await targetUser(userId);
  await mutate((db) => { const u = db.users.find((x) => x.id === userId); if (u) delete u.suspended; });
  await adminAudit(admin, "user.unsuspended", user.email);
  refresh();
}

/** For someone who lost their phone: turns two-factor off so they can sign in with their password and set it up again. */
export async function resetUserMfa(userId: string): Promise<void> {
  const { admin, user } = await targetUser(userId);
  await mutate((db) => {
    const u = db.users.find((x) => x.id === userId);
    if (u) { u.mfaEnabled = false; delete u.mfaSecret; delete u.recoveryCodes; }
    db.sessions = db.sessions.filter((s) => s.userId !== userId);
  });
  await adminAudit(admin, "user.mfa_reset", user.email);
  await sendMail({ to: user.email, subject: "Two-factor was turned off on your BeyonCRM account", text: "A BeyonCRM administrator turned off two-factor authentication on your account, as you requested. Sign in with your password and set it up again in Settings › Password & security. If you didn't ask for this, reset your password now." });
  refresh();
}

export async function signOutUser(userId: string): Promise<void> {
  const { admin, user } = await targetUser(userId);
  let n = 0;
  await mutate((db) => { const before = db.sessions.length; db.sessions = db.sessions.filter((s) => s.userId !== userId); n = before - db.sessions.length; });
  await adminAudit(admin, "user.signed_out", user.email, { sessions: n });
  refresh();
}

/** Ends one sign-in, e.g. on a lost phone. The account's other devices stay signed in. */
export async function signOutDevice(userId: string, sessionId: string): Promise<void> {
  const { admin, user } = await targetUser(userId);
  const s = read().sessions.find((x) => x.id === sessionId && x.userId === userId);
  if (s) {
    await mutate((db) => void (db.sessions = db.sessions.filter((x) => x.id !== sessionId)));
    await adminAudit(admin, "user.signed_out", user.email, { sessions: 1, device: device(s.userAgent) });
  }
  refresh();
}

// ---- CRMs ----------------------------------------------------------------------------------

export async function setCrmPlan(crmId: string, _: AdminState, fd: FormData): Promise<AdminState> {
  const admin = await requireAdminAction();
  const target = String(fd.get("plan")) as PlanId;
  if (!["free", "starter", "pro", "business"].includes(target)) return { error: "Pick a plan." };
  const before = read().crms.find((c) => c.id === crmId);
  if (!before) return { error: "That CRM no longer exists." };
  if (before.plan === target) return { ok: "No change." };
  await mutate((db) => { const c = db.crms.find((x) => x.id === crmId); if (c) { c.plan = target; c.updatedAt = now(); } });
  await adminAudit(admin, "crm.plan_set", before.name, { crmId, from: before.plan, to: target });
  await audit(crmId, `${admin.email} (super admin)`, "plan.changed", target, { from: before.plan });
  refresh();
  revalidatePath("/app", "layout");
  return {
    ok: hasSubscription(before)
      ? `Plan set to ${target}. Their subscription still charges for the old plan, and its next payment event can switch the plan back.`
      : `Plan set to ${target}. Nobody is charged for it.`,
  };
}

export async function suspendCrm(crmId: string, _: AdminState, fd: FormData): Promise<AdminState> {
  const admin = await requireAdminAction();
  const crm = read().crms.find((c) => c.id === crmId);
  if (!crm) return { error: "That CRM no longer exists." };
  const reason = String(fd.get("reason") || "").trim().slice(0, 200) || undefined;
  await mutate((db) => { const c = db.crms.find((x) => x.id === crmId); if (c) c.suspended = { at: now(), by: admin.email, reason }; });
  await adminAudit(admin, "crm.suspended", crm.name, { crmId, reason });
  refresh();
  revalidatePath("/s/[slug]", "layout");
  return { ok: `${crm.name} is suspended. Its team sees “This CRM is unavailable”.` };
}

export async function unsuspendCrm(crmId: string): Promise<void> {
  const admin = await requireAdminAction();
  const crm = read().crms.find((c) => c.id === crmId);
  if (!crm) return;
  await mutate((db) => { const c = db.crms.find((x) => x.id === crmId); if (c) delete c.suspended; });
  await adminAudit(admin, "crm.unsuspended", crm.name, { crmId });
  refresh();
  revalidatePath("/s/[slug]", "layout");
}

// ---- Quick actions from the tables -------------------------------------------------------------

/** Suspend from a table row (no reason). The account's page has the version with a reason. */
export async function suspendUserNow(userId: string): Promise<void> {
  const admin = await requireAdminAction();
  const user = read().users.find((u) => u.id === userId);
  if (!user || user.suspended) return;
  await mutate((db) => {
    const u = db.users.find((x) => x.id === userId);
    if (u) u.suspended = { at: now(), by: admin.email };
    db.sessions = db.sessions.filter((s) => s.userId !== userId);
  });
  await adminAudit(admin, "user.suspended", user.email);
  refresh();
}

export async function suspendCrmNow(crmId: string): Promise<void> {
  const admin = await requireAdminAction();
  const crm = read().crms.find((c) => c.id === crmId);
  if (!crm || crm.suspended) return;
  await mutate((db) => { const c = db.crms.find((x) => x.id === crmId); if (c) c.suspended = { at: now(), by: admin.email }; });
  await adminAudit(admin, "crm.suspended", crm.name, { crmId });
  refresh();
  revalidatePath("/s/[slug]", "layout");
}

// ---- Super admin mode ----------------------------------------------------------------------------

/**
 * Opens a customer's CRM with full access, as its owner would see it. It lasts 4 hours or until
 * "Exit". The visit is written to the CRM's own audit log too, where its owner can see it.
 */
export async function openCrmAsSuperAdmin(crmId: string, where: "crm" | "manage" | "builder"): Promise<void> {
  const admin = await requireAdminAction();
  const crm = read().crms.find((c) => c.id === crmId);
  if (!crm) redirect("/admin/crms");
  await startSuperAdmin(admin.email);
  await adminAudit(admin, "crm.opened", crm.name, { crmId });
  await audit(crmId, `${admin.email} (super admin)`, "support.opened");
  redirect(crm.kind === "custom" || where === "builder" ? `/build/${crmId}` : where === "manage" ? `/app/crm/${crmId}` : `/s/${crm.slug}`);
}

// ---- Accounts -----------------------------------------------------------------------------------

const RESET_DAYS = 3;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Emails a link to choose a password, or returns it for the admin to pass on when email isn't set up. */
async function passwordLink(user: Pick<User, "id" | "email" | "name">, isNew: boolean) {
  const link = `${await appUrl()}/reset?token=${await issueToken(user.id, "reset", RESET_DAYS * 24 * 60)}`;
  const r = await sendMail({
    to: user.email,
    subject: isNew ? "Your BeyonCRM account is ready" : "Choose a new BeyonCRM password",
    text: `Hi ${user.name.split(" ")[0]},\n\n${isNew ? "We made a BeyonCRM account for you. Choose a password to start:" : "Choose a new password for your BeyonCRM account here:"}\n\n${link}\n\nThe link works once and for ${RESET_DAYS} days.`,
  });
  return r.sent ? { ok: `A link to choose a password was emailed to ${user.email}.` } : { ok: `The email wasn't sent. Give this link to ${user.email} yourself. It works once, for ${RESET_DAYS} days, and lets whoever opens it into the account:`, link };
}

/** Makes an account for a customer. They choose their own password, so the admin never knows it. */
export async function createUserAccount(_: AdminState, fd: FormData): Promise<AdminState> {
  const admin = await requireAdminAction();
  const name = String(fd.get("name") || "").trim().replace(/\s+/g, " ").slice(0, 80);
  const email = String(fd.get("email") || "").trim().toLowerCase();
  if (name.length < 2) return { error: "Enter their name." };
  if (!EMAIL.test(email)) return { error: "Enter a valid email." };
  const user: User = { id: id("usr_"), email, name, passwordHash: hashPassword(randomToken(32)), mfaEnabled: false, emailVerified: false, createdAt: now() };
  const made = await mutate((db) => (db.users.some((u) => u.email === email) ? false : !!db.users.push(user)));
  if (!made) return { error: "An account with this email already exists." };
  await adminAudit(admin, "user.created", email);
  const r = await passwordLink(user, true);
  refresh();
  return { ...r, ok: `Account made for ${email}. ${r.ok}` };
}

export async function sendPasswordLink(userId: string, _: AdminState, _fd: FormData): Promise<AdminState> {
  const { admin, user } = await targetUser(userId);
  await adminAudit(admin, "user.password_link", user.email);
  return passwordLink(user, false);
}

/** Changes someone's name or email. A changed email moves their teams, tasks and records with it. */
export async function updateUserAccount(userId: string, _: AdminState, fd: FormData): Promise<AdminState> {
  const { admin, user } = await targetUser(userId);
  const name = String(fd.get("name") || "").trim().replace(/\s+/g, " ").slice(0, 80);
  const email = String(fd.get("email") || "").trim().toLowerCase();
  if (name.length < 2) return { error: "Enter their name." };
  if (!EMAIL.test(email)) return { error: "Enter a valid email." };
  if (name === user.name && email === user.email) return { ok: "Nothing changed." };
  const old = user.email;
  const r = await mutate((db) => {
    if (email !== old) {
      const c = changeUserEmail(db, userId, email);
      if ("error" in c) return c;
    }
    const u = db.users.find((x) => x.id === userId);
    if (u) u.name = name;
    return null;
  });
  if (r) return r;
  await adminAudit(admin, "user.updated", email, { ...(email !== old && { emailFrom: old }) });
  if (email !== old) await sendMail({ to: old, subject: "Your BeyonCRM email was changed", text: `A BeyonCRM administrator changed your account's email to ${email}. If you didn't ask for this, contact support now.` });
  refresh();
  revalidatePath("/app", "layout");
  return { ok: email !== old ? "Saved. They sign in with the new email from now on." : "Saved." };
}

/** For when the confirmation email can't reach them and the admin checked the address another way. */
export async function confirmUserEmail(userId: string): Promise<void> {
  const { admin, user } = await targetUser(userId);
  await mutate((db) => { const u = db.users.find((x) => x.id === userId); if (u) u.emailVerified = true; });
  await adminAudit(admin, "user.email_confirmed", user.email);
  refresh();
  revalidatePath("/s/[slug]", "layout");
}

// ---- Backups ----------------------------------------------------------------------------------------

export async function makeBackup(_: AdminState, _fd: FormData): Promise<AdminState> {
  const admin = await requireAdminAction();
  try {
    const name = backupNow();
    await adminAudit(admin, "backup.created", name);
    refresh();
    return { ok: "Backup made. Download it to keep a copy away from this server." };
  } catch (e) {
    console.error("[backup]", e);
    return { error: "The backup couldn't be made. Check the server's disk space." };
  }
}

export async function restoreFromBackup(name: string, _: AdminState, fd: FormData): Promise<AdminState> {
  const admin = await requireAdminAction();
  if (String(fd.get("confirm") || "").trim() !== "RESTORE") return { error: "Type RESTORE in capitals to confirm." };
  try {
    const r = await restoreBackup(name);
    await adminAudit(admin, "backup.restored", name, { safetyCopy: r.safetyCopy });
    revalidatePath("/", "layout");
    return { ok: `Restored. What was there before is saved as ${r.safetyCopy}. Everyone needs to sign in again.` };
  } catch (e) {
    console.error("[backup] restore", e);
    return { error: `Nothing was changed: ${(e as Error).message}` };
  }
}

/** Ends the subscriptions of CRMs that are about to be deleted. If one can't be ended, nothing is deleted. */
async function stopPaying(crms: Parameters<typeof endSubscription>[0][], back: string) {
  let failed = false;
  for (const c of crms) await endSubscription(c).catch(() => { failed = true; });
  if (failed) redirect(`${back}?problem=subscription`);
}

// ---- Delete -------------------------------------------------------------------------------------

/**
 * Deletes an account for good: its login, sessions and notifications, its place on other teams,
 * and every CRM it owns with all their data and files. The audit log keeps a record of it.
 */
export async function deleteUserAccount(userId: string): Promise<void> {
  const admin = await requireAdminAction();
  const user = read().users.find((u) => u.id === userId);
  if (!user) return;
  const email = user.email.toLowerCase();
  const ownedCrms = read().crms.filter((c) => c.ownerId === userId);
  const owned = ownedCrms.map((c) => ({ id: c.id, name: c.name }));
  // Every subscription has to end first, so nobody keeps paying for a deleted CRM.
  await stopPaying(ownedCrms, `/admin/users/${userId}`);
  for (const c of ownedCrms) await deleteAppsOf(c);
  await mutate((db) => {
    for (const c of owned) dropCrm(db, c.id);
    for (const c of db.crms) c.members = c.members.filter((m) => m.email.toLowerCase() !== email);
    db.users = db.users.filter((u) => u.id !== userId);
    db.sessions = db.sessions.filter((s) => s.userId !== userId);
    db.tokens = db.tokens.filter((t) => t.userId !== userId);
    db.notifications = db.notifications.filter((n) => n.email !== email);
    db.views = db.views.filter((v) => v.by !== user.email);
  });
  for (const c of owned) await removeCrmFiles(c.id);
  await adminAudit(admin, "user.deleted", user.email, { crmsDeleted: owned.map((c) => c.name) });
  refresh();
  revalidatePath("/s/[slug]", "layout");
  redirect("/admin/users");
}

/** Deletes a CRM for good with all its records, notes, files and audit log. */
export async function deleteCrmNow(crmId: string): Promise<void> {
  const admin = await requireAdminAction();
  const crm = read().crms.find((c) => c.id === crmId);
  if (!crm) return;
  const owner = read().users.find((u) => u.id === crm.ownerId)?.email;
  await stopPaying([crm], `/admin/crms/${crmId}`);
  await deleteAppsOf(crm);
  await mutate((db) => dropCrm(db, crmId));
  await removeCrmFiles(crmId);
  await adminAudit(admin, "crm.deleted", crm.name, { crmId, owner });
  refresh();
  revalidatePath("/s/[slug]", "layout");
  revalidatePath("/app", "layout");
  redirect("/admin/crms");
}
