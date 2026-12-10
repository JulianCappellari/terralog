import type { CountryRef, UserPlace, Visit } from "../types";
import { countsAsHistorical } from "../rules/stats";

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
function hash(s: string): number { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; }

/** Virtual, unofficial stamp (clearly labelled). Deterministic look per country. */
export function stampSvg(e: PassportEntry, locale: "es" | "en", x = 0, y = 0): string {
  const h = hash(e.iso2);
  const hue = h % 360;
  const rot = ((h >> 8) % 17) - 8;
  const col = `hsl(${hue} 55% 55%)`;
  const name = esc(e.name[locale].toUpperCase().slice(0, 22));
  const year = e.firstYear ?? "—";
  const shape = e.capital
    ? `<rect x="-62" y="-62" width="124" height="124" rx="14" fill="none" stroke="${col}" stroke-width="4"/><rect x="-54" y="-54" width="108" height="108" rx="9" fill="none" stroke="${col}" stroke-width="1.5"/>`
    : `<circle r="62" fill="none" stroke="${col}" stroke-width="4"/><circle r="54" fill="none" stroke="${col}" stroke-width="1.5"/>`;
  return `<g transform="translate(${x + 70} ${y + 70}) rotate(${rot})" opacity="0.92" font-family="system-ui,Segoe UI,Arial,sans-serif" fill="${col}" text-anchor="middle">${shape}<text y="-14" font-size="30" font-weight="800" letter-spacing="3">${esc(e.iso2)}</text><text y="8" font-size="${name.length > 14 ? 9 : 11}" font-weight="700">${name}</text><text y="28" font-size="14" font-weight="700">${year}</text><text y="44" font-size="7.5" letter-spacing="1">${e.capital ? "CAPITAL · " : ""}${e.revisited ? `×${e.visits}` : "VIRTUAL"}</text></g>`;
}

export function passportSvg(entries: PassportEntry[], title: string, locale: "es" | "en"): string {
  const cols = 4, cell = 150, pad = 30, head = 110;
  const rows = Math.max(1, Math.ceil(entries.length / cols));
  const w = cols * cell + pad * 2, h = head + rows * cell + 50;
  const stamps = entries.map((e, i) => stampSvg(e, locale, pad + (i % cols) * cell + 5, head + Math.floor(i / cols) * cell)).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="18" fill="#0b1424"/><text x="${w / 2}" y="52" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="26" font-weight="800" fill="#e6edf6" letter-spacing="4">${esc(title.toUpperCase())}</text><text x="${w / 2}" y="76" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="11" fill="#8b9bb1" letter-spacing="2">${locale === "es" ? "SELLOS VIRTUALES · NO OFICIALES" : "VIRTUAL STAMPS · NOT OFFICIAL"}</text>${stamps}</svg>`;
}
