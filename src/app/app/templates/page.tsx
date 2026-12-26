import { TEMPLATES } from "@/lib/templates";
import { PageHeader } from "@/components/ui";
import { TemplateGallery } from "@/components/template-gallery";

export const metadata = { title: "Templates" };

export default function Templates() {
  return (
    <div className="page-w pt-5 pb-16">
      <PageHeader title="Templates" description="Ready-made CRMs with modules, fields and pipelines for your trade. Change anything after you pick one. They all fit the Free plan." />
      <TemplateGallery templates={TEMPLATES.map((t) => ({ id: t.id, name: t.name, color: t.color, icon: t.icon, audience: t.audience, category: t.category, schema: t.build() }))} />
    </div>
  );
}
