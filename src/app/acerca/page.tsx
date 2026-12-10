import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, BookOpen, Compass, MapPin } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { siteOrigin } from "@/lib/site";

const title = "Cómo funciona el atlas de viajes";
const description = "Conocé el mapa de países y ciudades, la bitácora de viajes, el pasaporte personalizable y el acceso sin conexión de TERRALOG.";

export const metadata: Metadata = {
  title, description,
  alternates: siteOrigin ? { canonical: "/acerca" } : undefined,
  openGraph: { title: `${title} | TERRALOG`, description, type: "website", url: siteOrigin ? `${siteOrigin}/acerca` : undefined, locale: "es_AR", siteName: "TERRALOG" },
};

const features = [
  { Icon: MapPin, title: "Los lugares que te importan", text: "Buscá países, ciudades o coordenadas. Marcá lo que visitaste, guardá favoritos y separá los próximos destinos con los filtros del mapa." },
  { Icon: BookOpen, title: "Un sello por país visitado", text: "Tu pasaporte digital resume las visitas que registraste. Cambiá la tinta, la forma, el símbolo y la inscripción de cada sello, y exportalo como SVG." },
  { Icon: Compass, title: "Un atlas que llevás con vos", text: "Prepará el mapa para usarlo sin conexión desde Ajustes. Tus viajes, visitas y fotos se guardan en el navegador y podés hacer una copia de respaldo." },
];

export default function About() {
  return (
    <main className="h-dvh overflow-y-auto bg-[#0b1720] text-[#f5eee2]">
      <div className="mx-auto max-w-4xl px-5 py-6 sm:px-10 sm:py-10">
        <Link href="/" className="inline-flex min-h-11 items-center gap-3 font-semibold tracking-[0.12em]"><BrandMark size={44} />TERRALOG</Link>
        <header className="my-12 max-w-3xl sm:my-20">
          <h1 className="text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">Tu atlas personal de viajes</h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-[#bac9c5]">Guardá tus lugares en un mapamundi, volvé a recorrer tu bitácora y armá el pasaporte de los países que conociste.</p>
          <Link href="/" className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-lg bg-[#80e5ba] px-4 text-sm font-semibold text-[#102e27]">Abrir el atlas <ArrowUpRight className="size-4" aria-hidden /></Link>
        </header>
        <div className="divide-y divide-[#39514f] border-y border-[#39514f]">
          {features.map(({ Icon, title, text }) => (
            <section key={title} className="grid gap-2 py-5 sm:grid-cols-[2rem_1fr]">
              <Icon className="mt-1 size-5 text-[#80e5ba]" aria-hidden />
              <div><h2 className="text-lg font-semibold">{title}</h2><p className="mt-1 max-w-2xl leading-relaxed text-[#bac9c5]">{text}</p></div>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
