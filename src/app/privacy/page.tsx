import { LegalPage, operator } from "@/components/legal-page";
import { codeStudioOn } from "@/lib/totalum";

export const metadata = { title: "Privacy policy" };
export const dynamic = "force-dynamic";

const List = ({ items }: { items: React.ReactNode[] }) => <ul className="list-disc pl-5 space-y-1.5">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>;

/** Describes what the software really does. Have a lawyer check it for your country before launch. */
export default function Privacy() {
  return (
    <LegalPage title="Privacy policy" updated="26 December 2026" sections={[
      { h: "Who this covers", p: [
        <>{operator.name} (&ldquo;we&rdquo;) runs BeyonCRM. For your own account we decide how your data is used. For the records inside a CRM, the CRM&rsquo;s owner decides, and we only store and process them on the owner&rsquo;s behalf. If a business keeps your details in its CRM, please contact that business first.</>,
      ] },
      { h: "What we collect", p: [
        <List key="l" items={[
          <><b>Your account:</b> name, email address, a scrambled (hashed) password, and your two-factor settings if you turn them on.</>,
          <><b>Sign-ins and activity:</b> IP address, browser type, times, and a log of actions taken in a CRM.</>,
          <><b>CRM content:</b> the records, notes, tasks and files your team or your web forms add.</>,
          <><b>Billing:</b> your plan and subscription reference. Our payment provider collects card details; we never see them.</>,
          <><b>AI builder:</b> the descriptions and requests you type to design your CRM.</>,
        ]} />,
      ] },
      { h: "Why we use it", p: ["To run the service, keep accounts secure, take payment, answer support requests and meet legal duties. We don’t sell personal data and we don’t show ads."] },
      { h: "Who else receives it", p: [
        "Only companies that help us run the service, and only what each one needs:",
        <List key="l" items={[
          "Our hosting provider, which stores the data.",
          "Paddle or Stripe, for payments and invoices.",
          "Resend, for sending emails.",
          "Google (Gemini) or Anthropic (Claude), for the AI builder. They receive your description and your CRM’s structure, such as module and field names. Your records are not sent.",
          ...(codeStudioOn() ? ["Totalum, for apps you choose to build with Code Studio."] : []),
        ]} />,
        "We may also share data when the law requires it.",
      ] },
      { h: "Access by our staff", p: ["Our administrators can open a CRM to give support, fix a problem or stop misuse. Each time this happens it is written to that CRM’s own audit log, marked “super admin”, where its owner can see it."] },
      { h: "Security", p: ["Connections are encrypted. Fields marked “Encrypt” are stored encrypted with a separate key for each CRM. Passwords are never stored in readable form. No system is perfectly secure; if a breach affects you, we will tell you as the law requires."] },
      { h: "How long we keep it", p: ["We keep account and CRM data while the account exists. When a paid plan ends, the CRM goes offline but its data is kept so you can return or export it. Deleting a CRM or account removes it straight away from the live service; it can remain in our backups for a limited time until those are replaced. CRM owners can also set their own retention period."] },
      { h: "Your choices and rights", p: [
        "You can see and correct your details, download your data and delete your account in Settings. CRM owners can export all records and erase a person in the Security tab. Depending on where you live you may have further rights, for example under the GDPR or India’s DPDP Act, including the right to complain to a regulator.",
        <>To use any of these rights, write to <a href={`mailto:${operator.email}`} className="text-brand underline underline-offset-2">{operator.email}</a>.</>,
      ] },
      { h: "Cookies", p: ["We only use cookies that the service needs, to keep you signed in. We don’t use advertising or tracking cookies. The payment page loads our payment provider’s own checkout, which may set cookies it needs."] },
      { h: "Changes", p: ["If we change this policy in a way that matters, we will tell account holders before it takes effect."] },
    ]} />
  );
}
