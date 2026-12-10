"use client";
import { useEffect } from "react";
import { registerOfflineAtlas } from "@/lib/offlineAtlas";
import { isStandaloneMode } from "@/lib/pwaMode";

/** Registers the service worker in production only (dev HMR and a SW do not mix). */
export function RegisterSW() {
  useEffect(() => {
    void registerOfflineAtlas().catch(() => {});
    if (process.env.NODE_ENV !== "production" || !isStandaloneMode()) return;
    const checkForUpdate = () => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        void registerOfflineAtlas().then((registration) => registration?.update()).catch(() => {});
      }
    };
    document.addEventListener("visibilitychange", checkForUpdate);
    window.addEventListener("online", checkForUpdate);
    return () => {
      document.removeEventListener("visibilitychange", checkForUpdate);
      window.removeEventListener("online", checkForUpdate);
    };
  }, []);
  return null;
}
