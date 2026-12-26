import fs from "node:fs";
import path from "node:path";
import { CheckCircle2, CircleAlert, Download } from "lucide-react";
import { adminTime, adminTwoFactor, requireAdmin } from "@/lib/admin";
import { listBackups } from "@/lib/backups";
import { paymentProvider } from "@/lib/billing";
import { mailEnabled } from "@/lib/mail";
import { ActionForm } from "@/components/form";
import { makeBackup, restoreFromBackup } from "@/app/admin/actions";
import { CNAME_TARGET, PLATFORM_DOMAIN } from "@/lib/crm";
import { FILES_DIR } from "@/lib/db";
import { PageTitle, Panel } from "@/components/admin-ui";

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
      <PageTitle title="System" sub="How this server is set up, how much it stores, and your backups." />
      <dl className="grid grid-cols-2 lg:grid-cols-4 rounded-[24px] bg-white overflow-hidden">
        {([
          ["Data file", size(dataBytes), path.basename(dataFile)],
          ["Uploaded files", size(files.bytes), `${files.files} file${files.files === 1 ? "" : "s"}`],
          ["Server memory", size(mem), `Node ${process.version}`],
          ["App version", version, process.env.NODE_ENV === "production" ? "Production build" : "Development mode"],
        ] as const).map(([k, v, d]) => (
          <div key={k} className="p-5 sm:px-6"><dt className="text-[14px] text-[#55608a]">{k}</dt><dd className="mt-0.5 text-[26px] font-medium tracking-[-0.03em] tabular-nums">{v}</dd><dd className="text-[13.5px] text-[#55608a]">{d}</dd></div>
        ))}
      </dl>
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] xl:grid-cols-2 gap-4 items-start">
      <Panel title={`Setup, ${checks.filter(([, ok]) => ok).length} of ${checks.length} ready`}>
        <ul className="-mt-1">
          {[...checks].sort((a, b) => Number(a[1]) - Number(b[1])).map(([name, ok, note]) => (
            <li key={name} className="py-3 flex items-start gap-3 border-t border-[#edf0fb] first:border-0">
              {ok ? <CheckCircle2 className="size-5 text-[#0a7a5a] mt-px shrink-0" aria-label="Ready" /> : <CircleAlert className="size-5 text-[#b46a00] mt-px shrink-0" aria-label="To do" />}
              <span className="min-w-0"><span className="block text-[15px] font-medium">{name}</span><span className="block text-[14px] text-[#55608a] break-words">{note}</span></span>
            </li>
          ))}
        </ul>
        <p className="text-[13.5px] text-[#55608a] mt-3">Settings like these live in <code className="font-mono text-[13px]">.env.local</code> or your host&rsquo;s secrets, and need a restart to change.</p>
      </Panel>
      <section id="backups" className="rounded-[24px] bg-white p-5 sm:p-6 scroll-mt-20">
        {/* The form itself takes no box, so its button sits beside the text and its message gets a line of its own. */}
        <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-[minmax(0,1fr)_auto] items-start gap-x-6 gap-y-3">
          <div>
            <h2 className="text-[17px] font-medium tracking-[-0.015em]">Backups</h2>
            <p className="text-[14px] text-muted mt-1">A copy of the data file is made every day and the newest 14 are kept. They hold every customer&rsquo;s data, so store downloads safely. Uploaded files aren&rsquo;t included.</p>
          </div>
          <ActionForm action={makeBackup} submit="Back up now" variant="secondary" className="contents [&>p]:col-span-full [&>p]:!mt-0" />
        </div>
        {backups.length === 0 ? <p className="mt-4 text-[14.5px] text-muted">No backups yet. The first one is made within a minute of the server starting.</p> : (
          <ul className="mt-4 divide-y divide-line text-[14.5px]">
            {backups.map((b) => (
              <li key={b.name} className="py-3">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="font-medium">{adminTime(b.at).full}</span>
                  <span className="text-muted">{b.kind} · {size(b.bytes)}</span>
                  <a href={`/admin/backups/${b.name}`} className="ml-auto inline-flex items-center gap-1.5 text-brand font-medium hover:underline"><Download className="size-3.5" /> Download</a>
                </div>
                <details className="fold mt-1">
                  <summary className="cursor-pointer text-[14px] text-muted hover:text-ink w-fit">Restore this backup…</summary>
                  <div className="mt-2 rounded-[18px] bg-[#fdf0ee] p-4">
                    <p className="text-[14px] text-ink-2 mb-3">Everything every customer changed after this backup is replaced, including plans. A copy of today&rsquo;s data is saved first, API keys stay as they are, and everyone signs in again.</p>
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
      </div>
    </>
  );
}
