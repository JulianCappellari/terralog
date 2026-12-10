export interface StorageInfo { usage: number | null; quota: number | null; persisted: boolean | null }

/** Reports local storage usage and whether the browser promised not to evict it. Everything is best-effort. */
export async function getStorageInfo(): Promise<StorageInfo> {
  const s = typeof navigator !== "undefined" ? navigator.storage : undefined;
  if (!s) return { usage: null, quota: null, persisted: null };
  const [est, persisted] = await Promise.all([s.estimate?.().catch(() => null), s.persisted?.().catch(() => null)]);
  return { usage: est?.usage ?? null, quota: est?.quota ?? null, persisted: persisted ?? null };
}

/** Asks the browser not to evict our IndexedDB under storage pressure. May be refused or prompt the user. */
export async function requestPersistence(): Promise<boolean> {
  try { return (await navigator.storage?.persist?.()) ?? false; } catch { return false; }
}
