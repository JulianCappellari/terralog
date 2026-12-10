"use client";
import { useEffect } from "react";
import { registerOfflineAtlas } from "@/lib/offlineAtlas";

/** Registers the service worker in production only (dev HMR and a SW do not mix). */
export function RegisterSW() {
  useEffect(() => {
    void registerOfflineAtlas().catch(() => {});
  }, []);
  return null;
}
