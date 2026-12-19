"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useDatos } from "@/lib/datos";
import { AX, CUARTOS_GEO, iso, isoTxt, ladosCuarto, poligonoPlano, type CuartoGeo } from "@/lib/plano";
import { plural } from "@/lib/util";
import { Icono } from "./iconos";
import { Avatar, Insignia } from "./ui";
import { Vista3D } from "./Vista3D";

const GROSOR = 3;      // grosor de la base del edificio
const PARED = 3.6;     // alto de las paredes del fondo
// Un color suave por cuarto para que se reconozcan de un vistazo.
const TINTE: Record<string, string> = { D: "#fff3dd", M: "#e3eeff", K: "#ffeede", O: "#eef1fb", A: "#efeafc", C: "#f3ece1", Q: "#e0f5ee", G: "#f5e8f1", R: "#fdf0e0", P: "#e6f2fb" };

export function PlanoApp() {
  const { api } = useDatos();
  const router = useRouter();
  const [hover, setHover] = useState<string | null>(null);

  const resumen = useMemo(() => {
    const out = new Map<string, { muebles: number; unidades: number; alertas: number; cajasFuera: number; productos: number }>();
    for (const a of api.ambientes) out.set(a.letra, { muebles: 0, unidades: 0, alertas: 0, cajasFuera: 0, productos: 0 });
    const prods = new Map<string, Set<string>>();
    for (const m of api.muebles) { const r = out.get(m.ambiente); if (r && m.tipo !== "silla" && m.tipo !== "tv") r.muebles++; }
    for (const s of api.stock) {
      const m = api.mueble.get(s.mueble_id); const r = m && out.get(m.ambiente);
      if (!r || !m) continue;
      r.unidades += s.cantidad;
      (prods.get(m.ambiente) ?? prods.set(m.ambiente, new Set()).get(m.ambiente)!).add(s.producto);
    }
    for (const [l, set] of prods) { const r = out.get(l)!; r.productos = set.size; r.alertas = [...set].filter((c) => { const p = api.producto.get(c); return p && api.estado(p) !== "ok"; }).length; }
    for (const c of api.cajasAfuera) { const m = api.mueble.get(c.mueble_id); const r = m && out.get(m.ambiente); if (r) r.cajasFuera++; }
    return out;
  }, [api]);

  // Los cuartos de atrás se dibujan primero para que los de adelante los tapen.
  const orden = useMemo(() => {
    return CUARTOS_GEO.map((g, i) => ({ g, i, poly: poligonoPlano(g) }))
      // el patio es suelo: va primero, y después los cuartos de atrás hacia adelante
      .map((o) => ({ ...o, prof: o.poly.reduce((s, p) => s + p[0] + p[1], 0) / o.poly.length - (o.g.patio ? 1e4 : 0) }))
      .sort((a, b) => a.prof - b.prof);
  }, []);

  const responsables = (letra: string) => api.cuartos.filter((c) => c.ambiente === letra && c.cargo === "responsable").map((c) => api.persona.get(c.persona_id)).filter(Boolean);
  const ir = (g: CuartoGeo) => { if (!g.sinInventario && g.letra) router.push(`/plano/${g.letra}`); };

  const W = 100 * AX, H = 100, B = 4;
  const base = [iso(-B, -B, -GROSOR), iso(W + B, -B, -GROSOR), iso(W + B, H + B, -GROSOR), iso(-B, H + B, -GROSOR)];
  const baseArriba = [iso(-B, -B), iso(W + B, -B), iso(W + B, H + B), iso(-B, H + B)];

  const todos = [...base, ...baseArriba, iso(-B, -B, PARED), iso(W + B, -B, PARED)];
  const minX = Math.min(...todos.map((p) => p[0])), maxX = Math.max(...todos.map((p) => p[0])), minY = Math.min(...todos.map((p) => p[1])), maxY = Math.max(...todos.map((p) => p[1])) + 6;

  return (
    <div className="pagina">
      <div className="rejilla-plano">
        <section className="tarjeta plano-tarjeta" aria-label="Plano del edificio">
          <Vista3D onCuarto={(l) => router.push(`/plano/${l}`)} respaldo={<svg viewBox={`${minX - 4} ${minY - 4} ${maxX - minX + 8} ${maxY - minY + 8}`} className="plano-edificio" role="group" aria-label="Cuartos de ASTRA, vista en 3D">
            <defs>
              <pattern id="rayas" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3" height="3" fill="#eceff7" /><path d="M0 0v3" stroke="#dde2ef" strokeWidth=".8" /></pattern>
              <linearGradient id="piso-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#eef2fb" /></linearGradient>
              <linearGradient id="piso-h" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f2f6ff" /><stop offset="1" stopColor="#d9e5ff" /></linearGradient>
              <filter id="sombra-base" x="-10%" y="-10%" width="120%" height="140%"><feGaussianBlur stdDeviation="3.2" /></filter>
            </defs>

            {/* sombra y base de la maqueta */}
            <polygon points={isoTxt(base.map(([x, y]) => [x + 3, y + 7] as [number, number]))} fill="#0b1f4b" opacity=".22" filter="url(#sombra-base)" />
            <polygon points={isoTxt([baseArriba[3]!, baseArriba[2]!, base[2]!, base[3]!])} fill="#aab7d6" />
            <polygon points={isoTxt([baseArriba[2]!, baseArriba[1]!, base[1]!, base[2]!])} fill="#8c9bc0" />
            <polygon points={isoTxt(baseArriba)} fill="#dfe6f4" stroke="#c4cde3" strokeWidth=".3" />

            {orden.map(({ g, i, poly }) => {
              const r = g.letra ? resumen.get(g.letra) : undefined;
              const activo = hover === g.letra && !!g.letra;
              const lados = ladosCuarto(poly);
              const alto = g.patio ? 0 : g.sinInventario ? 2 : PARED;
              return (
                <g key={i} className={`cuarto-g${g.sinInventario ? " muerto" : ""}${g.patio ? " patio" : ""}${activo ? " hover" : ""}`} onMouseEnter={() => g.letra && setHover(g.letra)} onMouseLeave={() => setHover(null)}
                  onClick={() => ir(g)} role={g.sinInventario ? undefined : "link"} tabIndex={g.sinInventario ? undefined : 0} aria-label={g.sinInventario ? g.nombre : `${g.nombre}, ${r ? plural(r.productos, "producto", "productos") : ""}`}
                  onKeyDown={(e) => { if (e.key === "Enter") ir(g); }}>
                  <g className="cuarto-cuerpo">
                    {/* paredes del fondo */}
                    {alto > 0 && lados.filter((l) => l.mira < 0).map((l, k) => (
                      <polygon key={`p${k}`} className="pared" points={isoTxt([iso(...l.a, 0), iso(...l.b, 0), iso(...l.b, alto), iso(...l.a, alto)])} fill={Math.abs(l.b[0] - l.a[0]) > Math.abs(l.b[1] - l.a[1]) ? "#e1e8f6" : "#cfd9ee"} />
                    ))}
                    {/* lo grueso del piso hacia el frente */}
                    {!g.patio && lados.filter((l) => l.mira > 0).map((l, k) => (
                      <polygon key={`f${k}`} className="canto" points={isoTxt([iso(...l.a, 0), iso(...l.b, 0), iso(...l.b, -1.4), iso(...l.a, -1.4)])} fill={Math.abs(l.b[0] - l.a[0]) > Math.abs(l.b[1] - l.a[1]) ? "#9fb0d6" : "#8696c0"} />
                    ))}
                    <polygon points={isoTxt(poly.map(([x, y]) => iso(x, y, 0)))} className="cuarto-piso" fill={g.patio ? "#e4f0dc" : g.sinInventario ? "url(#rayas)" : TINTE[g.letra] ?? "#f7f9ff"} />
                    {/* cantos de las paredes del fondo (línea de arriba) */}
                    {alto > 0 && lados.filter((l) => l.mira < 0).map((l, k) => <polyline key={`c${k}`} className="pared-borde" points={isoTxt([iso(...l.a, alto), iso(...l.b, alto)])} />)}
                  </g>
                </g>
              );
            })}

            {/* los rótulos van al final para que ninguna pared los tape */}
            <g className="rotulos" pointerEvents="none">
              {orden.map(({ g, i, poly }) => {
                const r = g.letra ? resumen.get(g.letra) : undefined;
                const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
                const [lx, ly] = iso(cx, cy, 0);
                const hay = Math.min(g.w * AX, g.h) >= 14;
                const sube = hover === g.letra && !!g.letra && !g.sinInventario ? -1.8 : 0;
                return (
                  <g key={i} style={{ transform: `translateY(${sube}px)` }} className={`rotulo-g${g.sinInventario ? " muerto" : ""}${g.patio ? " patio" : ""}`}>
                    {hay && <text x={lx} y={ly - (r ? 0.8 : 0)} textAnchor="middle" className="cuarto-nombre">{g.nombre}</text>}
                    {r && g.letra && hay && <text x={lx} y={ly + 4.6} textAnchor="middle" className="cuarto-sub">{r.unidades} cosas</text>}
                    {g.letra && (() => { const [bx, by] = iso(poly[0]![0] + 2.4, poly[0]![1] + 2.4, 0); return <g transform={`translate(${bx - 2.8}, ${by - 1.6})`}><rect width="6" height="6" rx="1.6" className="cuarto-letra-caja" /><text x="3" y="4.4" textAnchor="middle" className="cuarto-letra">{g.letra}</text></g>; })()}
                    {r && r.alertas > 0 && (() => { const [ax, ay] = iso(Math.max(...poly.map((p) => p[0])) - 3, poly[0]![1] + 3, 0); return <g transform={`translate(${ax}, ${ay})`}><circle r="3" className="cuarto-alerta" /><text y="1.1" textAnchor="middle" className="cuarto-alerta-n">{r.alertas}</text></g>; })()}
                  </g>
                );
              })}
            </g>
          </svg>} />
          <p className="sub plano-pie"><Icono n="info" s={15} /> Toca un cuarto para ver sus estantes y mesas. El número rojo es cuántos productos de ese cuarto están bajos o agotados.</p>
        </section>

        <section className="pila" aria-label="Cuartos">
          {api.ambientes.filter((a) => a.activo).map((a) => {
            const r = resumen.get(a.letra); const resp = responsables(a.letra);
            return (
              <Link key={a.letra} href={`/plano/${a.letra}`} className="cuarto-fila" onMouseEnter={() => setHover(a.letra)} onMouseLeave={() => setHover(null)}>
                <span className="cuarto-ficha">{a.letra}</span>
                <div className="textos"><b>{a.nombre}</b><small>{r ? `${plural(r.unidades, "cosa", "cosas")} · ${plural(r.muebles, "mueble", "muebles")}` : ""}</small></div>
                <div className="fila junto" style={{ gap: 6 }}>
                  {r && r.cajasFuera > 0 && <Insignia tono="aviso">{plural(r.cajasFuera, "caja afuera", "cajas afuera")}</Insignia>}
                  {r && r.alertas > 0 && <Insignia tono="alerta" icono="alerta">{r.alertas}</Insignia>}
                  {resp.slice(0, 2).map((p) => p && <Avatar key={p.id} nombre={p.nombre} tam={28} />)}
                </div>
                <Icono n="der" s={18} />
              </Link>
            );
          })}
        </section>
      </div>
    </div>
  );
}
