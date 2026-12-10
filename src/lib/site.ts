export const SITE_NAME = "TERRALOG";
export const SITE_TITLE = "TERRALOG | Atlas personal de viajes";
export const SITE_DESCRIPTION = "Tu atlas personal de viajes. Marcá países en el mapamundi, organizá viajes, guardá fotos y personalizá tu pasaporte digital. Funciona sin conexión.";

export function parseSiteOrigin(value: string | undefined): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if ((url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password) return url.origin;
  } catch { /* Unconfigured deployments can serve the app without publishing canonical URLs. */ }
  return undefined;
}

const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const siteOrigin = parseSiteOrigin(process.env.NEXT_PUBLIC_SITE_URL) ?? parseSiteOrigin(vercelHost && `https://${vercelHost}`);
export const isPreview = process.env.VERCEL_ENV === "preview";
