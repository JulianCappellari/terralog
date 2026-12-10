"use client";
import { Flag } from "@/components/Flag";
import { useEffect, useMemo, useRef, useState, useId } from "react";
import { useTranslations } from "next-intl";
import { Clock, Globe, MapPin, Search, Crosshair } from "lucide-react";
import { useAtlas, type Target } from "@/store/atlas";
import { COUNTRIES, COUNTRY_BY_ISO, loadCities } from "@/domain/geo/reference";
import { createGeoSearch, type SearchHit } from "@/domain/search/geoSearch";
import { cn } from "@/lib/cn";

export function SearchBox({ className, onChoose, placeholder }: { className?: string; onChoose?: (t: Target) => void; placeholder?: string }) {
  const t = useTranslations("search");
  const listId = useId();
  const { cities, locale, recents, places } = useAtlas();
  const setCities = useAtlas((s) => s.setCities);
  const select = useAtlas((s) => s.select);
  const pushRecent = useAtlas((s) => s.pushRecent);
  const [q, setQ] = useState("");
  const [dq, setDq] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelClose = () => { if (closeTimer.current) clearTimeout(closeTimer.current); };

  useEffect(() => { // lazily load the reference slice once
    if (!cities.length) loadCities().then(setCities).catch((e) => console.warn("cities", e));
  }, [cities.length, setCities]);

  useEffect(() => { const id = setTimeout(() => setDq(q), 120); return () => clearTimeout(id); }, [q]); // debounce
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); inputRef.current?.focus(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const index = useMemo(() => createGeoSearch(COUNTRIES, cities), [cities]);
  const preferIso2 = useMemo(() => [...new Set(places.map((p) => p.countryIso2).filter((x): x is string => !!x))], [places]);
  const hits = useMemo(() => index.search(dq, { locale, preferIso2 }), [index, dq, locale, preferIso2]);

  function choose(h: SearchHit) {
    let target: Target;
    if (h.type === "country") {
      const c = COUNTRY_BY_ISO.get(h.iso2)!;
      target = { entityId: c.id, kind: "country", name: c.name[locale], countryIso2: c.iso2, lat: null, lng: null };
    } else if (h.type === "city") {
      const c = cities.find((x) => x.id === h.id)!;
      target = { entityId: c.id, kind: "city", name: c.name, countryIso2: c.iso2, lat: c.lat, lng: c.lng, isCapital: c.isCapital };
    } else {
      target = { entityId: `custom:${crypto.randomUUID()}`, kind: "custom", name: "", countryIso2: null, lat: h.lat, lng: h.lng };
    }
    if (onChoose) onChoose(target);
    else if (h.type === "country") { select(target); useAtlas.getState().flyTo(h.lng, h.lat, 3.8); }
    else select(target, { fly: true });
    pushRecent(h.label);
    setOpen(false); setQ(""); inputRef.current?.blur();
  }

  const showRecents = open && !dq && recents.length > 0;
  return (
    <div className={cn("relative", className)}>
      <div className="flex h-11 items-center gap-2 rounded-2xl border border-[color:var(--line)] bg-[color:var(--panel)] px-3 shadow-lg backdrop-blur focus-within:ring-2 focus-within:ring-[color:var(--accent)]">
        <Search className="size-4 shrink-0 text-[color:var(--muted)]" aria-hidden />
        <input
          ref={inputRef}
          role="combobox"
          aria-label={placeholder ?? t("label")}
          aria-expanded={open && (hits.length > 0 || showRecents)}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && hits[active] ? `${listId}-${active}` : undefined}
          value={q}
          placeholder={placeholder ?? t("placeholder")}
          className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[color:var(--muted)]"
          onChange={(e) => { cancelClose(); setQ(e.target.value); setOpen(true); setActive(0); }}
          onFocus={() => { cancelClose(); setOpen(true); }}
          onBlur={() => { cancelClose(); closeTimer.current = setTimeout(() => setOpen(false), 150); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, hits.length - 1)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
            else if (e.key === "Enter" && hits[active]) { e.preventDefault(); choose(hits[active]); }
            else if (e.key === "Escape") { setOpen(false); (e.target as HTMLInputElement).blur(); }
          }}
        />
        {!placeholder && <kbd className="hidden rounded border border-[color:var(--line)] px-1.5 text-[10px] text-[color:var(--muted)] md:block">Ctrl K</kbd>}
      </div>
      {open && (hits.length > 0 || showRecents || (dq && !hits.length)) && (
        <ul id={listId} role="listbox" className="absolute left-0 right-0 top-12 z-30 max-h-80 overflow-auto rounded-2xl border border-[color:var(--line)] bg-[color:var(--panel-solid)] p-1 shadow-2xl">
          {showRecents && (
            <>
              <li className="px-3 pb-1 pt-2 text-[11px] uppercase tracking-wide text-[color:var(--muted)]" role="presentation">{t("recent")}</li>
              {recents.map((r) => (
                <li key={r} role="presentation"><button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-[color:var(--panel-hi)]" onMouseDown={(e) => { e.preventDefault(); setQ(r); setDq(r); }}><Clock className="size-4 text-[color:var(--muted)]" />{r}</button></li>
              ))}
            </>
          )}
          {dq && !hits.length && <li className="px-3 py-3 text-sm text-[color:var(--muted)]" role="presentation">{t("none")}</li>}
          {hits.map((h, i) => (
            <li key={h.id} id={`${listId}-${i}`} role="option" aria-selected={i === active}
              className={cn("flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm", i === active && "bg-[color:var(--panel-hi)]")}
              onMouseEnter={() => setActive(i)} onMouseDown={(e) => { e.preventDefault(); choose(h); }}>
              {h.iso2 ? <Flag iso2={h.iso2} /> : h.type === "country" ? <Globe className="size-4 text-[color:var(--ok)]" /> : h.type === "city" ? <MapPin className="size-4 text-[color:var(--info)]" /> : <Crosshair className="size-4 text-[color:var(--warn)]" />}
              <span className="min-w-0 flex-1"><span className="block truncate font-medium">{h.label}</span><span className="block truncate text-xs text-[color:var(--muted)]">{h.type === "country" ? t("country") : h.context || t("coords")}</span></span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
