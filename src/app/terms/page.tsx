import { LegalPage, operator } from "@/components/legal-page";

export const metadata = { title: "Terms of service" };
export const dynamic = "force-dynamic";

/** A plain starting point. Have a lawyer check it, above all refunds and liability, before launch. */
export default function Terms() {
  return (
    <LegalPage title="Terms of service" updated="26 December 2026" sections={[
      { h: "The agreement", p: [<>These terms are between you and {operator.name}. By creating an account or using BeyonCRM you accept them. If you use it for a company, you confirm that you may accept them on its behalf.</>] },
      { h: "Your account", p: ["Give correct details, keep your password safe and tell us quickly if you think someone else got in. You are responsible for what happens in your account and for the people you invite to your CRMs."] },
      { h: "Your data", p: ["Your data stays yours. You give us permission to store and process it only to run the service for you. You are responsible for having the right to collect the personal data you put in a CRM, and for telling those people about it. You can export your data at any time."] },
      { h: "Fair use", p: ["Don’t use BeyonCRM to break the law, send spam, store or spread malware, try to get into other people’s accounts or data, or overload the service. We may suspend an account that does, and we will explain why unless the law stops us."] },
      { h: "Plans and payment", p: [
        "Each CRM has its own plan. Free lets you build and preview a CRM. Paid plans renew automatically each month until you cancel, at the price shown when you buy, plus tax where it applies. Payments are handled by our payment provider, whose own terms also apply to the payment.",
        "You can cancel at any time in Plan & billing. The plan then runs until the end of the period you paid for, after which the CRM goes offline for your team. Its data is kept, and it comes back when you choose a paid plan again. Deleting a CRM ends its subscription straight away.",
        "Payments already made are not refunded, except where the law or our payment provider’s refund policy says otherwise.",
      ] },
      { h: "AI features", p: ["The AI builder can make mistakes. Check its suggestions before you publish them. Nothing it does goes live until you publish."] },
      { h: "Availability", p: ["We work to keep BeyonCRM running and backed up, but we can’t promise it will never be interrupted or lose data. Keep your own exports of anything you can’t afford to lose."] },
      { h: "Liability", p: ["As far as the law allows, the service is provided as it is, and our total liability for any claim is limited to what you paid us in the 12 months before it. Nothing in these terms limits liability that can’t be limited by law."] },
      { h: "Ending", p: ["You can delete your account at any time. We may end the service with reasonable notice so you can export your data, or at once if you seriously break these terms."] },
      { h: "Law and changes", p: [
        operator.country ? `The laws of ${operator.country} apply, and its courts decide disputes, unless the law where you live gives you other rights.` : "The laws of the country where we are established apply, unless the law where you live gives you other rights.",
        "If we change these terms in a way that matters, we will tell you before the change takes effect.",
      ] },
    ]} />
  );
}
