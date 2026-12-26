/** Plain words for the codes in the audit log. The exact code stays available as a tooltip. */
const LABELS: Record<string, string> = {
  "admin.login": "Admin signed in", "admin.login_failed": "Admin sign-in failed", "admin.crm.opened": "Admin opened a CRM", "admin.crm.plan_set": "Admin set a plan", "admin.plans.changed": "Admin changed prices or limits",
  "login.success": "Signed in", "login.failed": "Sign-in failed", "login.suspended": "Sign-in blocked: suspended",
  "support.opened": "Opened by super admin", "schema.ai_edited": "AI changed the draft", "schema.saved": "Draft saved",
  "crm.published": "CRM published", "crm.created": "CRM created", "crm.deleted": "CRM deleted", "data.exported": "Data exported",
  "plan.changed": "Plan changed", "member.added": "Teammate added", "member.joined": "Teammate joined", "member.removed": "Teammate removed", "member.role_changed": "Role changed",
  "account.created": "Account created", "email.verified": "Email confirmed", "security.updated": "Security settings changed",
};

/** "record.stage_changed" → "Record: stage changed". */
export function actionLabel(a: string): string {
  if (LABELS[a]) return LABELS[a];
  const [head, ...rest] = a.replace(/_/g, " ").split(".");
  const h = head.charAt(0).toUpperCase() + head.slice(1);
  return rest.length ? `${h}: ${rest.join(" ")}` : h;
}
