import { NextResponse } from "next/server";
import { adminAudit, currentAdmin } from "@/lib/admin";
import { readBackup } from "@/lib/backups";

/** Downloads one backup, to keep a copy away from the server. Admin console session only. */
export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  const { name } = await params;
  const text = readBackup(name);
  if (!text) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await adminAudit(admin, "backup.downloaded", name);
  return new NextResponse(text, { headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" } });
}
