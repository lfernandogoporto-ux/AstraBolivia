import type { Metadata } from "next";
import Image from "next/image";
import { FondoEspacio } from "@/components/app/FondoEspacio";
import { Andes } from "@/components/landing/Cielo";
import { Astronauta } from "@/components/landing/Tripulantes";
import { FormClave } from "./FormClave";
import "./clave.css";

export const metadata: Metadata = { title: "Nueva contraseña | ASTRA Inventario" };

export default async function Pagina({ searchParams }: PageProps<"/cuenta/clave">) {
  const { primera } = await searchParams;
  return (
    <main className="pag-clave">
      <FondoEspacio fijo="oscuro" sinPlaneta />
      <Andes id="andes-clave" />
      <div className="clave-caja">
        <Astronauta id="astro-clave" className="clave-astro" />
        <Image src="/logo-astra.webp" alt="ASTRA" width={44} height={47} priority />
        <FormClave primera={primera === "1"} />
      </div>
    </main>
  );
}
