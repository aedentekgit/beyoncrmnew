"use client";
import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "./ui";
import { ActionForm } from "./form";
import { confirmMfa, disableMfa, renewRecoveryCodes, startMfa, type ActionState } from "@/app/app/actions";

/** codesLeft: unused recovery codes. */
export function MfaSetup({ enabled, codesLeft = 0 }: { enabled: boolean; codesLeft?: number }) {
  // Kept here because turning two-factor on swaps the form below for another one.
  const [codes, setCodes] = useState<string[]>();
  const keep = (action: (s: ActionState, fd: FormData) => Promise<ActionState>) => async (s: ActionState, fd: FormData) => {
    const r = await action(s, fd);
    if (r?.codes) setCodes(r.codes);
    return r;
  };
  const [setup, setSetup] = useState<{ secret: string; qr: string } | null>(null);
  const [pending, start] = useTransition();
  if (enabled)
    return (
      <div className="space-y-5">
        {codes && (
          <div role="status" className="rounded-xl border border-amber/30 bg-amber-soft/60 p-4">
            <p className="text-sm font-medium text-ink">Save these recovery codes now</p>
            <p className="text-[13px] text-ink-2 mt-0.5">Each one signs you in once if you lose your phone. They aren&rsquo;t shown again.</p>
            <ul className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[13.5px]">{codes.map((c) => <li key={c} className="rounded-lg bg-white border border-line px-2.5 py-1.5 text-center">{c}</li>)}</ul>
            <Button variant="secondary" size="sm" className="mt-3" onClick={() => navigator.clipboard.writeText(codes.join("\n"))}>Copy all</Button>
          </div>
        )}
        <div>
          <p className="text-sm text-ink-2 mb-2">Recovery codes: <b className="font-medium">{codesLeft} left</b>. Making new ones replaces the old ones.</p>
          <ActionForm action={keep(renewRecoveryCodes)} submit="Get new recovery codes" variant="secondary" inline>
            <input name="code" inputMode="numeric" autoComplete="one-time-code" placeholder="Current 6-digit code" aria-label="Current 6-digit code" className="field !w-56" required />
          </ActionForm>
        </div>
        <ActionForm action={disableMfa} submit="Turn off two-factor" variant="secondary" inline>
          <input name="code" inputMode="numeric" autoComplete="one-time-code" placeholder="Current 6-digit code" aria-label="Current 6-digit code to turn two-factor off" className="field !w-56" required />
        </ActionForm>
      </div>
    );
  if (!setup)
    return (
      <Button onClick={() => start(async () => setSetup(await startMfa()))} disabled={pending}>
        {pending && <Loader2 className="size-4 animate-spin" />} Set up two-factor
      </Button>
    );
  return (
    <div className="grid sm:grid-cols-[200px_1fr] gap-6 items-start">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={setup.qr} alt="QR code for your authenticator app" className="rounded-xl border border-line size-[200px]" />
      <div>
        <p className="text-sm text-ink-2">Scan with Google Authenticator, 1Password, Authy or any TOTP app. Or type this key:</p>
        <code className="block mt-2 font-mono text-[13px] bg-paper border border-line rounded-lg px-3 py-2 break-all">{setup.secret.match(/.{1,4}/g)?.join(" ")}</code>
        <ActionForm action={keep(confirmMfa)} submit="Confirm and turn on" className="mt-4" inline>
          <input name="code" inputMode="numeric" placeholder="6-digit code" aria-label="6-digit code" className="field !w-44" required />
        </ActionForm>
      </div>
    </div>
  );
}
