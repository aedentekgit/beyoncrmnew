import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/admin";
import { read } from "@/lib/db";
import { UserDetail } from "@/components/admin-user-detail";

export const metadata = { title: "User" };

export default async function UserPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ problem?: string }> }) {
  const { id } = await params;
  await requireAdmin(`/admin/users/${id}`);
  const { problem } = await searchParams;
  const user = read().users.find((x) => x.id === id);
  if (!user) notFound();
  return (
    <>
      <Link href="/admin/users" className="inline-flex items-center gap-2 mb-4 text-[14.5px] font-medium text-home-link hover:underline"><ArrowLeft className="size-4" /> All users</Link>
      <div className="rounded-[28px] bg-white sm:p-2"><UserDetail user={user} page problem={problem} /></div>
    </>
  );
}
