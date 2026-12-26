import Link from "next/link";
import { Bot, ChevronDown, Code2, CreditCard, ExternalLink, Lock, Mail, Trash2 } from "lucide-react";
import clsx from "clsx";
import { adminTime, requireAdmin } from "@/lib/admin";
import { SETTINGS, settingStatus, type SettingGroup } from "@/lib/config";
import { appUrl } from "@/lib/mail";
import { allPlans } from "@/lib/plans";
import { ActionForm, Submit } from "@/components/form";
import { Chip, PageTitle } from "@/components/admin-ui";
import { TestIntegration } from "@/components/test-integration";
import { removeSetting, saveIntegration, sendTestEmail, testIntegration } from "@/app/admin/actions";

export const metadata = { title: "Integrations" };

type Group = { id: SettingGroup; name: string; short: string; icon: React.ReactNode; tint: string; what: string; where: string; link?: string };

const SECTIONS: { title: string; sub: string; groups: Group[] }[] = [
  {
    title: "AI", sub: "Designs CRMs from a description and makes chat changes in the builder.",
    groups: [
      { id: "gemini", name: "Gemini", short: "Gemini", icon: <Bot />, tint: "bg-[#e8f0fe] text-[#1a73e8]", what: "Designs CRMs from a description, asks the quick questions and makes chat changes in the builder. When a Gemini key is saved, the builder uses Gemini instead of Claude.", where: "Google AI Studio › Get API key. It has a free tier.", link: "https://aistudio.google.com/app/apikey" },
      { id: "anthropic", name: "Claude", short: "Claude", icon: <Bot />, tint: "bg-[#f8ece6] text-[#c15f3c]", what: "The other AI choice for the builder. Used only when no Gemini key is saved.", where: "Claude Console › API keys (needs billing set up).", link: "https://console.anthropic.com/settings/keys" },
    ],
  },
  {
    title: "Email", sub: "Everything BeyonCRM sends to people's inboxes.",
    groups: [
      { id: "resend", name: "Resend", short: "Resend", icon: <Mail />, tint: "bg-[#f0f2f6] text-[#0f1730]", what: "Sends password resets, email confirmations, team invites and task alerts.", where: "resend.com › API keys. Verify your sending domain there too.", link: "https://resend.com/api-keys" },
    ],
  },
  {
    title: "Payments", sub: "Charges customers when they upgrade a CRM. Set up one of the two.",
    groups: [
      { id: "paddle", name: "Paddle", short: "Paddle", icon: <CreditCard />, tint: "bg-[#fff4dc] text-[#8a5a00]", what: "Takes payment as merchant of record: Paddle handles sales tax, GST and VAT and invoices the buyer. Plans switch on when Paddle confirms payment.", where: "Paddle › Developer tools › Authentication, and Catalog › Products for the price IDs. Use sandbox-vendors.paddle.com to test.", link: "https://vendors.paddle.com" },
      { id: "stripe", name: "Stripe", short: "Stripe", icon: <CreditCard />, tint: "bg-[#eef0ff] text-[#635bff]", what: "Only used when Paddle isn't set up. Leave empty if you use Paddle.", where: "Stripe Dashboard › Developers. Create a recurring price for each plan and a webhook for checkout and subscription events.", link: "https://dashboard.stripe.com/apikeys" },
    ],
  },
  {
    title: "App building", sub: "Builds Custom CRMs and Code Studio apps as complete hosted apps.",
    groups: [
      { id: "totalum", name: "Totalum", short: "Totalum", icon: <Code2 />, tint: "bg-[#e7f6ef] text-[#0f6b4e]", what: "Writes Custom CRMs and Code Studio apps (customer portals, quote builders…) as complete hosted apps.", where: "Your Totalum account › API keys." },
    ],
  },
];

export default async function Integrations({ searchParams }: { searchParams: Promise<{ service?: string }> }) {
  const admin = await requireAdmin("/admin/integrations");
  const { service } = await searchParams;
  const origin = await appUrl();
  const webhook = `${origin}/api/stripe/webhook`;
  const all = SECTIONS.flatMap((x) => x.groups);
  const source = (id: SettingGroup) => settingStatus(SETTINGS.find((x) => x.group === id)!.key).source;
  const on = all.filter((x) => source(x.id)).length;
  const g = all.find((x) => x.id === service) ?? all[0];
  const fields = SETTINGS.filter((x) => x.group === g.id).map((def) => ({ def, st: settingStatus(def.key) }));
  const main = fields[0].st;
  const saved = fields.filter(({ st }) => st.source === "saved");
  // Boxes sit in pairs; an odd one out takes the whole line, so the price boxes start together.
  const plain = fields.filter(({ def }) => !def.key.includes("PRICE"));
  const lastAlone = plain.length % 2 ? plain.at(-1)!.def.key : undefined;

  return (
    <>
      <PageTitle title="Integrations" sub={`${on} of ${all.length} services connected. Keys are stored encrypted, never shown again, and work as soon as you save.`} />
      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[300px_minmax(0,1fr)] gap-4 items-start">
        <nav aria-label="Services" className="rounded-[24px] bg-white p-3 lg:sticky lg:top-[76px] max-lg:grid max-lg:grid-cols-2 max-sm:p-2 md:max-lg:grid-cols-3 max-lg:gap-1">
          {SECTIONS.map((sec) => (
            <div key={sec.title} className="lg:mb-3 lg:last:mb-0 max-lg:contents">
              <div className="max-lg:hidden px-3 pt-2 pb-1.5 text-[13.5px] text-[#55608a]">{sec.title}</div>
              {sec.groups.map((x) => {
                const cur = x.id === g.id, ok = !!source(x.id);
                return (
                  <Link key={x.id} href={`/admin/integrations?service=${x.id}`} scroll={false} aria-current={cur ? "page" : undefined}
                    className={clsx("flex items-center gap-3 max-sm:gap-2 p-2.5 max-sm:p-2 rounded-[18px] min-w-0", cur ? "bg-[#e4ebff]" : "hover:bg-[#f3f6ff]")}>
                    <span className={clsx("size-10 shrink-0 rounded-[13px] grid place-items-center [&>svg]:size-5", x.tint)}>{x.icon}</span>
                    <span className="min-w-0 pr-1"><span className="block text-[15px] font-medium leading-tight">{x.short}</span><span className={clsx("block text-[13px] whitespace-nowrap", ok ? "text-[#0a5c40]" : "text-[#7a4b00]")}>{ok ? "Connected" : "Not connected"}</span></span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <article key={g.id} className="rounded-[24px] bg-white overflow-hidden">
          <div className="p-5 sm:p-7">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className={clsx("size-14 shrink-0 rounded-[18px] grid place-items-center [&>svg]:size-7", g.tint)}>{g.icon}</span>
              <h2 className="text-[24px] font-medium tracking-[-0.025em]">{g.name}</h2>
              <Chip tone={main.source ? "green" : "amber"}>{main.source === "env" ? "Connected from .env" : main.source ? "Connected" : "Not connected"}</Chip>
              {g.link && <a href={g.link} target="_blank" rel="noreferrer" className="sm:ml-auto inline-flex items-center gap-1.5 text-[14.5px] font-medium text-home-link hover:underline">Open {g.short} <ExternalLink className="size-4" /></a>}
            </div>
            <p className="mt-4 text-[15px] leading-relaxed text-[#33406f] max-w-[75ch]">{g.what}</p>
            <p className="mt-2 text-[14px] leading-relaxed text-[#55608a] max-w-[75ch]">Where to find it: {g.where}</p>

            <ActionForm action={saveIntegration.bind(null, g.id)} submit={`Save ${g.short}`} className="mt-7">
                <div className="grid grid-cols-6 gap-x-4 gap-y-4">
                  {fields.map(({ def, st }) => (
                    <div key={def.key} className={def.key.includes("PRICE") ? "col-span-6 sm:col-span-2" : def.key === lastAlone ? "col-span-6" : "col-span-6 xl:col-span-3"}>
                      <label className="label flex items-center gap-1.5" htmlFor={def.key}>
                        {def.label}
                        {def.secret && <Lock className="size-3 text-faint" aria-label="Stored encrypted" />}
                        {st.source === "env" && <span className="ml-1 h-5 px-1.5 rounded-md bg-[#edf0fb] text-[12px] text-[#47527d] grid place-items-center">from .env</span>}
                      </label>
                      {st.source === "env" ? (
                        <div className="field flex items-center font-mono text-[13px] text-muted bg-paper truncate">{st.preview}</div>
                      ) : (
                        <input id={def.key} name={def.key} type={def.secret ? "password" : "text"} autoComplete="off" spellCheck={false}
                          defaultValue={def.secret ? "" : st.preview ?? ""}
                          placeholder={def.secret && st.preview ? `Saved (${st.preview}). Type a new one to replace it.` : def.placeholder}
                          className="field font-mono text-[13px]" />
                      )}
                      {st.source === "saved" && st.updatedAt && (
                        <div className="mt-1.5 text-[12px] text-faint">Saved {adminTime(st.updatedAt).full}</div>
                      )}
                    </div>
                  ))}
                </div>

                {g.id === "stripe" && (
                  <div className="rounded-[18px] bg-[#f3f6ff] px-4 py-3 text-[14px] text-[#33406f]">
                    Webhook URL for Stripe: <span className="font-mono text-[13px] text-[#10193f] select-all break-all">{webhook}</span>
                  </div>
                )}
                {g.id === "paddle" && (
                  <details className="fold group rounded-[18px] bg-[#f3f6ff] text-[14px] text-[#33406f]">
                    <summary className="flex items-center gap-2 px-4 py-3 cursor-pointer list-none font-medium text-[#10193f] [&::-webkit-details-marker]:hidden">
                      Three settings to make in Paddle
                      <ChevronDown className="ml-auto size-4 text-[#55608a] transition-transform group-open:rotate-180" />
                    </summary>
                    <div className="px-4 pb-4 space-y-3 border-t border-[#dbe4ff] pt-3">
                      <p><b className="font-medium">1. Default payment link</b> (Checkout › Checkout settings):<br /><span className="font-mono text-[13px] select-all break-all text-[#10193f]">{origin}/pay</span></p>
                      <p><b className="font-medium">2. Notification destination</b> (Developer tools › Notifications) with this URL, then paste its secret key above:<br /><span className="font-mono text-[13px] select-all break-all text-[#10193f]">{origin}/api/paddle/webhook</span><br />
                        Events: transaction.completed, subscription.created, subscription.activated, subscription.updated, subscription.past_due, subscription.paused, subscription.resumed, subscription.canceled.</p>
                      <p><b className="font-medium">3. Prices</b> (Catalog › Products): one monthly recurring price per plan ({allPlans().filter((p) => p.priceUsd).map((p) => `${p.name} $${p.priceUsd}`).join(", ")}, as on your <Link href="/admin/plans" className="text-home-link hover:underline">Plans</Link> page). Paste their pri_ IDs above.</p>
                      <p className="text-[13.5px] text-[#55608a]">Live accounts must have this website approved by Paddle first. Use a sandbox key (pdl_sdbx_…) and test_ token to try it without real money.</p>
                    </div>
                  </details>
                )}
            </ActionForm>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 sm:px-7 py-4 border-t border-[#edf0fb]">
            <TestIntegration test={testIntegration.bind(null, g.id)} disabled={!main.source} />
            {g.id === "resend" && (
              <ActionForm action={sendTestEmail} submit="Send test email" variant="secondary" inline>
                <input name="to" type="email" defaultValue={admin.email} aria-label="Send test email to" className="field !w-60" />
              </ActionForm>
            )}
            {saved.length > 0 && (
              <div className="ml-auto flex flex-wrap gap-1">
                {saved.map(({ def }) => (
                  <form key={def.key} action={removeSetting.bind(null, def.key)}>
                    <Submit variant="ghost" confirm={{ title: `Remove the saved ${def.label.replace(/^(?!API)./, (x) => x.toLowerCase())}?`, body: `${g.name} stops working wherever it needs this value until a new one is saved.`, confirmLabel: "Remove" }}>
                      <Trash2 className="size-3.5" /> Remove {def.label.replace(/^(?!API)./, (x) => x.toLowerCase())}
                    </Submit>
                  </form>
                ))}
              </div>
            )}
          </div>
        </article>
      </div>
      <p className="mt-4 px-2 text-[13.5px] text-[#55608a]">A value set in the server&rsquo;s <code className="font-mono text-[13px]">.env</code> always wins and can&rsquo;t be edited here.</p>
    </>
  );
}
