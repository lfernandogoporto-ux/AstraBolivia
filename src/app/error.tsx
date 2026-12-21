"use client";

import Link from "next/link";
import { useEffect } from "react";
import { FondoEspacio } from "@/components/app/FondoEspacio";
import { Andes } from "@/components/landing/Cielo";
import { Astronauta } from "@/components/landing/Tripulantes";
import "./perdido.css";

// Falla fuera de las pantallas del sistema (la portada, la entrada o el marco mismo): el mismo cielo que "página no encontrada".
export default function Falla({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main className="perdido" role="alert">
      <FondoEspacio fijo="oscuro" sinPlaneta />
      <Andes id="andes-falla" />
      <Astronauta id="astro-falla" />
      <h1>Algo se salió de órbita</h1>
      <p>No se perdió nada de lo que guardaste. Prueba otra vez en un momento.</p>
      <div className="perdido-acciones">
        <button type="button" onClick={() => retry()}>Probar de nuevo</button>
        <Link href="/inicio" className="perdido-sec">Ir al inventario</Link>
      </div>
    </main>
  );
}
