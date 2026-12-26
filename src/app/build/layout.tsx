import { requireUser } from "@/lib/auth";
import { SuperAdminBar } from "@/components/super-admin-bar";

export const metadata = { title: "AI builder" };

/** The full-screen CRM builder: its own menu, chat and preview, without the dashboard sidebar. */
export default async function BuildLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/build");
  return <div className="dash">{children}{user.superAdmin && <SuperAdminBar floating />}</div>;
}
