"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Icono } from "@/components/app/iconos";

// Si una pantalla del sistema se rompe, se ve esto dentro del marco (el menú sigue a mano) en vez de una página de error en blanco.
export default function FallaPantalla({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="pagina">
      <section className="tarjeta falla" role="alert">
        <span className="falla-ico"><Icono n="alerta" s={28} /></span>
        <h2>Esta pantalla tuvo un problema</h2>
        <p className="sub">Lo que ya guardaste está a salvo. Prueba de nuevo; si sigue igual, vuelve al panel y entra otra vez.</p>
        <div className="fila">
          <button type="button" className="btn" onClick={() => retry()}>Probar de nuevo</button>
          <Link className="btn sec" href="/inicio">Ir al panel</Link>
        </div>
      </section>
    </div>
  );
}
