"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Search, Upload, X } from "lucide-react";
import { useAtlas } from "@/store/atlas";

/** First-run card: explains what the app is, that data stays local, and offers the two real ways to start. */
export function Welcome() {
  const t = useTranslations("welcome");
  const { hydrated, places, visits, welcomeDismissed, panel } = useAtlas();
  const dismiss = useAtlas((s) => s.dismissWelcome);
  const setPanel = useAtlas((s) => s.setPanel);
  // Mounted a moment after the app is interactive so it never competes with the first paint (LCP) or hydration.
  const [late, setLate] = useState(false);
  useEffect(() => { const id = window.setTimeout(() => setLate(true), 2500); return () => window.clearTimeout(id); }, []);
  if (!late || !hydrated || welcomeDismissed || places.length > 0 || visits.length > 0 || panel !== "none") return null;
  return (
    <section aria-labelledby="welcome-h" className="absolute bottom-9 left-3 right-3 z-10 mx-auto max-w-sm rounded-xl bg-[color:var(--panel-solid)] p-4 shadow-xl md:bottom-9 md:left-1/2 md:right-auto md:w-[min(24rem,calc(100%-2rem))] md:-translate-x-1/2">
      <div className="flex items-start justify-between gap-2">
        <h2 id="welcome-h" className="text-base font-semibold">{t("title")}</h2>
        <button onClick={dismiss} aria-label={t("close")} className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-lg hover:bg-[color:var(--panel-hi)]"><X className="size-4" aria-hidden /></button>
      </div>
      <p className="mt-1 text-sm text-[color:var(--muted)]">{t("text")}</p>
      <p className="mt-2 text-xs text-[color:var(--muted)]">{t("p1")}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button onClick={() => { dismiss(); document.querySelector<HTMLInputElement>('.atlas-map-search input')?.focus(); }} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[color:var(--accent)] px-3 text-sm font-semibold text-[color:var(--on-accent)]"><Search className="size-4" aria-hidden />{t("search")}</button>
        <button onClick={() => { dismiss(); setPanel("settings"); }} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[color:var(--line)] px-3 text-sm hover:bg-[color:var(--panel-hi)]"><Upload className="size-4" aria-hidden />{t("import")}</button>
      </div>
    </section>
  );
}
