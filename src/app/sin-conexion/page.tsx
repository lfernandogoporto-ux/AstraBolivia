import type { Metadata } from "next";
import { FondoEspacio } from "@/components/app/FondoEspacio";
import { Andes } from "@/components/landing/Cielo";
import { Astronauta } from "@/components/landing/Tripulantes";
import { Reintentar } from "./Reintentar";
import "../perdido.css";

export const metadata: Metadata = { title: "Sin conexión | ASTRA Inventario" };

/** Se guarda en el aparato al preparar la app y sale cuando no hay internet y esa pantalla no está guardada. */
export default function SinConexion() {
  return (
    <main className="perdido">
      <FondoEspacio fijo="oscuro" sinPlaneta />
      <Andes id="andes-sin" />
      <Astronauta id="astro-sin" />
      <h1>Se cortó la señal con la base</h1>
      <p>Esta pantalla necesita internet. Lo que ya abriste en este aparato sí funciona sin conexión.</p>
      <Reintentar />
    </main>
  );
}
