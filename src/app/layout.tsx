import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { RegisterSW } from "@/components/RegisterSW";
import { IntlRoot } from "@/components/IntlRoot";
import { isPreview, SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, siteOrigin } from "@/lib/site";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin ?? "http://localhost:3000"),
  alternates: siteOrigin ? { canonical: "/" } : undefined,
  robots: isPreview ? { index: false, follow: false } : undefined,
  openGraph: { title: SITE_TITLE, description: SITE_DESCRIPTION, type: "website", siteName: SITE_NAME, locale: "es_AR", url: siteOrigin },
  twitter: { card: "summary_large_image", title: SITE_TITLE, description: SITE_DESCRIPTION },
  applicationName: SITE_NAME,
  appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: "black-translucent" },
  icons: { icon: [{ url: "/icons/terralog.svg", type: "image/svg+xml" }, { url: "/icons/icon-192.png", type: "image/png", sizes: "192x192" }], apple: "/icons/apple-touch-icon.png" },
  title: { default: SITE_TITLE, template: "%s | TERRALOG" },
  description: SITE_DESCRIPTION,
};
export const viewport: Viewport = { themeColor: "#060b14", viewportFit: "cover", width: "device-width", initialScale: 1 };

// Reads the non-critical theme hint before paint to avoid a flash; data itself lives in IndexedDB.
const themeScript = `try{var t=localStorage.getItem("terralog-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" data-theme="dark" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body className="h-full">
        <IntlRoot>{children}</IntlRoot>
        <RegisterSW />
      </body>
    </html>
  );
}
