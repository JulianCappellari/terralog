"use client";
import { useEffect } from "react";

// Rendered when a client/server error escapes a route. Local data is untouched (IndexedDB), so retrying is safe.
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main className="grid min-h-dvh place-items-center bg-[color:var(--bg)] p-6 text-[color:var(--fg)]">
      <div role="alert" className="max-w-sm space-y-3 text-center">
        <h1 className="text-xl font-semibold">Algo salió mal / Something went wrong</h1>
        <p className="text-sm text-[color:var(--muted)]">Tus datos locales están intactos. / Your local data is intact.</p>
        <button onClick={reset} className="h-10 rounded-xl bg-[color:var(--accent)] px-4 text-sm font-semibold text-[color:var(--on-accent)]">Reintentar / Retry</button>
      </div>
    </main>
  );
}
