import type { Metadata } from "next";
import Link from "next/link";
import { FondoEspacio } from "@/components/app/FondoEspacio";
import { Andes } from "@/components/landing/Cielo";
import { Astronauta } from "@/components/landing/Tripulantes";
import "./perdido.css";

export const metadata: Metadata = { title: "No encontrado | ASTRA Inventario" };

export default function NoEncontrado() {
  return (
    <main className="perdido">
      <FondoEspacio fijo="oscuro" sinPlaneta />
      <Andes id="andes-perdido" />
      <Astronauta id="astro-perdido" />
      <h1>Esta página se fue de órbita</h1>
      <p>La dirección está mal escrita o la página ya no existe.</p>
      <Link href="/inicio">Volver al inventario</Link>
    </main>
  );
}
