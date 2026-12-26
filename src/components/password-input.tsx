"use client";
import { useState, type ComponentProps } from "react";
import clsx from "clsx";
import { Eye, EyeOff } from "lucide-react";

/** A password box with an eye to show or hide what was typed. */
export function PasswordInput({ className = "field", ...input }: Omit<ComponentProps<"input">, "type">) {
  const [show, setShow] = useState(false);
  const Icon = show ? EyeOff : Eye;
  return (
    <div className="relative">
      <input {...input} type={show ? "text" : "password"} autoCapitalize="none" spellCheck={false} className={clsx(className, "!pr-12")} />
      <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show} title={show ? "Hide password" : "Show password"}
        className="absolute right-1 top-1/2 -translate-y-1/2 size-9 grid place-items-center rounded-lg text-muted hover:text-ink cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-brand">
        <Icon className="size-[18px]" />
      </button>
    </div>
  );
}
