"use client";

import { useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useDatos } from "@/lib/datos";
import { Vacio } from "./ui";

/** Lo que pasa al escanear una etiqueta QR: lleva directo a la ficha del producto, equipo, caja o mueble. */
export function Resolver({ codigo }: { codigo: string }) {
  const { api, cargando } = useDatos();
  const router = useRouter();
  const destino = useMemo(() => {
    const c = codigo.trim();
    const a = api.activo.get(c); if (a) return `/inventario?p=${encodeURIComponent(a.producto)}`;
    const p = api.producto.get(c); if (p) return `/inventario?p=${encodeURIComponent(p.codigo)}`;
    const cj = api.cajas.find((x) => x.codigo === c); const mc = cj && api.mueble.get(cj.mueble_id);
    if (cj && mc) return `/plano/${mc.ambiente}?m=${mc.id}&c=${cj.id}`;
    const m = api.muebles.find((x) => x.codigo === c); if (m) return `/plano/${m.ambiente}?m=${m.id}`;
    return null;
  }, [codigo, api]);
  useEffect(() => { if (!cargando && destino) router.replace(destino); }, [cargando, destino, router]);
  const nada = !cargando && !destino;
  return nada ? <div className="pagina"><Vacio icono="buscar" titulo={`No encontré “${codigo}”`} texto="Puede que la etiqueta sea de algo que ya se dio de baja."><Link className="btn" href="/inventario">Ir al inventario</Link></Vacio></div> : <div className="pagina"><p className="sub">Buscando {codigo}…</p></div>;
}
