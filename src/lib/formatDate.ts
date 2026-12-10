import type { PartialDate } from "@/domain/types";

export function fmtDate(date: PartialDate | null, locale: string): string {
  if (!date) return "";
  if (!date.month) return String(date.year);
  const value = new Date(Date.UTC(date.year, date.month - 1, date.day ?? 1));
  return new Intl.DateTimeFormat(locale, date.day
    ? { dateStyle: "medium", timeZone: "UTC" }
    : { month: "long", year: "numeric", timeZone: "UTC" }).format(value);
}
