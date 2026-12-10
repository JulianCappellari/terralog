"use client";
import { useEffect } from "react";

/** Registers the service worker in production only (dev HMR and a SW do not mix). */
export function RegisterSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((e) => console.warn("[sw] registration failed", e));
  }, []);
  return null;
}
