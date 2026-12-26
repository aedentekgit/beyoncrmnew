import fs from "node:fs";
import path from "node:path";
import { CheckCircle2, CircleAlert, Download } from "lucide-react";
import { adminLocale, adminTwoFactor, requireAdmin } from "@/lib/admin";
import { listBackups } from "@/lib/backups";
import { formatDateTime } from "@/lib/format";
import { paymentProvider } from "@/lib/billing";
import { mailEnabled } from "@/lib/mail";
import { ActionForm } from "@/components/form";
import { makeBackup, restoreFromBackup } from "@/app/admin/actions";
import { CNAME_TARGET, PLATFORM_DOMAIN } from "@/lib/crm";
import { FILES_DIR } from "@/lib/db";
import { AdminHeader, Stat } from "@/components/admin-ui";

export const metadata = { title: "System" };

function dirSize(dir: string): { bytes: number; files: number } {
  let bytes = 0, files = 0;
  try {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { const s = dirSize(p); bytes += s.bytes; files += s.files; }
      else { bytes += fs.statSync(p).size; files++; }
    }
  } catch {}
  return { bytes, files };
}

const size = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : n < 1073741824 ? `${(n / 1048576).toFixed(1)} MB` : `${(n / 1073741824).toFixed(2)} GB`);

export default async function System() {
  const admin = await requireAdmin("/admin/system");
  const dataFile = path.join(path.dirname(FILES_DIR), "beyoncrm.json");
  let dataBytes = 0;
  try { dataBytes = fs.statSync(dataFile).size; } catch {}
  const files = dirSize(FILES_DIR);
  let version = "unknown";
  try { version = JSON.parse(fs.readFileSync(path.join(process.cwd(), "package.json"), "utf8")).version; } catch {}
  const mem = process.memoryUsage().rss;
  const backups = listBackups();
  const loc = adminLocale();

  const checks: [string, boolean, string][] = [
    ["Master key", !!process.env.BEYONCRM_MASTER_KEY, process.env.BEYONCRM_MASTER_KEY ? "Set. Never change it once real data exists." : "Not set: production refuses to run without it."],
    ["App address", !!process.env.NEXT_PUBLIC_APP_URL, process.env.NEXT_PUBLIC_APP_URL || "Not set: email links use whatever address the request came in on."],
    ["Root domain", true, `${PLATFORM_DOMAIN} (customer CNAME target: ${CNAME_TARGET})`],
    ["Admin sign-in", true, `${admin.email}. Change it with npm run admin:setup.`],
    ["Admin two-factor", adminTwoFactor(), adminTwoFactor() ? "On" : "Off: run npm run admin:setup to turn it on."],
    ["Email", mailEnabled(), mailEnabled() ? "Connected" : "Not connected: confirmations, invites and password resets can't be sent. Add Resend in Integrations."],
    ["Payments", !!paymentProvider(), paymentProvider() ? `Connected (${paymentProvider()})` : "Not connected: customers can't upgrade by themselves. You can still set plans by hand."],
    ["Storage", dataBytes < 100 * 1048576, `One data file (${size(dataBytes)}). Good for a pilot. Move to Postgres before it reaches 100 MB.`],
  ];

  return (
    <>
      <AdminHeader eyebrow="Setup" title="System" description="How this server is set up and how much it stores." />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Data file" value={size(dataBytes)} hint={path.basename(dataFile)} />
        <Stat label="Uploaded files" value={size(files.bytes)} hint={`${files.files} file${files.files === 1 ? "" : "s"}`} />
        <Stat label="Server memory" value={size(mem)} hint={`Node ${process.version}`} />
        <Stat label="App version" value={version} hint={process.env.NODE_ENV === "production" ? "Production build" : "Development mode"} />
      </div>
      <section className="card p-6 mt-6">
        <div className="font-semibold mb-3">Configuration</div>
        <ul className="divide-y divide-line text-sm">
          {checks.map(([name, ok, note]) => (
            <li key={name} className="py-2.5 flex items-start gap-3">
              {ok ? <CheckCircle2 className="size-4 text-mint mt-0.5 shrink-0" /> : <CircleAlert className="size-4 text-amber mt-0.5 shrink-0" />}
              <span className="w-36 shrink-0 font-medium">{name}</span>
              <span className="text-muted break-all">{note}</span>
            </li>
          ))}
        </ul>
        <p className="text-[12.5px] text-faint mt-4">Server settings like these live in the environment (<span className="font-mono">.env.local</span> or your host&rsquo;s secrets) and need a restart to change. API keys can be managed in Integrations.</p>
      </section>
      <section className="card p-6 mt-6">
        <div className="flex flex-wrap items-start gap-4">
          <div className="flex-1 min-w-[240px]">
            <div className="font-semibold">Backups</div>
            <p className="text-[13px] text-muted mt-0.5">A copy of the data file is made every day and the newest 14 are kept. They hold every customer&rsquo;s data, so store downloads safely. Uploaded files aren&rsquo;t included.</p>
          </div>
          <ActionForm action={makeBackup} submit="Back up now" variant="secondary" />
        </div>
        {backups.length === 0 ? <p className="mt-4 text-sm text-muted">No backups yet. The first one is made within a minute of the server starting.</p> : (
          <ul className="mt-4 divide-y divide-line text-sm">
            {backups.map((b) => (
              <li key={b.name} className="py-3">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="font-medium">{formatDateTime(b.at, loc)}</span>
                  <span className="text-muted">{b.kind} · {size(b.bytes)}</span>
                  <a href={`/admin/backups/${b.name}`} className="ml-auto inline-flex items-center gap-1.5 text-brand font-medium hover:underline"><Download className="size-3.5" /> Download</a>
                </div>
                <details className="mt-1">
                  <summary className="cursor-pointer text-[13px] text-muted hover:text-ink w-fit">Restore this backup…</summary>
                  <div className="mt-2 rounded-xl border border-coral/30 bg-coral-soft/50 p-4">
                    <p className="text-[13px] text-ink-2 mb-3">Everything every customer changed after this backup is replaced, including plans. A copy of today&rsquo;s data is saved first, API keys stay as they are, and everyone signs in again.</p>
                    <ActionForm action={restoreFromBackup.bind(null, b.name)} submit="Restore" variant="danger" inline>
                      <input name="confirm" required autoComplete="off" placeholder="Type RESTORE" aria-label="Type RESTORE to confirm" className="field !w-48" />
                    </ActionForm>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
