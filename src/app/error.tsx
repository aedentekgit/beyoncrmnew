"use client";
import { useEffect, useState } from "react";

const KEY = "beyoncrm-refreshed-at";

/**
 * Shown instead of a blank page when something fails. Details stay in the server log.
 * A tab that was open while the app was updated still runs the old version and can fail on the next click:
 * a refresh fixes that, so it's done once by itself. Errors from the server (they carry a digest) are shown.
 */
export default function ErrorPage({ error }: { error: Error & { digest?: string }; reset: () => void }) {
  const [refreshing, setRefreshing] = useState(!error.digest);
  useEffect(() => {
    console.error(error);
    if (error.digest) return;
    try {
      if (Date.now() - Number(sessionStorage.getItem(KEY) ?? 0) < 60_000) return setRefreshing(false);
      sessionStorage.setItem(KEY, String(Date.now()));
      window.location.reload();
    } catch { setRefreshing(false); }
  }, [error]);
  return (
    <main id="main" className="day grid place-items-center px-4 py-16">
      {refreshing ? <p role="status" className="text-[16px] text-muted">Refreshing the page…</p> : (
        <div role="alert" className="rounded-[28px] bg-white p-10 max-w-[460px] text-center">
          <h1 className="text-[24px] tracking-[-0.03em]">Something went wrong</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-muted">Nothing you saved before was lost. Try again, and contact support if it keeps happening.</p>
          <button type="button" onClick={() => window.location.reload()} className="mt-6 h-11 px-6 rounded-full bg-home text-white text-[15px] font-medium cursor-pointer">Try again</button>
          {error.digest && <p className="mt-4 text-[12px] text-muted font-mono">Reference {error.digest}</p>}
        </div>
      )}
    </main>
  );
}
