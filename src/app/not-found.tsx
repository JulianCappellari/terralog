import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-[color:var(--bg)] p-6 text-[color:var(--fg)]">
      <div className="space-y-3 text-center">
        <h1 className="text-xl font-semibold">404</h1>
        <p className="text-sm text-[color:var(--muted)]">Página no encontrada / Page not found</p>
        <Link href="/" className="inline-flex h-10 items-center rounded-xl bg-[color:var(--accent)] px-4 text-sm font-semibold text-[color:var(--on-accent)]">TERRALOG</Link>
      </div>
    </main>
  );
}
