"use client";

import { useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useDatos, type Api } from "@/lib/datos";
import { Esqueleto, Vacio } from "./ui";
import { buscar } from "@/lib/buscar";

/** Adónde lleva el código de una etiqueta: la ficha del producto o equipo, la caja o el mueble. */
export function destinoDe(api: Api, codigo: string) {
  const c = codigo.trim().toUpperCase(); // a mano se escribe de cualquier forma: cj-0011
  const a = api.activo.get(c); if (a) return `/inventario?p=${encodeURIComponent(a.producto)}`;
  const p = api.producto.get(c); if (p) return `/inventario?p=${encodeURIComponent(p.codigo)}`;
  const cj = api.cajas.find((x) => x.codigo === c); const mc = cj && api.mueble.get(cj.mueble_id);
  if (cj && mc) return `/plano/${mc.ambiente}?m=${mc.id}&c=${cj.id}`;
  const m = api.muebles.find((x) => x.codigo === c); if (m) return `/plano/${m.ambiente}?m=${m.id}`;
  return null;
}

/** Lo que pasa al escanear una etiqueta QR: lleva directo a la ficha del producto, equipo, caja o mueble. */
export function Resolver({ codigo }: { codigo: string }) {
  const { api, cargando } = useDatos();
  const router = useRouter();
  const destino = useMemo(() => destinoDe(api, codigo), [codigo, api]);
  useEffect(() => { if (!cargando && destino) router.replace(destino); }, [cargando, destino, router]);
  const nada = !cargando && !destino;
  const parecidos = useMemo(() => {
    if (!nada) return [];
    const todo = [
      ...api.productos.filter((p) => p.activo).map((p) => ({ cod: p.codigo, l: p.nombre })), ...api.cajas.map((c) => ({ cod: c.codigo, l: c.nombre })),
      ...api.activos.map((a) => ({ cod: a.codigo, l: api.producto.get(a.producto)?.nombre ?? a.codigo })), ...api.muebles.filter((m) => m.codigo && m.tipo !== "silla").map((m) => ({ cod: m.codigo!, l: m.nombre ?? m.codigo! })),
    ];
    return buscar(todo, codigo, (x) => [x.cod, x.l]).lista.slice(0, 6);
  }, [nada, api, codigo]);
  return nada ? <div className="pagina"><Vacio icono="buscar" titulo={`No encontré “${codigo}”`} texto="Revisa que el código esté bien escrito. También puede ser de algo que ya se dio de baja.">{parecidos.length > 0 && <div className="parecidos-cod"><b>¿Buscabas alguno de estos?</b>{parecidos.map((x) => <Link key={x.cod} className="btn sec chico" href={`/q/${encodeURIComponent(x.cod)}`}>{x.l} · {x.cod}</Link>)}</div>}<Link className="btn" href="/inventario">Ir al inventario</Link></Vacio></div> : <div className="pagina pila" aria-busy="true"><p className="sub">Buscando {codigo}…</p><Esqueleto filas={2} /></div>;
}
