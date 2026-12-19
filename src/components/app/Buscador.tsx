"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useDatos } from "@/lib/datos";
import { buscar, camposProducto } from "@/lib/buscar";
import { Parecido } from "./Elegir";
import { Icono } from "./iconos";
import { IconoProducto, CajaIso } from "./iconos";
import { Avatar, Insignia } from "./ui";
import { ROLES } from "@/lib/tipos";

interface Resultado { clave: string; titulo: string; sub: string; ir: string; icono: React.ReactNode; der?: React.ReactNode; grupo: string }

export function Buscador({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const { api } = useDatos();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => { const t = setTimeout(() => ref.current?.focus(), 30); return () => clearTimeout(t); }, []);
  useEffect(() => {
    if (!abierto) return;
    const f = (e: KeyboardEvent) => { if (e.key === "Escape") onCerrar(); };
    document.addEventListener("keydown", f);
    return () => document.removeEventListener("keydown", f);
  }, [abierto, onCerrar]);

  const { resultados, parecido } = useMemo<{ resultados: Resultado[]; parecido: boolean }>(() => {
    if (!q.trim()) return { resultados: [], parecido: false };
    const prods = buscar(api.productos.filter((p) => p.activo), q, (p) => camposProducto(api, p));
    const cajas = buscar(api.cajas, q, (c) => [c.nombre, `${c.codigo} ${c.tipo}`]);
    const equipos = buscar(api.activos.filter((a) => api.producto.has(a.producto)), q, (a) => [`${a.codigo} ${api.producto.get(a.producto)!.nombre}`, a.notas]);
    const muebles = buscar(api.muebles.filter((m) => m.tipo !== "silla"), q, (m) => [`${m.codigo ?? ""} ${m.nombre ?? ""}`, api.ambiente.get(m.ambiente)?.nombre]);
    const gente = buscar(api.personas.filter((p) => p.activo), q, (p) => [p.nombre, p.codigo]);
    // si algo calza bien en un grupo, no se muestran los parecidos de los otros
    const hayBien = [prods, cajas, equipos, muebles, gente].some((r) => r.lista.length > 0 && !r.parecido);
    const de = <T,>(r: { lista: T[]; parecido: boolean }, n: number) => (hayBien && r.parecido ? [] : r.lista.slice(0, hayBien ? n : 6));
    const out: Resultado[] = [];
    for (const p of de(prods, 14)) {
      const filas = api.stockDeProducto.get(p.codigo) ?? [];
      const act = api.activosDeProducto.get(p.codigo) ?? [];
      const donde = p.tipo_bien === "activo"
        ? act[0] ? api.lugarTexto(act[0].mueble_id) : "Sin lugar"
        : filas[0] ? api.lugarTexto(filas[0].mueble_id, filas[0].lado, filas[0].nivel, filas[0].posicion, filas[0].caja_id) : "Sin lugar en el plano";
      const mas = (p.tipo_bien === "activo" ? act.length : filas.length) - 1;
      const n = api.enCasa(p), est = api.estado(p);
      out.push({
        clave: "p" + p.codigo, grupo: "Material y equipos", titulo: p.nombre, sub: `${donde}${mas > 0 ? ` · y ${mas} lugar${mas > 1 ? "es" : ""} más` : ""}`,
        ir: `/inventario?p=${encodeURIComponent(p.codigo)}`, icono: <IconoProducto p={p} tam={38} />,
        der: <span className="der"><b className="cifra">{n}</b>{est !== "ok" && <Insignia tono={est === "agotado" ? "alerta" : "aviso"}>{est === "agotado" ? "Agotado" : "Poco"}</Insignia>}</span>,
      });
    }
    for (const c of de(cajas, 8)) {
      const m = api.mueble.get(c.mueble_id);
      out.push({
        clave: "c" + c.id, grupo: "Cajas", titulo: c.nombre, sub: c.fuera_desde ? `Afuera con ${c.fuera_con}` : api.lugarTexto(c.mueble_id, c.lado, c.nivel, c.posicion),
        ir: m ? `/plano/${m.ambiente}?m=${m.id}&c=${c.id}` : "/plano", icono: <CajaIso color={c.color} tipo={c.tipo} tam={38} fuera={!!c.fuera_desde} />,
        der: c.fuera_desde ? <Insignia tono="aviso">Afuera</Insignia> : undefined,
      });
    }
    for (const a of de(equipos, 8)) {
      const p = api.producto.get(a.producto)!, pr = api.prestadoActivo.get(a.codigo);
      out.push({
        clave: "a" + a.codigo, grupo: "Equipos", titulo: `${p.nombre} · ${a.codigo}`, sub: pr ? `Lo tiene ${pr.prestamo.quien}` : api.lugarTexto(a.mueble_id),
        ir: `/inventario?p=${encodeURIComponent(p.codigo)}`, icono: <IconoProducto p={p} tam={38} />, der: pr ? <Insignia tono={pr.atrasado ? "alerta" : "info"}>{pr.atrasado ? "Atrasado" : "Prestado"}</Insignia> : undefined,
      });
    }
    for (const m of de(muebles, 8)) {
      out.push({ clave: "m" + m.id, grupo: "Lugares", titulo: `${m.codigo ?? m.tipo}${m.nombre ? ` · ${m.nombre}` : ""}`, sub: api.ambiente.get(m.ambiente)?.nombre ?? m.ambiente, ir: `/plano/${m.ambiente}?m=${m.id}`, icono: <span className="buscar-ico"><Icono n="plano" s={20} /></span> });
    }
    for (const p of de(gente, 8)) {
      const tiene = api.abiertos.filter((v) => v.persona?.id === p.id || v.prestamo.quien === p.nombre);
      const ve = api.puede("admin", "directivo", "staff"); // los demás no ven los préstamos de otros
      out.push({ clave: "u" + p.id, grupo: "Personas", titulo: p.nombre, sub: !ve ? ROLES[p.rol] : tiene.length ? `Tiene ${tiene.length} préstamo${tiene.length > 1 ? "s" : ""}` : "Sin préstamos", ir: ve ? `/prestamos?q=${encodeURIComponent(p.nombre)}` : "/inicio", icono: <Avatar nombre={p.nombre} tam={38} /> });
    }
    return { resultados: out, parecido: !hayBien && out.length > 0 };
  }, [q, api]);

  if (!abierto) return null;

  const ir = (r: Resultado) => { onCerrar(); router.push(r.ir); };
  return (
    <div className="hoja-fondo buscar-fondo" onMouseDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
      <div className="buscar" role="dialog" aria-modal="true" aria-label="Buscar">
        <div className="buscar-campo">
          <Icono n="buscar" s={22} />
          <input ref={ref} type="search" value={q} onChange={(e) => { setQ(e.target.value); setSel(0); }} placeholder="Busca un material, una caja, un equipo o una persona…" aria-label="Buscar"
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(resultados.length - 1, s + 1)); }
              if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
              if (e.key === "Enter" && resultados[sel]) ir(resultados[sel]!);
            }} />
          <button className="btn-icono" onClick={onCerrar} aria-label="Cerrar"><Icono n="cerrar" /></button>
        </div>
        <div className="buscar-lista">
          {q.trim() === "" && <div className="buscar-ayuda"><b>¿Dónde está…?</b><p>Escribe lo que buscas y verás en qué cuarto, mueble y nivel está. Sirve el nombre, el código, la categoría o el cuarto. Si lo escribes mal, también lo busco.</p></div>}
          {q.trim() !== "" && resultados.length === 0 && <div className="buscar-ayuda"><b>No encontré nada con “{q}”.</b><p>Prueba con menos letras o con el código (por ejemplo MOB-MES).</p></div>}
          <Parecido q={q} hay={parecido} />
          {resultados.map((r, i) => {
            const cab = r.grupo !== resultados[i - 1]?.grupo ? r.grupo : null;
            return (
              <div key={r.clave}>
                {cab && <div className="buscar-grupo">{cab}</div>}
                <button type="button" className={`buscar-item${i === sel ? " on" : ""}`} onMouseEnter={() => setSel(i)} onClick={() => ir(r)}>
                  {r.icono}<span className="textos"><span className="t">{r.titulo}</span><span className="s">{r.sub}</span></span>{r.der}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
