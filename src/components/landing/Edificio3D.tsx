"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icono } from "@/components/app/iconos";
import type { Escena } from "@/lib/motor3d";
import { datosDemo } from "./edificio-demo";

/**
 * El edificio de ASTRA en 3D para la portada: el mismo motor del sistema, con cosas de muestra.
 * El motor se baja recién cuando la sección está por verse, y descansa cuando sale de la pantalla.
 * Si el equipo no puede mostrar 3D, queda `respaldo` (el plano dibujado).
 */
export function Edificio3D({ dentro, onCuarto, respaldo }: { /** Letra del cuarto al que se entró, o null para ver todo. */ dentro: string | null; onCuarto: (letra: string) => void; respaldo: ReactNode }) {
  const caja = useRef<HTMLDivElement>(null);
  const escena = useRef<Escena | null>(null);
  const alCuarto = useRef(onCuarto);
  const actual = useRef(dentro);
  const [estado, setEstado] = useState<"espera" | "listo" | "falla">("espera");
  useEffect(() => { alCuarto.current = onCuarto; }, [onCuarto]);

  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    let vivo = true, pedido = false;
    const puede = () => { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; } };
    if (typeof IntersectionObserver === "undefined" || !puede()) { queueMicrotask(() => vivo && setEstado("falla")); return () => { vivo = false; }; }
    const io = new IntersectionObserver(([e]) => {
      const cerca = !!e?.isIntersecting;
      escena.current?.pausar(!cerca);
      if (!cerca || pedido) return;
      pedido = true;
      import("@/lib/motor3d").then(({ crearEscena }) => {
        if (!vivo) return;
        escena.current = crearEscena(el, datosDemo(actual.current), { onCuarto: (l) => alCuarto.current(l) });
        setEstado("listo");
      }).catch(() => { if (vivo) setEstado("falla"); });
    }, { rootMargin: "320px 0px" });
    io.observe(el);
    return () => { vivo = false; io.disconnect(); escena.current?.destruir(); escena.current = null; };
  }, []);

  useEffect(() => {
    if (actual.current === dentro) return;
    actual.current = dentro;
    escena.current?.actualizar(datosDemo(dentro));
  }, [dentro]);

  if (estado === "falla") return <>{respaldo}</>;
  return (
    <div className="edi3d">
      <div ref={caja} className="v3d-caja" role="img" aria-label="Maqueta 3D del edificio de ASTRA. Para elegir un cuarto usa los botones de abajo." />
      {estado === "listo" && (
        <div className="edi3d-zoom">
          <button type="button" onClick={() => escena.current?.acercar(0.72)} aria-label="Acercar"><Icono n="mas" s={20} /></button>
          <button type="button" onClick={() => escena.current?.acercar(1.38)} aria-label="Alejar"><Icono n="menos" s={20} /></button>
          <button type="button" onClick={() => escena.current?.vista("normal")} aria-label="Centrar la maqueta"><Icono n="girar" s={19} /></button>
        </div>
      )}
      {estado === "espera" && <p className="edi3d-cargando"><span />Armando la maqueta…</p>}
    </div>
  );
}
