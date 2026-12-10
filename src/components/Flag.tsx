"use client";
import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

type Flags = Record<string, string>;
let cache: Flags | null = null;
let pending: Promise<Flags> | null = null;
const load = () => (pending ??= import("country-flag-icons/string/3x2").then((m) => (cache = m as unknown as Flags)));

/** Real SVG flag (emoji flags render as two letters on Windows). Decorative: the country name is always next to it. */
export function Flag({ iso2, className }: { iso2: string | null | undefined; className?: string }) {
  const [flags, setFlags] = useState<Flags | null>(cache);
  useEffect(() => { if (!cache) void load().then(setFlags); }, []);
  const svg = iso2 && flags ? flags[iso2.toUpperCase()] : undefined;
  return (
    <span aria-hidden className={cn("inline-block h-4 w-6 shrink-0 overflow-hidden rounded-[3px] bg-[color:var(--panel-hi)] ring-1 ring-black/20 [&>svg]:size-full", className)}
      dangerouslySetInnerHTML={svg ? { __html: svg } : undefined} />
  );
}
