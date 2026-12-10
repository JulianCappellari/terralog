// MapLibre v6 loads its worker from a URL; bundlers don't rewrite it, so we serve it from /public.
import { copyFileSync, mkdirSync } from "node:fs";
mkdirSync("public/vendor/maplibre", { recursive: true });
for (const f of ["maplibre-gl-worker.mjs", "maplibre-gl-shared.mjs"]) copyFileSync(`node_modules/maplibre-gl/dist/${f}`, `public/vendor/maplibre/${f}`);
console.log("maplibre worker copied");
