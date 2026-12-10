import { z } from "zod";
import { wishSchema } from "./wishlist/wishlist";

export const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

/** Partial dates are first-class: never invent a day/month the user did not give. Days must exist in that month (leap years included). */
export const partialDateSchema = z
  .object({
    year: z.number().int().min(1800).max(2200),
    month: z.number().int().min(1).max(12).optional(),
    day: z.number().int().min(1).max(31).optional(),
  })
  .refine((d) => d.day === undefined || d.month !== undefined, "day requires month")
  .refine((d) => d.day === undefined || d.month === undefined || d.day <= daysInMonth(d.year, d.month), "day does not exist in that month");
export type PartialDate = z.infer<typeof partialDateSchema>;

export const visitKindSchema = z.enum(["visit", "residence", "transit", "planned"]);
export type VisitKind = z.infer<typeof visitKindSchema>;
export const visitStatusSchema = z.enum(["completed", "planned", "cancelled"]);
export type VisitStatus = z.infer<typeof visitStatusSchema>;

export const placeKindSchema = z.enum(["country", "city", "custom"]);
export type PlaceKind = z.infer<typeof placeKindSchema>;

/** A user-owned reference to a canonical geographic entity (or a custom point). */
export const userPlaceSchema = z.object({
  id: z.string().uuid(),
  /** canonical id e.g. `country:ES`, `geonames:3128760`, or `custom:<uuid>` */
  entityId: z.string().min(1),
  kind: placeKindSchema,
  name: z.string().min(1).max(200),
  countryIso2: z.string().length(2).nullable(),
  lat: z.number().min(-90).max(90).nullable(),
  lng: z.number().min(-180).max(180).nullable(),
  /** manual "I've been here" mark (countries) that is independent of any visit */
  manualVisited: z.boolean().default(false),
  manualSaved: z.boolean().optional(),
  favorite: z.boolean().default(false),
  wishlist: z.boolean().default(false),
  tags: z.array(z.string().max(40)).max(30).default([]),
  notes: z.string().max(5000).default(""),
  wish: wishSchema.optional(),
  createdAt: z.number(),
  updatedAt: z.number(),
});
export type UserPlace = z.infer<typeof userPlaceSchema>;

export const visitSchema = z.object({
  id: z.string().uuid(),
  placeId: z.string().uuid(),
  kind: visitKindSchema.default("visit"),
  status: visitStatusSchema.default("completed"),
  start: partialDateSchema.nullable(),
  end: partialDateSchema.nullable(),
  rating: z.number().int().min(1).max(5).nullable(),
  notes: z.string().max(5000).default(""),
  createdAt: z.number(),
  updatedAt: z.number(),
});
export type Visit = z.infer<typeof visitSchema>;

export interface CountryRef {
  id: string;
  iso2: string;
  iso3: string;
  numeric: string | null;
  name: { en: string; es: string };
  official: string;
  alt: string[];
  continent: string;
  continents: string[];
  subregion: string;
  capital: { name: string; lat: number | null; lng: number | null } | null;
  centroid: [number, number];
  unMember: boolean;
  independent: boolean;
  flag: string;
  area: number;
}

export interface CityRef {
  id: string; // geonames:<id>
  name: string;
  iso2: string;
  admin: string;
  lat: number;
  lng: number;
  population: number;
  isCapital: boolean;
}
