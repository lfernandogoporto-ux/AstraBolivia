"use client";

import { useEffect } from "react";
import { destinoSeguro } from "@/lib/rutas";

/** La pantalla que se quería abrir cuando se cortó la señal (la pone el trabajador en "?de="). */
const volver = () => location.replace(destinoSeguro(new URLSearchParams(location.search).get("de"), location.origin));

export function Reintentar() {
  // al volver la señal se abre sola la pantalla que se pidió
  // (el navegador a veces lo anuncia sin ser cierto: se confirma, y nunca se interrumpe a quien ya tocó otro enlace)
  useEffect(() => {
    let espera: ReturnType<typeof setTimeout> | undefined, saliendo = false;
    const llego = () => { clearTimeout(espera); espera = setTimeout(() => { if (navigator.onLine && !saliendo) volver(); }, 700); };
    const sale = () => { saliendo = true; clearTimeout(espera); };
    window.addEventListener("online", llego); window.addEventListener("beforeunload", sale); window.addEventListener("pagehide", sale);
    return () => { clearTimeout(espera); window.removeEventListener("online", llego); window.removeEventListener("beforeunload", sale); window.removeEventListener("pagehide", sale); };
  }, []);
  return (
    <div className="perdido-acciones">
      <button type="button" onClick={volver}>Probar de nuevo</button>
      {/* enlace normal a propósito, no <Link>: sin internet tiene que cargar la copia guardada */}
      <a href="/inicio" className="perdido-sec">Ir al inventario guardado</a>
    </div>
  );
}
