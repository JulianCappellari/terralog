import { describe, expect, it } from "vitest";
import { makePlace, makeVisit } from "../rules/commands";
import { makeStop, makeTrip, type Trip } from "../trips/trips";
import { mapStatuses, projectMapFilters, readMapFilters } from "./mapFilters";

const city = (name: string, iso2: string) => makePlace({
  entityId: `city:${name}`, name, kind: "city", countryIso2: iso2, lat: 40, lng: 2,
});

describe("world map filters", () => {
  it("combines selected states and uses the selected color even if a place has a higher-priority state", () => {
    const lisbon = { ...city("Lisbon", "PT"), wishlist: true };
    const paris = { ...city("Paris", "FR"), favorite: true };
    const tokyo = { ...city("Tokyo", "JP"), manualSaved: true };
    const places = [lisbon, paris, tokyo];
    const visits = [makeVisit({ placeId: lisbon.id }), makeVisit({ placeId: paris.id, status: "cancelled" })];
    const statuses = mapStatuses(places, visits, []);

    expect(projectMapFilters(places, statuses, ["wishlist"]).countries).toEqual({ PT: "wishlist" });
    const combined = projectMapFilters(places, statuses, ["visited", "favorite"]);
    expect(combined.countries).toEqual({ PT: "visited", FR: "favorite" });
    expect([...combined.visiblePlaces]).toEqual([[lisbon.entityId, "visited"], [paris.entityId, "favorite"]]);
    expect(projectMapFilters(places, statuses, []).visiblePlaces.get(tokyo.entityId)).toBe("none");
    expect(projectMapFilters(places, statuses, ["transit"]).visiblePlaces.size).toBe(0);
  });

  it("includes planned visits and planned or confirmed destinations, skipping layovers and drafts", () => {
    const planned = city("Lima", "PE");
    const confirmed = city("Vancouver", "CA");
    const futureVisit = city("Rome", "IT");
    const layover = city("Atlanta", "US");
    const draft = city("Cairo", "EG");
    const places = [planned, confirmed, futureVisit, layover, draft];
    const trips: Trip[] = [
      { ...makeTrip("Peru"), status: "planned", stops: [makeStop(planned.id), makeStop(layover.id, { stopover: true })] },
      { ...makeTrip("Canada"), status: "confirmed", stops: [makeStop(confirmed.id)] },
      { ...makeTrip("Egypt"), stops: [makeStop(draft.id)] },
    ];
    const visits = [makeVisit({ placeId: futureVisit.id, status: "planned" }), makeVisit({ placeId: layover.id, kind: "transit" })];
    const statuses = mapStatuses(places, visits, trips);
    expect(projectMapFilters(places, statuses, ["planned"]).countries).toEqual({ PE: "planned", CA: "planned", IT: "planned" });
    expect(projectMapFilters(places, statuses, ["visited"]).countries).toEqual({});
    expect(projectMapFilters(places, statuses, ["transit"]).countries).toEqual({ US: "transit" });
  });

  it("ignores invalid or duplicate saved filter values", () => {
    expect(readMapFilters(undefined)).toEqual([]);
    expect(readMapFilters(["visited", "visited", "unknown", null, "wishlist"])).toEqual(["visited", "wishlist"]);
  });
});
