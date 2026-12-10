import Dexie, { type EntityTable } from "dexie";
import type { UserPlace, Visit } from "@/domain/types";
import type { Trip } from "@/domain/trips/trips";
import type { MediaMeta } from "@/domain/media/media";

export interface MediaData { id: string; blob: Blob }

export interface Setting { key: string; value: unknown }

/** Local-first store. Schema versions are additive; never edit a shipped version, add a new one. */
export class TerralogDB extends Dexie {
  places!: EntityTable<UserPlace, "id">;
  visits!: EntityTable<Visit, "id">;
  trips!: EntityTable<Trip, "id">;
  media!: EntityTable<MediaMeta, "id">;
  mediaData!: EntityTable<MediaData, "id">;
  settings!: EntityTable<Setting, "key">;

  constructor(name = "terralog") {
    super(name);
    this.version(1).stores({
      places: "id, &entityId, kind, countryIso2, updatedAt",
      visits: "id, placeId, status, updatedAt",
      settings: "key",
    });
    this.version(2).stores({ trips: "id, status, updatedAt" });
    this.version(3).stores({ media: "id, placeId, tripId, visitId, takenAt, createdAt, favorite", mediaData: "id" });
  }
}

let instance: TerralogDB | null = null;
export const getDb = (): TerralogDB => (instance ??= new TerralogDB());
export function __setDbForTests(db: TerralogDB | null) { instance = db; }
