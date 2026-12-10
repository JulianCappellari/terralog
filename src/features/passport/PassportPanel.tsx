"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, Download, Pencil } from "lucide-react";
import { useAtlas } from "@/store/atlas";
import { COUNTRY_BY_ISO } from "@/domain/geo/reference";
import { passportEntries, passportSvg, stampSvg, type PassportEntry } from "@/domain/passport/passport";
import { defaultStampStyle, STAMP_INKS, STAMP_MOTIFS, STAMP_SHAPES, stampStyleSchema, type StampStyle } from "@/domain/passport/stampStyle";
import { download } from "@/lib/download";
import { cn } from "@/lib/cn";

function Stamp({ entry, style, locale, label }: { entry: PassportEntry; style?: StampStyle; locale: "es" | "en"; label: string }) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140">${stampSvg(entry, locale, 0, 0, style)}</svg>`;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img alt={label} src={`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`} className="aspect-square w-full rounded-lg bg-[#f5eee2]" />
  );
}

const field = "min-h-11 w-full rounded-lg border border-[color:var(--line)] bg-[color:var(--panel-solid)] px-3 text-sm";

function StampEditor({ entry, style, locale, onBack }: { entry: PassportEntry; style?: StampStyle; locale: "es" | "en"; onBack(): void }) {
  const t = useTranslations("passport");
  const saveStyle = useAtlas((s) => s.saveStampStyle);
  const [draft, setDraft] = useState(() => style ?? defaultStampStyle(entry.iso2));
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus({ preventScroll: true }); }, []);

  async function save(next: StampStyle | null) {
    setSaving(true);
    setError(false);
    try {
      await saveStyle(entry.iso2, next ? stampStyleSchema.parse(next) : null);
      onBack();
    } catch { setError(true); }
    finally { setSaving(false); }
  }

  return (
    <div className="space-y-4">
      <header className="flex items-center gap-2">
        <button type="button" onClick={onBack} aria-label={t("back")} className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-[color:var(--panel-hi)]"><ArrowLeft className="size-5" aria-hidden /></button>
        <h2 ref={title} tabIndex={-1} className="text-lg font-semibold">{entry.name[locale]}</h2>
      </header>
      <div className="mx-auto w-36 rounded-xl border border-[#d7c5ac] bg-[#f5eee2] p-1"><Stamp entry={entry} style={draft} locale={locale} label={t("preview")} /></div>
      <form aria-label={t("edit", { name: entry.name[locale] })} className="space-y-3" onSubmit={(event) => { event.preventDefault(); void save(draft); }}>
        <fieldset disabled={saving} className="space-y-2">
          <legend className="text-sm font-medium">{t("ink")}</legend>
          <div className="flex flex-wrap gap-1">
            {Object.entries(STAMP_INKS).map(([ink, color]) => (
              <button type="button" key={ink} aria-label={t(`inks.${ink}`)} aria-pressed={draft.ink === ink}
                onClick={() => setDraft({ ...draft, ink: ink as StampStyle["ink"] })} className={cn("grid size-11 place-items-center rounded-lg border", draft.ink === ink ? "border-[color:var(--accent)] bg-[color:var(--panel-hi)]" : "border-[color:var(--line)]")}>
                <span aria-hidden className="size-5 rounded-full border border-white/40" style={{ background: color }} />
              </button>
            ))}
          </div>
        </fieldset>
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1 text-sm"><span>{t("shape")}</span><select className={field} value={draft.shape} onChange={(event) => setDraft({ ...draft, shape: event.target.value as StampStyle["shape"] })}>
            {STAMP_SHAPES.map((shape) => <option key={shape} value={shape}>{t(`shapes.${shape}`)}</option>)}
          </select></label>
          <label className="space-y-1 text-sm"><span>{t("motif")}</span><select className={field} value={draft.motif} onChange={(event) => setDraft({ ...draft, motif: event.target.value as StampStyle["motif"] })}>
            {STAMP_MOTIFS.map((symbol) => <option key={symbol} value={symbol}>{t(`motifs.${symbol}`)}</option>)}
          </select></label>
        </div>
        <label className="block space-y-1 text-sm"><span>{t("caption")}</span><input className={field} maxLength={32} value={draft.caption} onChange={(event) => setDraft({ ...draft, caption: event.target.value })} /></label>
        {error && <p role="alert" className="text-sm text-[color:var(--bad)]">{t("saveError")}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={saving} className="min-h-11 rounded-lg bg-[color:var(--accent)] px-4 text-sm font-semibold text-[color:var(--on-accent)]">{t("save")}</button>
          {style && <button type="button" disabled={saving} onClick={() => void save(null)} className="min-h-11 rounded-lg border border-[color:var(--line)] px-3 text-sm">{t("reset")}</button>}
        </div>
      </form>
    </div>
  );
}

export function PassportPanel() {
  const t = useTranslations("passport");
  const places = useAtlas((s) => s.places);
  const visits = useAtlas((s) => s.visits);
  const cities = useAtlas((s) => s.cities);
  const locale = useAtlas((s) => s.locale);
  const styles = useAtlas((s) => s.passportStyles);
  const [selected, setSelected] = useState<string | null>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<string | null>(null);
  const previousScroll = useRef(0);
  const capSet = useMemo(() => new Set(cities.filter((c) => c.isCapital).map((c) => c.id)), [cities]);
  const entries = useMemo(() => passportEntries(places, visits, COUNTRY_BY_ISO, (p) => capSet.has(p.entityId)), [places, visits, capSet]);
  const entry = entries.find((item) => item.iso2 === selected);
  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = selected ? 0 : previousScroll.current;
    if (!selected && returnFocus.current) scroll.current?.querySelector<HTMLButtonElement>(`[data-iso="${returnFocus.current}"]`)?.focus({ preventScroll: true });
  }, [selected]);

  return (
    <div ref={scroll} className="atlas-scroll h-full overflow-y-auto p-4">
      {entry ? <StampEditor key={entry.iso2} entry={entry} style={styles[entry.iso2]} locale={locale} onBack={() => setSelected(null)} /> : (
        <>
          <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div><h2 className="text-xl font-semibold">{t("title")}</h2><p className="mt-1 text-xs text-[color:var(--muted)]">{t("countries", { n: entries.length })} · {t("unofficial")}</p></div>
            <button disabled={!entries.length} onClick={() => download("terralog-passport.svg", passportSvg(entries, t("title"), locale, styles), "image/svg+xml")} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[color:var(--line)] px-3 text-sm hover:bg-[color:var(--panel-hi)]"><Download className="size-4" aria-hidden />{t("export")}</button>
          </header>
          {entries.length === 0 ? <p className="rounded-xl border border-dashed border-[color:var(--line)] p-4 text-sm text-[color:var(--muted)]">{t("empty")}</p> : (
            <ul className="grid grid-cols-2 content-start gap-2" aria-label={t("title")}>
              {entries.map((item) => (
                <li key={item.iso2}>
                  <button type="button" data-iso={item.iso2} aria-label={t("edit", { name: item.name[locale] })} onClick={() => {
                      previousScroll.current = scroll.current?.scrollTop ?? 0;
                      returnFocus.current = item.iso2;
                      setSelected(item.iso2);
                    }} className="group w-full rounded-xl border border-[#d7c5ac] bg-[#f5eee2] p-1.5 text-[#192a2d] hover:border-[color:var(--accent)]">
                    <Stamp entry={item} locale={locale} style={styles[item.iso2]} label={t("stampLabel", { name: item.name[locale], year: item.firstYear ?? "—" })} />
                    <span className="flex items-center justify-between gap-1 px-1 pb-1 text-xs font-medium"><span className="truncate">{item.name[locale]}</span><Pencil className="size-3.5 shrink-0" aria-hidden /></span>
                    {item.manualOnly && <span className="block px-1 pb-1 text-left text-[10px] text-[#605447]">{t("manual")}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
