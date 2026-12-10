"use client";
import { useEffect } from "react";
import { NextIntlClientProvider } from "next-intl";
import es from "../../messages/es.json";
import en from "../../messages/en.json";
import { toast } from "sonner";
import { useAtlas } from "@/store/atlas";

const MESSAGES = { es, en } as const;

export function IntlRoot({ children }: { children: React.ReactNode }) {
  const locale = useAtlas((s) => s.locale);
  const theme = useAtlas((s) => s.theme);
  const init = useAtlas((s) => s.init);
  useEffect(() => { void init(); }, [init]);
  // Safety net: any rejected promise that no UI handled still tells the user instead of failing silently.
  useEffect(() => {
    const onReject = (e: PromiseRejectionEvent) => {
      console.error("unhandled", e.reason);
      toast.error(MESSAGES[useAtlas.getState().locale].errors.unexpected);
    };
    window.addEventListener("unhandledrejection", onReject);
    return () => window.removeEventListener("unhandledrejection", onReject);
  }, []);
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem("terralog-theme", theme); } catch { /* non-critical hint only */ }
  }, [locale, theme]);
  return <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]} timeZone="UTC">{children}</NextIntlClientProvider>;
}
