"use client";
import { useMemo } from "react";
import { useAtlas } from "@/store/atlas";
import { COUNTRY_BY_ISO } from "@/domain/geo/reference";
import { coordsOfPlace } from "@/features/trips/useTripGeometry";

/** Shared derived inputs (capital set, coords lookup) for analytics widgets. */
export function useDerived() {
  const { places, visits, trips, cities } = useAtlas();
  return useMemo(() => {
    const capSet = new Set(cities.filter((c) => c.isCapital).map((c) => c.id));
    const byId = new Map(places.map((p) => [p.id, p]));
    return { places, visits, trips, countries: COUNTRY_BY_ISO, isCapital: (p: { entityId: string }) => capSet.has(p.entityId), coordsOf: (id: string) => coordsOfPlace(byId.get(id)) };
  }, [places, visits, trips, cities]);
}
