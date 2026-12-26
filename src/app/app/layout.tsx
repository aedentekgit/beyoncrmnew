import { requireUser } from "@/lib/auth";
import { crmHref, crmsFor } from "@/lib/crm";
import { AppShell } from "@/components/app-shell";
import { crmStatus } from "@/components/crm-card";
import { EmailBanner } from "@/components/email-banner";
import { SuperAdminBar } from "@/components/super-admin-bar";
import { isDev, mailEnabled } from "@/lib/mail";
import { logout } from "../(auth)/actions";
import "@/components/admin-font";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/app");
  const crms = crmsFor(user).map((c) => ({ id: c.id, name: c.name, color: c.color, state: crmStatus(c).label, href: crmHref(c, user) }));
  return (
    <AppShell user={{ name: user.name, email: user.email }} crms={crms} logout={logout}>
      {user.superAdmin && <SuperAdminBar />}
      {user.emailVerified === false && <EmailBanner email={user.email} canSend={mailEnabled() || isDev()} />}
      {children}
    </AppShell>
  );
}
