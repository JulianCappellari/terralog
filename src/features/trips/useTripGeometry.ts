"use client";
import { useMemo } from "react";
import { useAtlas } from "@/store/atlas";
import { COUNTRY_BY_ISO } from "@/domain/geo/reference";
import { legsOf, type Trip } from "@/domain/trips/trips";
import type { UserPlace } from "@/domain/types";
import type { LngLat } from "@/domain/geo/geodesy";

export function coordsOfPlace(p: UserPlace | undefined): LngLat | null {
  if (!p) return null;
  if (p.lng !== null && p.lat !== null) return [p.lng, p.lat];
  const c = p.countryIso2 ? COUNTRY_BY_ISO.get(p.countryIso2) : undefined;
  return p.kind === "country" && c ? c.centroid : null; // country centroid is only an approximation
}

export function useTripGeometry(trip: Trip | null) {
  const places = useAtlas((s) => s.places);
  return useMemo(() => {
    const byId = new Map(places.map((p) => [p.id, p]));
    const coords = (id: string) => coordsOfPlace(byId.get(id));
    const legs = trip ? legsOf(trip, coords) : [];
    const missing = trip ? trip.stops.filter((s) => !coords(s.placeId)).length : 0;
    return { legs, missing, byId, coords };
  }, [trip, places]);
}
