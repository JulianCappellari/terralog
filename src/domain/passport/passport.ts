import type { CountryRef, UserPlace, Visit } from "../types";
import { countsAsHistorical } from "../rules/stats";
import { defaultStampStyle, STAMP_INKS, type PassportStyles, type StampStyle } from "./stampStyle";

export interface PassportEntry {
  iso2: string;
  name: { en: string; es: string };
  firstYear: number | null;
  visits: number;
  revisited: boolean;
  capital: boolean;
  manualOnly: boolean;
}

/** One entry per visited country, derived from visits (+ manual marks). Transit/planned/cancelled never stamp. */
export function passportEntries(places: UserPlace[], visits: Visit[], countries: Map<string, CountryRef>, isCapital: (p: UserPlace) => boolean): PassportEntry[] {
  const byId = new Map(places.map((p) => [p.id, p]));
  const acc = new Map<string, PassportEntry>();
  const get = (iso: string): PassportEntry | null => {
    const c = countries.get(iso);
    if (!c) return null;
    let e = acc.get(iso);
    if (!e) { e = { iso2: iso, name: c.name, firstYear: null, visits: 0, revisited: false, capital: false, manualOnly: true }; acc.set(iso, e); }
    return e;
  };
  for (const p of places) if (p.manualVisited && p.countryIso2) get(p.countryIso2);
  for (const v of visits) {
    const p = byId.get(v.placeId);
    if (!p?.countryIso2 || !countsAsHistorical(v)) continue;
    const e = get(p.countryIso2);
    if (!e) continue;
    e.manualOnly = false;
    e.visits++;
    const y = v.start?.year ?? v.end?.year;
    if (y !== undefined) e.firstYear = e.firstYear === null ? y : Math.min(e.firstYear, y);
    if (p.kind === "city" && isCapital(p)) e.capital = true;
  }
  for (const e of acc.values()) e.revisited = e.visits > 1;
  return [...acc.values()].sort((a, b) => (a.firstYear ?? 9999) - (b.firstYear ?? 9999) || a.name.en.localeCompare(b.name.en));
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const border: Record<StampStyle["shape"], string> = {
  round: '<circle r="61"/><circle r="55" stroke-width="1" stroke-dasharray="2 3"/>',
  frame: '<rect x="-59" y="-53" width="118" height="106" rx="12"/><rect x="-53" y="-47" width="106" height="94" rx="8" stroke-width="1" stroke-dasharray="2 3"/>',
  octagon: '<path d="M-27-56H27L56-27V27L27 56H-27L-56 27V-27Z"/><path d="M-24-50H24L50-24V24L24 50H-24L-50 24V-24Z" stroke-width="1" stroke-dasharray="2 3"/>',
};
const motif: Record<StampStyle["motif"], string> = {
  compass: '<circle r="8"/><path d="m3-4-1 6-5 2 1-6Z" fill="currentColor"/>',
  pin: '<path d="M0 8S-6 1-6-2a6 6 0 1 1 12 0C6 1 0 8 0 8Z"/><circle cy="-2" r="2"/>',
  mountain: '<path d="m-9 6 6-11 4 6 3-5 5 10Z"/>',
  sun: '<path d="M-9 4H9m-13 0a4 4 0 1 1 8 0M0-8v2m-7-1 2 2m12-2-2 2"/>',
};

/** Virtual, unofficial stamp (clearly labelled). Deterministic look per country. */
export function stampSvg(e: PassportEntry, locale: "es" | "en", x = 0, y = 0, style = defaultStampStyle(e.iso2)): string {
  const rot = (e.iso2.charCodeAt(0) + e.iso2.charCodeAt(1) * 3) % 13 - 6;
  const col = STAMP_INKS[style.ink];
  const name = Array.from(e.name[locale].toLocaleUpperCase(locale)).slice(0, 26).join("");
  const caption = style.caption || (e.capital ? "CAPITAL" : e.revisited ? `×${e.visits}` : "VIRTUAL");
  const year = e.firstYear ?? "—";
  return `<g transform="translate(${x + 70} ${y + 70}) rotate(${rot})" color="${col}" fill="${col}" font-family="system-ui,Segoe UI,Arial,sans-serif" text-anchor="middle">
    <g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round">${border[style.shape]}</g>
    <g transform="translate(0 -35)" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round">${motif[style.motif]}</g>
    <text y="-4" font-size="29" font-weight="800" letter-spacing="3">${esc(e.iso2)}</text>
    <text y="11" font-size="${name.length > 18 ? 6 : name.length > 12 ? 8 : 9}" font-weight="700">${esc(name)}</text>
    <text y="27" font-size="12" font-weight="700">${year}</text>
    <text y="40" font-size="${caption.length > 20 ? 5 : 6.5}" font-weight="650">${esc(caption)}</text>
  </g>`;
}

export function passportSvg(entries: PassportEntry[], title: string, locale: "es" | "en", styles: PassportStyles = {}): string {
  const cols = 4, cell = 150, pad = 30, head = 110;
  const rows = Math.max(1, Math.ceil(entries.length / cols));
  const w = cols * cell + pad * 2, h = head + rows * cell + 50;
  const stamps = entries.map((e, i) => stampSvg(e, locale, pad + (i % cols) * cell + 5, head + Math.floor(i / cols) * cell, styles[e.iso2])).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="18" fill="#f5eee2"/><text x="${w / 2}" y="52" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="26" font-weight="800" fill="#172529" letter-spacing="3">${esc(title.toUpperCase())}</text><text x="${w / 2}" y="76" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="10" fill="#605447" letter-spacing="2">${locale === "es" ? "SELLOS VIRTUALES · NO OFICIALES" : "VIRTUAL STAMPS · NOT OFFICIAL"}</text>${stamps}</svg>`;
}
