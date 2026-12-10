"use client";
import { useSyncExternalStore } from "react";

type Status = "idle" | "preparing" | "ready" | "failed" | "unavailable";
const initialStatus: Status = process.env.NODE_ENV === "production" ? "idle" : "unavailable";
let status: Status = initialStatus;
let preparation: Promise<void> | null = null;
let registration: Promise<ServiceWorkerRegistration> | null = null;
const listeners = new Set<() => void>();

function setStatus(next: Status) {
  if (next === status) return;
  status = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useOfflineAtlas() {
  return useSyncExternalStore(subscribe, () => status, () => initialStatus);
}

function watchNetwork(update: () => void) {
  window.addEventListener("online", update);
  window.addEventListener("offline", update);
  return () => {
    window.removeEventListener("online", update);
    window.removeEventListener("offline", update);
  };
}

export function useConnection() {
  return useSyncExternalStore(watchNetwork, () => navigator.onLine, () => true);
}

export async function registerOfflineAtlas() {
  if (initialStatus === "unavailable") return;
  if (!("serviceWorker" in navigator)) {
    setStatus("unavailable");
    return;
  }
  registration ??= navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch((error: unknown) => {
    registration = null;
    throw error;
  });
  return registration;
}

function askWorker(worker: ServiceWorker, message: { type: "terralog-offline-check" | "terralog-offline-prepare"; assets?: string[] }) {
  return new Promise<boolean>((resolve) => {
    const channel = new MessageChannel();
    const workers = navigator.serviceWorker;
    const controllerChanged = () => finish(false);
    const finish = (ready: boolean) => {
      window.clearTimeout(timeout);
      workers.removeEventListener("controllerchange", controllerChanged);
      channel.port1.close();
      resolve(ready);
    };
    const timeout = window.setTimeout(() => finish(false), 25_000);
    channel.port1.onmessage = ({ data }) => finish(data?.ready === true);
    workers.addEventListener("controllerchange", controllerChanged);
    try { worker.postMessage(message, [channel.port2]); } catch { finish(false); }
  });
}

async function workerForAtlas() {
  if (!("serviceWorker" in navigator)) return null;
  const workers = navigator.serviceWorker;
  try { await registerOfflineAtlas(); } catch { return workers.controller; }
  if (workers.controller) return workers.controller;
  return new Promise<ServiceWorker | null>((resolve) => {
    const finish = () => {
      window.clearTimeout(timeout);
      workers.removeEventListener("controllerchange", finish);
      resolve(workers.controller);
    };
    const timeout = window.setTimeout(finish, 25_000);
    workers.addEventListener("controllerchange", finish);
    if (workers.controller) finish();
  });
}

function loadedAssets() {
  const entries = performance.getEntriesByType("resource").map(({ name }) => name);
  for (const node of document.querySelectorAll<HTMLScriptElement | HTMLLinkElement>("script[src], link[href]")) {
    entries.push(node instanceof HTMLScriptElement ? node.src : node.href);
  }
  return [...new Set(entries.map((entry) => new URL(entry, location.href))
    .filter((url) => url.origin === location.origin && url.pathname.startsWith("/_next/static/"))
    .map((url) => url.pathname + url.search))];
}

export function prepareOfflineAtlas(preload: () => Promise<unknown>, refresh = false) {
  if (initialStatus === "unavailable" || status === "unavailable") return Promise.resolve();
  if (!("serviceWorker" in navigator)) {
    setStatus("unavailable");
    return Promise.resolve();
  }
  preparation ??= (async () => {
    setStatus("preparing");
    const worker = await workerForAtlas();
    if (!worker) { setStatus("failed"); return; }
    if (!refresh && await askWorker(worker, { type: "terralog-offline-check", assets: loadedAssets() })) {
      setStatus("ready");
      return;
    }
    await preload();
    const activeWorker = navigator.serviceWorker.controller ?? worker;
    const ready = await askWorker(activeWorker, { type: "terralog-offline-prepare", assets: loadedAssets() });
    setStatus(ready ? "ready" : "failed");
  })().catch(() => setStatus("failed")).finally(() => { preparation = null; });
  return preparation;
}
