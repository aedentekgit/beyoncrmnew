"use client";
import { useEffect } from "react";

/** Shown instead of a blank page when something fails. Details stay in the server log. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main id="main" className="min-h-[70vh] grid place-items-center bg-paper px-4 py-16">
      <div role="alert" className="card p-8 max-w-md text-center">
        <h1 className="text-xl font-semibold">Something went wrong</h1>
        <p className="mt-2 text-sm text-muted">Nothing you saved before was lost. Try again, and contact support if it keeps happening.</p>
        <button type="button" onClick={reset} className="mt-6 h-10 px-5 rounded-full bg-ink text-white text-sm font-medium cursor-pointer">Try again</button>
        {error.digest && <p className="mt-4 text-[12px] text-muted font-mono">Reference {error.digest}</p>}
      </div>
    </main>
  );
}
