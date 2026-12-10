/** Keep the dynamic view and offline preparation on the same imports. */
export const atlasViews = {
  StatsPanel: () => import("@/features/stats/StatsPanel").then((m) => m.StatsPanel),
  PlacesList: () => import("@/features/places/PlacesList").then((m) => m.PlacesList),
  SettingsPanel: () => import("@/features/settings/SettingsPanel").then((m) => m.SettingsPanel),
  TripsPanel: () => import("@/features/trips/TripsPanel").then((m) => m.TripsPanel),
  PassportPanel: () => import("@/features/passport/PassportPanel").then((m) => m.PassportPanel),
  GalleryPanel: () => import("@/features/gallery/GalleryPanel").then((m) => m.GalleryPanel),
  JournalPanel: () => import("@/features/journal/JournalPanel").then((m) => m.JournalPanel),
  MapView: () => import("@/features/map/MapView"),
};

export function preloadAtlasViews() {
  return Promise.all(Object.values(atlasViews).map((load) => load()));
}
