import { AuthForm } from "@/components/auth-form";
import { CrmMark, logoUrl } from "@/components/crm-mark";
import { login } from "@/app/(auth)/actions";
import { crmPageCss, crmTheme } from "@/lib/brand-color";
import "@/components/admin-font";
import { resolveCrm } from "@/lib/runtime";

export default async function RuntimeLogin({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ next?: string; expired?: string }> }) {
  const { slug } = await params;
  const { next, expired } = await searchParams;
  const { crm, base } = await resolveCrm(slug);
  return (
    <div className="day crm grid place-items-center px-4 py-10" style={crmTheme(crm?.color ?? "#131d4f")}>
      <style>{crmPageCss(crm?.color ?? "#131d4f")}</style>
      <main id="main" className="w-full max-w-[460px] rounded-[30px] bg-white px-6 py-9 sm:p-11">
        <div className="flex items-center gap-3 mb-9">
          <CrmMark name={crm?.name ?? "BeyonCRM"} color={crm?.color ?? "#0b0d12"} src={crm ? logoUrl(crm, base) : undefined} className="size-12 rounded-[15px] text-[20px]" />
          <span className="font-semibold text-[19px] tracking-[-0.02em]">{crm?.name ?? "BeyonCRM"}</span>
        </div>
        <h1 className="text-[32px] leading-tight tracking-[-0.035em]">Sign in</h1>
        <p className="text-muted mt-1 mb-7">{expired ? "You were signed out after a period of inactivity." : "Use the email your team invited."}</p>
        <AuthForm action={login} next={next || base || "/"} submit="Sign in"
          fields={[
            { name: "email", label: "Email", type: "email", autoComplete: "email" },
            { name: "password", label: "Password", type: "password", autoComplete: "current-password" },
          ]}
          aside={<div className="text-right -mt-1"><a href="/forgot" className="text-[14px] text-[var(--crm-text)] hover:underline">Forgot password?</a></div>} />
        <p className="text-[14.5px] text-muted mt-6">No account yet? <a className="text-[var(--crm-text)] font-medium hover:underline" href={`/signup?next=${encodeURIComponent(base || "/")}`}>Create one</a> with your invited email.</p>
      </main>
    </div>
  );
}
