import { AppShell } from "@/components/AppShell";
import { SITE_DESCRIPTION, SITE_NAME, siteOrigin } from "@/lib/site";

export default function Home() {
  const schema = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: SITE_NAME,
    description: SITE_DESCRIPTION,
    applicationCategory: "TravelApplication",
    operatingSystem: "Web",
    inLanguage: ["es", "en"],
    ...(siteOrigin ? { url: siteOrigin, image: `${siteOrigin}/icons/icon-512.png` } : {}),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
      <AppShell />
    </>
  );
}
