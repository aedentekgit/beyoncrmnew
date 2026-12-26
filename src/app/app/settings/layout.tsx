import { redirect } from "next/navigation";
import { superAdminEmail } from "@/lib/admin-token";
import { SettingsSections, SettingsTabs, SettingsTitle } from "@/components/settings-tabs";

export const metadata = { title: { template: "%s · Settings · BeyonCRM", default: "Settings" } };

/** The super admin has no customer account to change: their settings are in the console. */
export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  if (await superAdminEmail()) redirect("/admin/system");
  return (
    <div className="page-w pt-5 pb-16 max-md:pt-3 max-md:pb-8">
      <SettingsTitle />
      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[280px_minmax(0,1fr)] gap-4 items-start">
        <div className="min-w-0 lg:sticky lg:top-[76px] max-md:hidden"><SettingsTabs /></div>
        <div className="min-w-0"><div className="space-y-4">{children}</div><SettingsSections /></div>
      </div>
    </div>
  );
}
