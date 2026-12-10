"use client";
import { useEffect, useState } from "react";

/** Object URL for a Blob with guaranteed revocation (no leaks when the grid scrolls/unmounts). */
export function useObjectUrl(blob: Blob | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) return;
    const u = URL.createObjectURL(blob);
    queueMicrotask(() => setUrl(u));
    return () => { URL.revokeObjectURL(u); setUrl(null); };
  }, [blob]);
  return url;
}
