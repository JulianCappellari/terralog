import { aggregateCountryColors, DEFAULT_PRIORITY, placeStates, primaryState, type StateKey } from "../rules/stats";
import type { Trip } from "../trips/trips";
import type { UserPlace, Visit } from "../types";

export function readMapFilters(value: unknown): StateKey[] {
  return Array.isArray(value) ? DEFAULT_PRIORITY.filter((key) => value.includes(key)) : [];
}

/** The map combines visit history with destinations from planned and confirmed itineraries. */
export function mapStatuses(places: UserPlace[], visits: Visit[], trips: Trip[]) {
  const visitsByPlace = new Map<string, Visit[]>();
  for (const visit of visits) {
    const group = visitsByPlace.get(visit.placeId);
    if (group) group.push(visit);
    else visitsByPlace.set(visit.placeId, [visit]);
  }
  const destinations = new Set<string>();
  for (const trip of trips) {
    if (trip.status !== "planned" && trip.status !== "confirmed") continue;
    for (const stop of trip.stops) {
      if (!stop.stopover) destinations.add(stop.placeId);
    }
  }
  const entries = places.map((place) => {
    const states = placeStates(place, visitsByPlace.get(place.id) ?? []);
    states.planned ||= destinations.has(place.id);
    return [place.entityId, states] as const;
  });
  return new Map(entries);
}

export function projectMapFilters(places: UserPlace[], statuses: ReturnType<typeof mapStatuses>, filters: readonly StateKey[]) {
  const filtering = filters.length > 0;
  const priority = filtering ? DEFAULT_PRIORITY.filter((key) => filters.includes(key)) : DEFAULT_PRIORITY;
  const statesFor = (place: UserPlace) => statuses.get(place.entityId)!;
  const visiblePlaces = new Map<string, StateKey | "none">();
  for (const place of places) {
    const state = primaryState(statesFor(place), priority);
    if (state || !filtering) visiblePlaces.set(place.entityId, state ?? "none");
  }
  const countries = aggregateCountryColors(places, statesFor, priority, filtering);
  return { countries, visiblePlaces };
}
