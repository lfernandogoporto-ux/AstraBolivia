"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { useDatos } from "@/lib/datos";
import { Chips, Qr, Vacio } from "./ui";
import { Icono } from "./iconos";

type Clase = "cajas" | "muebles" | "equipos" | "productos";

export function Etiquetas() {
  const { api } = useDatos();
  const sp = useSearchParams();
  const [clase, setClase] = useState<Clase>(sp.get("p") ? "productos" : "cajas");
  const [sel, setSel] = useState<Set<string>>(() => new Set(sp.get("p") ? [sp.get("p")!] : []));
  const origen = useSyncExternalStore(() => () => {}, () => window.location.origin, () => "");

  const filas = useMemo(() => {
    if (clase === "cajas") return api.cajas.map((c) => ({ id: c.codigo, titulo: c.nombre, sub: `${c.codigo} · ${api.lugarTexto(c.mueble_id, c.lado, c.nivel, c.posicion)}` }));
    if (clase === "muebles") return api.muebles.filter((m) => !["silla", "tv", "pizarra"].includes(m.tipo)).map((m) => ({ id: m.codigo ?? m.id, titulo: `${m.codigo}${m.nombre ? ` · ${m.nombre}` : ""}`, sub: api.ambiente.get(m.ambiente)?.nombre ?? "" }));
    if (clase === "equipos") return api.activos.map((a) => ({ id: a.codigo, titulo: api.producto.get(a.producto)?.nombre ?? a.codigo, sub: a.codigo }));
    return api.productos.filter((p) => p.activo).map((p) => ({ id: p.codigo, titulo: p.nombre, sub: p.codigo }));
  }, [api, clase]);

  const tog = (id: string) => setSel((s) => { const x = new Set(s); if (x.has(id)) x.delete(id); else x.add(id); return x; });
  const marcadas = filas.filter((f) => sel.has(f.id));

  if (!api.puede("admin", "directivo", "staff")) return <div className="pagina"><Vacio icono="candado" titulo="Esta pantalla es del staff" /></div>;
  return (
    <div className="pagina">
      <div className="barra-filtros no-imprimir">
        <Chips etiqueta="Qué etiquetar" valor={clase} onCambio={(v) => { setClase(v); setSel(new Set()); }} opciones={[{ v: "cajas", l: "Cajas" }, { v: "muebles", l: "Muebles" }, { v: "equipos", l: "Equipos" }, { v: "productos", l: "Productos" }]} />
        <div className="fila junto">
          <button className="btn sec" onClick={() => setSel(new Set(filas.map((f) => f.id)))}>Marcar todo</button>
          <button className="btn sec" onClick={() => setSel(new Set())}>Quitar</button>
          <button className="btn" disabled={!marcadas.length} onClick={() => window.print()}><Icono n="imprimir" s={18} />Imprimir {marcadas.length || ""}</button>
        </div>
      </div>
      <div className="etq-capa">
        <section className="tarjeta no-imprimir etq-lista"><div className="lista">
          {filas.map((f) => <label key={f.id} className="fila-item" style={{ gridTemplateColumns: "auto 1fr" }}><input type="checkbox" checked={sel.has(f.id)} onChange={() => tog(f.id)} style={{ width: 20, height: 20, accentColor: "var(--orbita)" }} /><div><span className="t">{f.titulo}</span><span className="s">{f.sub}</span></div></label>)}
        </div></section>
        <section className="etq-hoja" aria-label="Vista de las etiquetas">
          {marcadas.length === 0 ? <p className="sub no-imprimir" style={{ padding: 24 }}>Marca lo que quieres etiquetar. Cada etiqueta lleva un QR: al escanearlo con el celular se abre la ficha de esa cosa.</p> : marcadas.map((f) => (
            <div key={f.id} className="etq"><Qr texto={`${origen}/q/${encodeURIComponent(f.id)}`} tam={92} /><div><b>{f.id}</b><span>{f.titulo}</span><small>ASTRA Bolivia</small></div></div>
          ))}
        </section>
      </div>
    </div>
  );
}
