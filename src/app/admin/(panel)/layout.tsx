import { adminTwoFactor, requireAdmin } from "@/lib/admin";
import { settingStatus } from "@/lib/config";
import { paymentProvider } from "@/lib/billing";
import { AdminHeader } from "@/components/admin-header";
import "@/components/admin-font";
import { adminLogout } from "../login/actions";

/** Decided when a page is opened, never at build time: built without the admin login set, every admin page would stay "not found". */
export const dynamic = "force-dynamic";

export const metadata = {
  title: { template: "%s · Admin · BeyonCRM", default: "Admin · BeyonCRM" },
  robots: { index: false, follow: false },
};

/**
 * The product owner's console: one bar on top, a bright workspace below, and details that open
 * beside a list. It isn't linked from the app and has its own sign-in (/admin/login).
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const missing = (settingStatus("RESEND_API_KEY").source ? 0 : 1) + (paymentProvider() ? 0 : 1)
    + (settingStatus("GEMINI_API_KEY").source || settingStatus("ANTHROPIC_API_KEY").source ? 0 : 1);
  return (
    <div className="adm min-h-screen antialiased">
      <AdminHeader email={admin.email} twoFactor={adminTwoFactor()} attention={missing ? { "/admin/integrations": missing } : {}} logout={adminLogout} />
      <main id="main" className="w-full max-w-[1640px] mx-auto px-4 sm:px-6 xl:px-8 pt-5 max-md:pt-2 pb-14 max-md:pb-[calc(112px+env(safe-area-inset-bottom))]">{children}</main>
    </div>
  );
}
