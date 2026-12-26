import { notFound } from "next/navigation";
import { findForm, formOpen } from "@/lib/forms";
import { tracksConsent } from "@/lib/crm";
import { PublicForm } from "@/components/public-form";
import { CrmMark, logoUrl } from "@/components/crm-mark";
import { showsBranding } from "@/components/runtime-shell";
import { crmPageCss, crmTheme } from "@/lib/brand-color";
import "@/components/admin-font";
import { submitForm } from "./actions";

export async function generateMetadata({ params }: { params: Promise<{ formId: string }> }) {
  const f = findForm((await params).formId);
  return { title: f ? `${f.form.title} · ${f.crm.name}` : "Form", robots: { index: false } };
}

/** A CRM's public web form. ?embed=1 drops the page chrome for use inside an iframe. */
export default async function FormPage({ params, searchParams }: { params: Promise<{ formId: string }>; searchParams: Promise<{ embed?: string }> }) {
  const { formId } = await params;
  const embed = (await searchParams).embed === "1";
  const found = findForm(formId);
  if (!found) notFound();
  const { crm, form, mod, fields } = found;
  const open = formOpen(crm, form);
  const body = (
    <>
      {!embed && (
        <div className="flex items-center gap-2.5 mb-6">
          <CrmMark name={crm.name} color={crm.color} src={logoUrl(crm)} className="size-11 rounded-[14px] text-[18px]" />
          <span className="font-semibold">{crm.name}</span>
        </div>
      )}
      <h1 className="text-[28px] leading-tight tracking-[-0.035em]">{form.title}</h1>
      {form.intro && <p className="text-[15.5px] leading-relaxed text-muted mt-2 whitespace-pre-line">{form.intro}</p>}
      <div className="mt-6">
        {open ? (
          <PublicForm action={submitForm.bind(null, form.id)} submitLabel={form.submitLabel} color={crm.color}
            fields={fields.map((f) => ({ key: f.key, label: f.label, type: f.type, required: f.required, options: f.options }))}
            consent={tracksConsent(crm, mod) ? `I agree that ${crm.name} may contact me about my enquiry.` : undefined} />
        ) : <p className="text-[15px] text-muted">This form isn&rsquo;t accepting entries right now.</p>}
      </div>
      {showsBranding(crm) && <p className="mt-8 text-center text-[13.5px] text-muted">Powered by BeyonCRM</p>}
    </>
  );
  if (embed) return <div className="day crm !bg-white p-5" style={crmTheme(crm.color)}>{body}</div>;
  return (
    <main id="main" className="day crm grid place-items-start sm:place-items-center px-4 py-10" style={crmTheme(crm.color)}>
      <style>{crmPageCss(crm.color)}</style>
      <div className="w-full max-w-[560px] mx-auto rounded-[30px] bg-white p-6 sm:p-10">{body}</div>
    </main>
  );
}
