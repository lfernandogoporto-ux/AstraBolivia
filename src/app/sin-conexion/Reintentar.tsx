"use client";

import { useEffect } from "react";
import { destinoSeguro } from "@/lib/rutas";

/** La pantalla que se quería abrir cuando se cortó la señal (la pone el trabajador en "?de="). */
const volver = () => location.replace(destinoSeguro(new URLSearchParams(location.search).get("de"), location.origin));

export function Reintentar() {
  // al volver la señal se abre sola la pantalla que se pidió
  useEffect(() => { window.addEventListener("online", volver); return () => window.removeEventListener("online", volver); }, []);
  return (
    <div className="perdido-acciones">
      <button type="button" onClick={volver}>Probar de nuevo</button>
      {/* enlace normal a propósito, no <Link>: sin internet tiene que cargar la copia guardada */}
      <a href="/inicio" className="perdido-sec">Ir al inventario guardado</a>
    </div>
  );
}
