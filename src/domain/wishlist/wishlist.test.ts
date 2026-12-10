import { describe, expect, it } from "vitest";
import { budgetTotals, defaultWish, normalizeInterests, sortWishlist, wishSchema, type Wish } from "./wishlist";
import { makePlace } from "../rules/commands";

const wp = (name: string, wish: Partial<Wish> | undefined, wishlist = true) => {
  const p = makePlace({ entityId: `geonames:${name}`, kind: "city", name, countryIso2: "JP", lat: 0, lng: 0 });
  p.wishlist = wishlist;
  if (wish) p.wish = wishSchema.parse(wish);
  return p;
};

describe("wishlist", () => {
  it("defaults invent nothing", () => {
    expect(defaultWish()).toEqual({ priority: 2, planning: "idea", budget: null, currency: null, durationDays: null, season: [], interests: [] });
  });
  it("validates fields", () => {
    expect(() => wishSchema.parse({ budget: -1 })).toThrow();
    expect(() => wishSchema.parse({ currency: "usd" })).toThrow();
    expect(() => wishSchema.parse({ priority: 4 })).toThrow();
    expect(() => wishSchema.parse({ season: [13] })).toThrow();
    expect(() => wishSchema.parse({ durationDays: 0 })).toThrow();
  });
  it("sums budgets per currency without mixing and ignores non-wishlist/empty budgets", () => {
    const t = budgetTotals([wp("A", { budget: 1000, currency: "USD" }), wp("B", { budget: 500, currency: "USD" }), wp("C", { budget: 800, currency: "EUR" }), wp("D", { budget: 50 }), wp("E", {}), wp("F", { budget: 9999, currency: "USD" }, false)]);
    expect(t.byCurrency).toEqual({ USD: 1500, EUR: 800 });
    expect(t.withoutCurrency).toBe(50);
    expect(t.counted).toBe(4);
  });
  it("sorts by priority, planning, name and excludes non-wishlist", () => {
    const l = sortWishlist([wp("Zed", { priority: 3 }), wp("Alfa", { priority: 3, planning: "planned" }), wp("Beta", { priority: 1 }), wp("Hidden", { priority: 3 }, false), wp("Gamma", undefined)]);
    expect(l.map((p) => p.name)).toEqual(["Alfa", "Zed", "Gamma", "Beta"]);
  });
  it("normalizes interests", () => expect(normalizeInterests(" food, food ,, museos ")).toEqual(["food", "museos"]));
});
