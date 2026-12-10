import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { RegisterSW } from "@/components/RegisterSW";
import { IntlRoot } from "@/components/IntlRoot";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const siteUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000";
const description = "Tu atlas personal del mundo, privado y local: registrá los lugares que conociste, tus viajes y fotos. / Your private, local-first personal world atlas.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  openGraph: { title: "TERRALOG — Personal World Atlas", description, type: "website", siteName: "TERRALOG" },
  twitter: { card: "summary_large_image", title: "TERRALOG — Personal World Atlas", description },
  applicationName: "TERRALOG",
  appleWebApp: { capable: true, title: "TERRALOG", statusBarStyle: "black-translucent" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
  title: "TERRALOG — Personal World Atlas",
  description,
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
