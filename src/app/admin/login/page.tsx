import { notFound, redirect } from "next/navigation";
import { Activity, CreditCard, Users } from "lucide-react";
import { adminConfigured, adminTwoFactor, currentAdmin } from "@/lib/admin";
import { Logo } from "@/components/ui";
import { AdminLoginForm } from "@/components/admin-login-form";
import "@/components/admin-font";
import { adminLogin } from "./actions";

export const metadata = { title: { absolute: "Admin sign-in · BeyonCRM" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const POINTS = [
  { icon: Users, text: "Open and manage any customer's CRM" },
  { icon: CreditCard, text: "Set plans and connect payments, email and AI" },
  { icon: Activity, text: "See everything that happened, and undo it with backups" },
];

/** The owner's own sign-in. No sign-up link and no customer accounts: the login is set in .env.local. */
export default async function AdminLogin({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (!adminConfigured()) notFound();
  const { next } = await searchParams;
  if (await currentAdmin()) redirect(next?.startsWith("/admin") ? next : "/admin");
  const twoFactor = adminTwoFactor();
  return (
    <div className="adm antialiased min-h-screen">
      <main id="main" className="min-h-screen grid place-items-center px-4 py-8">
        <div className="w-full max-w-[1000px] grid grid-cols-[minmax(0,1fr)] lg:grid-cols-2 rounded-[32px] bg-white p-3">
          {/* What this console is. Hidden on small screens so the form comes first. */}
          <section className="hidden lg:flex flex-col home-blue home-grid rounded-[24px] text-white p-9">
            <Logo dark className="!text-[22px]" />
            <h2 className="mt-auto text-[44px] leading-[1.05] font-medium tracking-[-0.045em]">Every customer, every CRM, one place.</h2>
            <ul className="mt-8 space-y-4">
              {POINTS.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-start gap-3 text-[15px] text-[#e4eaff]"><Icon className="size-5 shrink-0 mt-px text-white" /> {text}</li>
              ))}
            </ul>
          </section>

          <section className="p-6 sm:p-10 lg:py-14">
            <Logo className="lg:hidden !text-[21px] mb-8" />
            <h1 className="text-[32px] leading-tight font-medium tracking-[-0.035em]">Admin sign-in</h1>
            <p className="mt-1.5 mb-8 text-[15px] text-[#55608a]">For the owner of this platform.</p>

            <AdminLoginForm action={adminLogin} next={next} twoFactor={twoFactor} />

            {!twoFactor && (
              <p className="mt-6 rounded-[18px] bg-[#fff0d6] px-4 py-3 text-[14px] leading-relaxed text-[#6b4200]">
                Two-factor is off. To turn it on, run <code className="font-mono text-[13px] whitespace-nowrap">npm run admin:setup</code> on the server.
              </p>
            )}
            <details className="fold mt-5 text-[14px] text-[#55608a]">
              <summary className="cursor-pointer w-fit hover:text-[#10193f]">Forgot the email or password?</summary>
              <p className="mt-2 leading-relaxed">The password is stored scrambled, so nobody can look it up. Run <code className="font-mono text-[13px] whitespace-nowrap">npm run admin:setup</code> on the server to set a new one, then restart the app.</p>
            </details>
            <p className="mt-6 text-[13.5px] text-[#55608a]">Five wrong tries lock sign-in for 15 minutes.</p>
          </section>
        </div>
      </main>
    </div>
  );
}
