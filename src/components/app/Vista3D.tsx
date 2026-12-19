"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useDatos } from "@/lib/datos";
import type { Datos3D, Escena, MuebleDatos } from "@/lib/motor3d";
import { Icono } from "./iconos";

/** Vista 3D de verdad (WebGL): se puede girar 360°, acercar y tocar cuartos o muebles. */
export function Vista3D({ letra, selId, diseno, onCuarto, onMueble, onMover, respaldo }: { letra?: string; selId?: string | null; diseno?: boolean; onCuarto?: (l: string) => void; onMueble?: (id: string) => void; onMover?: (id: string, x: number, y: number) => void; respaldo?: React.ReactNode }) {
  const { api } = useDatos();
  const caja = useRef<HTMLDivElement>(null);
  const escena = useRef<Escena | null>(null);
  const cb = useRef({ onCuarto, onMueble, onMover });
  useEffect(() => { cb.current = { onCuarto, onMueble, onMover }; });
  const [estado, setEstado] = useState<"cargando" | "listo" | "falla">("cargando");
  const [girando, setGirando] = useState(() => typeof window === "undefined" || !window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  const datos = useMemo<Datos3D>(() => {
    const muebles: MuebleDatos[] = api.muebles.filter((m) => !letra || m.ambiente === letra).map((m) => {
      const filas = api.stockDeMueble.get(m.id) ?? [];
      const items = filas.map((s) => ({ producto: s.producto, nombre: api.producto.get(s.producto)?.nombre ?? s.producto, cant: s.cantidad, nivel: s.nivel, pos: s.posicion }));
      return {
        m, items, unidades: filas.reduce((n, s) => n + s.cantidad, 0),
        alerta: filas.some((s) => { const p = api.producto.get(s.producto); return !!p && api.estado(p) === "agotado"; }),
        cajas: api.cajasDeMueble.get(m.id) ?? [],
        activos: (api.activosDeMueble.get(m.id) ?? []).filter((a) => a.pos_x != null && a.pos_y != null).map((a) => ({ x: a.pos_x!, y: a.pos_y!, nombre: api.producto.get(a.producto)?.nombre ?? a.codigo })),
      };
    });
    const resumen: Datos3D["resumen"] = {};
    for (const a of api.ambientes) resumen[a.letra] = { nombre: a.nombre, unidades: 0, alertas: 0 };
    const prods = new Map<string, Set<string>>();
    for (const s of api.stock) {
      const m = api.mueble.get(s.mueble_id); const r = m && resumen[m.ambiente]; if (!m || !r) continue;
      r.unidades += s.cantidad; (prods.get(m.ambiente) ?? prods.set(m.ambiente, new Set()).get(m.ambiente)!).add(s.producto);
    }
    for (const [l, set] of prods) resumen[l]!.alertas = [...set].filter((c) => { const p = api.producto.get(c); return p && api.estado(p) !== "ok"; }).length;
    return { modo: letra ? "cuarto" : "edificio", letra, muebles, resumen, selId: selId ?? null, diseno: !!diseno };
  }, [api, letra, selId, diseno]);

  const ultimos = useRef(datos);
  useEffect(() => { ultimos.current = datos; escena.current?.actualizar(datos); }, [datos]);

  useEffect(() => {
    let vivo = true;
    const el = caja.current; if (!el) return;
    const prueba = document.createElement("canvas");
    if (!(prueba.getContext("webgl2") || prueba.getContext("webgl"))) { queueMicrotask(() => setEstado("falla")); return; }
    import("@/lib/motor3d").then(({ crearEscena }) => {
      if (!vivo) return;
      try {
        escena.current = crearEscena(el, ultimos.current, { onCuarto: (l) => cb.current.onCuarto?.(l), onMueble: (id) => cb.current.onMueble?.(id), onMover: (id, x, y) => cb.current.onMover?.(id, x, y), onGiro: (si) => setGirando(si) });
        setEstado("listo");
      } catch { setEstado("falla"); }
    }).catch(() => vivo && setEstado("falla"));
    return () => { vivo = false; escena.current?.destruir(); escena.current = null; };
  }, []);

  if (estado === "falla" && respaldo) return <>{respaldo}</>;
  return (
    <div className={`v3d${letra ? " v3d-sala" : ""}`}>
      <div ref={caja} className="v3d-caja" aria-label={letra ? "Cuarto en 3D: arrastra para girar, pellizca o usa la rueda para acercar" : "Edificio en 3D: arrastra para girar, toca un cuarto para entrar"} role="img" />
      {estado === "cargando" && <div className="v3d-cargando"><span />Armando la maqueta…</div>}
      {estado === "falla" && <div className="v3d-cargando">Este equipo no puede mostrar 3D.</div>}
      {estado === "listo" && (
        <div className="v3d-botones">
          <button type="button" className={girando ? "on" : ""} onClick={() => { const g = !girando; setGirando(g); escena.current?.girar(g); }} aria-pressed={girando}><Icono n="girar" s={16} />{girando ? "Girando" : "Girar"}</button>
          <button type="button" onClick={() => { setGirando(false); escena.current?.vista("normal"); }}><Icono n="plano" s={16} />Centrar</button>
          <button type="button" onClick={() => { setGirando(false); escena.current?.vista("arriba"); }}><Icono n="capas" s={16} />Desde arriba</button>
        </div>
      )}
      <p className="v3d-ayuda">Arrastra para girar 360° · rueda o pellizca para acercar · {letra ? "toca un mueble para ver qué guarda" : "toca un cuarto para entrar"}</p>
    </div>
  );
}
