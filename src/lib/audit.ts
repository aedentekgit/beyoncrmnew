import "server-only";
import { id, mutate, now } from "./db";
import { superAdminEmail } from "./admin-token";
import { clientIp } from "./auth";
import { pushAudit } from "./saas-core";

export async function audit(
  crmId: string | null,
  actor: string,
  action: string,
  target?: string,
  meta?: Record<string, unknown>,
) {
  const ip = await clientIp().catch(() => undefined);
  // Work done in super admin mode is labelled, so a customer can tell it from their own team's.
  const who = (await superAdminEmail()) === actor && !action.startsWith("admin.") ? `${actor} (super admin)` : actor;
  await mutate((db) => {
    db.audit = pushAudit(db.audit, { id: id("evt_"), crmId, actor: who, action, target, ip, at: now(), meta });
  });
}
