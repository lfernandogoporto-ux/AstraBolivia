"use client";

import { useEffect } from "react";

export function Reintentar() {
  // al volver la señal se abre sola la pantalla que se pidió
  useEffect(() => { const f = () => { if (location.pathname !== "/sin-conexion") location.reload(); }; window.addEventListener("online", f); return () => window.removeEventListener("online", f); }, []);
  return (
    <div className="perdido-acciones">
      <button type="button" onClick={() => location.reload()}>Probar de nuevo</button>
      {/* enlace normal a propósito, no <Link>: sin internet tiene que cargar la copia guardada */}
      <a href="/inicio" className="perdido-sec">Ir al inventario guardado</a>
    </div>
  );
}
