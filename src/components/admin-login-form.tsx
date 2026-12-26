"use client";
import { useActionState, useState } from "react";
import { AlertCircle, Eye, EyeOff, Loader2, Lock, Mail, Smartphone } from "lucide-react";
import type { AdminLoginState } from "@/app/admin/login/actions";

const field =
  "w-full h-14 rounded-[18px] border border-[#cbd7fb] bg-white pl-12 pr-4 text-[16px] text-[#10193f] placeholder:text-[#5c6792] transition-colors hover:border-[#9db1f5] focus:outline-none focus:border-home-link focus:ring-4 focus:ring-home-link/15";
const label = "block text-[14px] font-medium mb-2";
const icon = "pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 size-5 text-[#5c6792] peer-focus:text-home-link";

export function AdminLoginForm({ action, next, twoFactor }: { action: (s: AdminLoginState, fd: FormData) => Promise<AdminLoginState>; next?: string; twoFactor: boolean }) {
  const [state, run, pending] = useActionState(action, undefined);
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => setCaps(e.getModifierState?.("CapsLock") ?? false);

  return (
    <form action={run} className="space-y-4">
      {next && <input type="hidden" name="next" value={next} />}

      <div>
        <label htmlFor="email" className={label}>Admin email</label>
        <div className="relative">
          {/* key: React resets the form after each attempt, so the email is put back from the last answer. */}
          <input key={state?.email ?? ""} id="email" name="email" type="email" required autoComplete="username" placeholder="you@company.com"
            autoFocus={!state?.email} defaultValue={state?.email} className={`peer ${field}`} />
          <Mail className={icon} />
        </div>
      </div>

      <div>
        <label htmlFor="password" className={label}>Password</label>
        <div className="relative">
          <input id="password" name="password" type={show ? "text" : "password"} required autoComplete="current-password" placeholder="Your admin password"
            autoFocus={!!state?.email} onKeyUp={onKey} onKeyDown={onKey} className={`peer ${field} !pr-12`} />
          <Lock className={icon} />
          <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 size-10 rounded-full grid place-items-center text-[#5c6792] hover:text-[#10193f] hover:bg-[#eaf0ff] cursor-pointer">
            {show ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
          </button>
        </div>
        {caps && <p className="mt-1.5 text-[13.5px] text-[#7a4b00]">Caps Lock is on.</p>}
      </div>

      {twoFactor && (
        <div>
          <label htmlFor="code" className={label}>Code from your authenticator app</label>
          <div className="relative">
            <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" placeholder="123 456" required maxLength={7}
              className={`peer ${field} tracking-[0.3em] font-mono`} />
            <Smartphone className={icon} />
          </div>
        </div>
      )}

      {state?.error && (
        <div role="alert" className="flex items-start gap-2.5 rounded-[18px] bg-[#fde5e2] px-4 py-3 text-[14.5px] text-[#8c1d15]">
          <AlertCircle className="size-4 shrink-0 mt-[3px]" />
          <span>{state.error}</span>
        </div>
      )}

      <button type="submit" disabled={pending}
        className="group w-full h-14 mt-2 rounded-full bg-home hover:bg-home-hover text-white text-[16px] font-medium inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer transition-colors">
        {pending ? <><Loader2 className="size-4 animate-spin" /> Signing in…</> : <>Sign in to admin</>}
      </button>
    </form>
  );
}
