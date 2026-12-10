"use client";
import { Flag } from "@/components/Flag";
import { useEffect, useMemo, useRef, useState, useId } from "react";
import { useTranslations } from "next-intl";
import { Clock, Globe, MapPin, Search, Crosshair, X } from "lucide-react";
import { useAtlas, type Target } from "@/store/atlas";
import { COUNTRIES, COUNTRY_BY_ISO, loadCities } from "@/domain/geo/reference";
import { createGeoSearch, type SearchHit } from "@/domain/search/geoSearch";
import { cn } from "@/lib/cn";

export function SearchBox({ className, onChoose, placeholder }: { className?: string; onChoose?: (t: Target) => void; placeholder?: string }) {
  const t = useTranslations("search");
  const listId = useId();
  const hydrated = useAtlas((s) => s.hydrated);
  const cities = useAtlas((s) => s.cities);
  const locale = useAtlas((s) => s.locale);
  const recents = useAtlas((s) => s.recents);
  const places = useAtlas((s) => s.places);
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
  useEffect(() => () => { if (closeTimer.current) clearTimeout(closeTimer.current); }, []);
  useEffect(() => {
    if (onChoose) return;
    const onKey = (e: KeyboardEvent) => {
      const input = inputRef.current;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && input && getComputedStyle(input).visibility === "visible") {
        e.preventDefault();
        input.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onChoose]);

  const index = useMemo(() => createGeoSearch(COUNTRIES, cities), [cities]);
  const preferIso2 = useMemo(() => [...new Set(places.map((p) => p.countryIso2).filter((x): x is string => !!x))], [places]);
  const hits = useMemo(() => index.search(dq, { locale, preferIso2 }), [index, dq, locale, preferIso2]);
  const options = !q.trim() ? recents : q === dq ? hits : [];
  const showOptions = open && options.length > 0;
  const noResults = open && !!q.trim() && q === dq && !options.length;

  function activate(option: SearchHit | string) {
    if (typeof option !== "string") { choose(option); return; }
    setQ(option);
    setDq(option);
    setActive(0);
    inputRef.current?.focus();
  }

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
    else select(target, { fly: true });
    pushRecent(h.label);
    setOpen(false); setQ(""); inputRef.current?.blur();
  }

  return (
    <div className={cn("relative", className)}>
      <div className="flex min-h-11 items-center gap-2 rounded-xl border border-[color:var(--line)] bg-[color:var(--panel-solid)] pl-3 shadow-sm focus-within:ring-2 focus-within:ring-[color:var(--accent)]">
        <Search className="size-4 shrink-0 text-[color:var(--muted)]" aria-hidden />
        <input
          ref={inputRef}
          role="combobox"
          aria-label={placeholder ?? t("label")}
          aria-expanded={showOptions}
          aria-controls={showOptions ? listId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={showOptions && options[active] ? `${listId}-${active}` : undefined}
          enterKeyHint="search"
          autoComplete="off"
          spellCheck={false}
          disabled={!hydrated}
          value={q}
          placeholder={placeholder ?? t("placeholder")}
          className="min-h-11 min-w-0 flex-1 bg-transparent pr-2 text-base outline-none placeholder:text-[color:var(--muted)] md:text-sm"
          onChange={(e) => { cancelClose(); setQ(e.target.value); setOpen(true); setActive(0); }}
          onFocus={() => { cancelClose(); setOpen(true); }}
          onBlur={() => { cancelClose(); closeTimer.current = setTimeout(() => setOpen(false), 150); }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if ((e.key === "ArrowDown" || e.key === "ArrowUp") && showOptions) {
              e.preventDefault();
              const next = Math.max(0, Math.min(options.length - 1, active + (e.key === "ArrowDown" ? 1 : -1)));
              setActive(next);
              document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: "nearest" });
            } else if (e.key === "Enter" && open) {
              e.preventDefault();
              if (options[active]) activate(options[active]);
            } else if (e.key === "Escape" && open) { e.preventDefault(); setOpen(false); }
          }}
        />
        {q ? <button type="button" aria-label={t("clearQuery")} className="grid size-11 shrink-0 place-items-center rounded-lg text-[color:var(--muted)] hover:text-[color:var(--fg)]"
          onPointerDown={(event) => event.preventDefault()} onClick={() => { cancelClose(); setQ(""); setActive(0); setOpen(true); inputRef.current?.focus(); }}><X className="size-4" aria-hidden /></button>
          : !placeholder && <kbd className="mr-2 hidden rounded border border-[color:var(--line)] px-1.5 text-[10px] text-[color:var(--muted)] min-[1100px]:block">Ctrl K</kbd>}
      </div>
      {noResults && <p role="status" className="atlas-search-results px-3 py-3 text-sm text-[color:var(--muted)]">{t("none")}</p>}
      {showOptions && (
        <ul id={listId} role="listbox" aria-label={t(!q.trim() ? "recent" : "label")} className="atlas-search-results p-1">
          {options.map((option, i) => {
            const h = typeof option === "string" ? null : option;
            return (
              <li key={h?.id ?? String(option)} id={`${listId}-${i}`} role="option" aria-selected={i === active}
                className={cn("flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm", i === active && "bg-[color:var(--panel-hi)]")}
                onMouseEnter={() => setActive(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => activate(option)}>
                {!h ? <Clock className="size-4 text-[color:var(--muted)]" aria-hidden /> : h.iso2 ? <Flag iso2={h.iso2} /> : h.type === "country" ? <Globe className="size-4 text-[color:var(--ok)]" aria-hidden /> : h.type === "city" ? <MapPin className="size-4 text-[color:var(--info)]" aria-hidden /> : <Crosshair className="size-4 text-[color:var(--warn)]" aria-hidden />}
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{h?.label ?? String(option)}</span>{h && <span className="block truncate text-xs text-[color:var(--muted)]">{h.type === "country" ? t("country") : h.context || t("coords")}</span>}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
