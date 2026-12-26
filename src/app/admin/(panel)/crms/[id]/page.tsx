import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/admin";
import { read } from "@/lib/db";
import { CrmDetail } from "@/components/admin-crm-detail";

export const metadata = { title: "CRM" };

export default async function CRMPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ problem?: string }> }) {
  const { id } = await params;
  await requireAdmin(`/admin/crms/${id}`);
  const { problem } = await searchParams;
  const crm = read().crms.find((x) => x.id === id);
  if (!crm) notFound();
  return (
    <>
      <Link href="/admin/crms" className="inline-flex items-center gap-2 mb-4 text-[14.5px] font-medium text-home-link hover:underline"><ArrowLeft className="size-4" /> All CRMs</Link>
      <div className="rounded-[28px] bg-white sm:p-2"><CrmDetail crm={crm} page problem={problem} /></div>
    </>
  );
}
