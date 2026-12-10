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
    <section aria-labelledby="welcome-h" className="absolute bottom-3 left-3 right-3 z-10 mx-auto max-w-md rounded-2xl border border-[color:var(--line)] bg-[color:var(--panel-solid)] p-4 shadow-2xl md:bottom-6 md:left-1/2 md:right-auto md:-translate-x-1/2">
      <div className="flex items-start justify-between gap-2">
        <h2 id="welcome-h" className="text-base font-semibold">{t("title")}</h2>
        <button onClick={dismiss} aria-label={t("close")} className="grid size-7 shrink-0 place-items-center rounded-lg hover:bg-[color:var(--panel-hi)]"><X className="size-4" aria-hidden /></button>
      </div>
      <p className="mt-1 text-sm text-[color:var(--muted)]">{t("text")}</p>
      <ul className="mt-3 space-y-1 text-xs text-[color:var(--muted)]">
        <li>• {t("p1")}</li><li>• {t("p2")}</li><li>• {t("p3")}</li>
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <button onClick={() => { dismiss(); document.querySelector<HTMLInputElement>('input[role="combobox"]')?.focus(); }} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[color:var(--accent)] px-3 text-sm font-semibold text-[color:var(--on-accent)]"><Search className="size-4" aria-hidden />{t("search")}</button>
        <button onClick={() => { dismiss(); setPanel("settings"); }} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[color:var(--line)] px-3 text-sm hover:bg-[color:var(--panel-hi)]"><Upload className="size-4" aria-hidden />{t("import")}</button>
      </div>
    </section>
  );
}
