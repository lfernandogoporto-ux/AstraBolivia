"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { useDatos } from "@/lib/datos";
import { Qr, Vacio } from "./ui";
import { Filtro } from "./Filtro";
import { Icono } from "./iconos";
import { HOJA, pdfEtiquetas, type TamEtiqueta } from "@/lib/pdf";
import { hoyISO } from "@/lib/util";
import { buscar } from "@/lib/buscar";
import { Parecido } from "./Elegir";

type Clase = "cajas" | "muebles" | "equipos" | "productos";
type Vista = "todo" | Clase;
const CLASES: Clase[] = ["cajas", "muebles", "equipos", "productos"];
const NOMBRE: Record<Clase, [string, string]> = { cajas: ["caja", "Cajas"], muebles: ["mueble", "Muebles"], equipos: ["equipo", "Equipos"], productos: ["producto", "Productos"] };
type Fila = { clave: string; clase: Clase; id: string; titulo: string; sub: string; lugar: string };

export function Etiquetas() {
  const { api } = useDatos();
  const sp = useSearchParams();
  const pedido = sp.get("p");
  const [vista, setVista] = useState<Vista>(pedido ? "productos" : "todo");
  const [sel, setSel] = useState<Set<string>>(() => new Set(pedido ? [`productos:${pedido}`] : []));
  const [q, setQ] = useState("");
  const origen = useSyncExternalStore(() => () => {}, () => window.location.origin, () => "");
  const [tam, setTam] = useState<TamEtiqueta>("chica");
  const [armando, setArmando] = useState(false);
  const [error, setError] = useState("");

  // Todo lo que se puede etiquetar, en un solo listado: lo marcado no se pierde al cambiar de grupo.
  const todas = useMemo<Fila[]>(() => {
    const f = (clase: Clase, id: string, titulo: string, sub: string, lugar: string): Fila => ({ clave: `${clase}:${id}`, clase, id, titulo, sub, lugar });
    return [
      ...api.cajas.map((c) => { const lugar = api.lugarTexto(c.mueble_id, c.lado, c.nivel, c.posicion); return f("cajas", c.codigo, c.nombre, `${c.codigo} · ${lugar}`, lugar); }),
      ...api.muebles.filter((m) => !["silla", "tv", "pizarra"].includes(m.tipo)).map((m) => { const amb = api.ambiente.get(m.ambiente)?.nombre ?? ""; return f("muebles", m.codigo ?? m.id, m.nombre || m.codigo || "", `${m.codigo ?? ""} · ${amb}`, amb); }),
      ...api.activos.map((a) => f("equipos", a.codigo, api.producto.get(a.producto)?.nombre ?? a.codigo, a.codigo, `Modelo ${a.producto}`)),
      ...api.productos.filter((p) => p.activo).map((p) => f("productos", p.codigo, p.nombre, p.codigo, p.especificacion ?? "")),
    ];
  }, [api]);

  const { lista: encontradas, parecido } = useMemo(() => buscar(todas, q, (x) => [x.titulo, x.sub, x.lugar]), [todas, q]);
  const visibles = useMemo(() => encontradas.filter((x) => vista === "todo" || x.clase === vista), [encontradas, vista]);
  const marcadas = todas.filter((x) => sel.has(x.clave));
  const cuenta = (c: Clase) => marcadas.filter((x) => x.clase === c).length;
  const visiblesMarcadas = visibles.filter((x) => sel.has(x.clave)).length;
  const hojas = Math.ceil(marcadas.length / (HOJA[tam].cols * HOJA[tam].filas));
  const resumen = CLASES.filter((c) => cuenta(c)).map((c) => { const n = cuenta(c); return `${n} ${n === 1 ? NOMBRE[c][0] : NOMBRE[c][1].toLowerCase()}`; }).join(", ");

  const tog = (k: string) => setSel((s) => { const x = new Set(s); if (x.has(k)) x.delete(k); else x.add(k); return x; });
  const marcarVisibles = () => setSel((s) => { const x = new Set(s); const todos = visibles.every((v) => x.has(v.clave)); visibles.forEach((v) => (todos ? x.delete(v.clave) : x.add(v.clave))); return x; });
  const urlDe = (id: string) => `${origen}/q/${encodeURIComponent(id)}`;
  const bajarPdf = async () => {
    setArmando(true); setError("");
    try {
      const grupos = CLASES.filter((c) => cuenta(c));
      const nombre = grupos.length === 1 ? grupos[0]! : "todo";
      await pdfEtiquetas(marcadas.map((f) => ({ codigo: f.id, titulo: f.titulo, lugar: f.lugar, url: urlDe(f.id) })), tam, `etiquetas-astra-${nombre}-${hoyISO()}.pdf`, `Etiquetas ASTRA · ${resumen}`);
    } catch { setError("No se pudo armar el PDF. Prueba de nuevo."); }
    setArmando(false);
  };
  const grupos = CLASES.map((c) => ({ c, filas: visibles.filter((x) => x.clase === c) })).filter((g) => g.filas.length);

  if (!api.puede("admin", "directivo", "staff")) return <div className="pagina"><Vacio icono="candado" titulo="Esta pantalla es del staff" /></div>;
  return (
    <div className="pagina">
      <div className="barra-filtros no-imprimir">
        <div className="filtro-par">
          <Filtro rotulo="Mostrar" todas="Todo" valor={vista === "todo" ? "" : vista} onCambio={(v) => setVista(v || "todo")} opciones={CLASES.map((c) => ({ v: c, l: NOMBRE[c][1], ayuda: cuenta(c) ? `${cuenta(c)} ${cuenta(c) === 1 ? "marcada" : "marcadas"}` : undefined, n: encontradas.filter((x) => x.clase === c).length }))} />
          <Filtro rotulo="Tamaño" valor={tam} onCambio={(v) => { if (v) setTam(v); }} opciones={[{ v: "chica", l: "Chicas", ayuda: HOJA.chica.texto }, { v: "grande", l: "Grandes", ayuda: HOJA.grande.texto }]} />
        </div>
        <div className="campo-buscar"><Icono n="buscar" s={18} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre o código" aria-label="Buscar qué etiquetar" /></div>
        <div className="fila junto">
          <button className="btn sec" disabled={!visibles.length} onClick={marcarVisibles}>{visibles.length && visiblesMarcadas === visibles.length ? "Desmarcar estos" : `Marcar ${vista === "todo" && !q.trim() ? "todo" : "estos"} (${visibles.length})`}</button>
          <button className="btn sec" disabled={!marcadas.length} onClick={() => setSel(new Set())}>Quitar todo</button>
          <button className="btn sec" disabled={!marcadas.length} onClick={() => window.print()}><Icono n="imprimir" s={18} />Imprimir</button>
          <button className="btn" disabled={!marcadas.length || armando} onClick={bajarPdf}><Icono n="descargar" s={18} />{armando ? "Armando PDF…" : `Descargar PDF${marcadas.length ? ` (${marcadas.length})` : ""}`}</button>
        </div>
      </div>
      {error && <p role="alert" className="sub no-imprimir" style={{ color: "var(--senal-txt)", margin: "0 0 12px" }}>{error}</p>}
      {marcadas.length > 0 && <p className="etq-resumen no-imprimir" aria-live="polite"><b>{marcadas.length} etiquetas</b> · {resumen} · {hojas === 1 ? "1 hoja" : `${hojas} hojas`}</p>}
      <div className="etq-capa">
        <section className="tarjeta no-imprimir etq-lista">
          <Parecido q={q} hay={parecido} />
          {grupos.length === 0 && <p className="sub" style={{ padding: 16 }}>{q.trim() ? `No encontré «${q.trim()}»${vista === "todo" ? "" : ` en ${NOMBRE[vista][1].toLowerCase()}`}.` : "Todavía no hay nada de esto para etiquetar."}</p>}
          {grupos.map((g) => (
            <div key={g.c} className="etq-grupo">
              {grupos.length > 1 && <h3>{NOMBRE[g.c][1]} <small>{g.filas.length}</small></h3>}
              <div className="lista">
                {g.filas.map((f) => <label key={f.clave} className="fila-item" style={{ gridTemplateColumns: "auto 1fr" }}><input type="checkbox" checked={sel.has(f.clave)} onChange={() => tog(f.clave)} style={{ width: 20, height: 20, accentColor: "var(--orbita)" }} /><div><span className="t">{f.titulo}</span><span className="s">{f.sub}</span></div></label>)}
              </div>
            </div>
          ))}
        </section>
        <section className={`etq-hoja${tam === "grande" ? " grande" : ""}`} aria-label="Vista de las etiquetas">
          {marcadas.length === 0 ? <p className="sub no-imprimir" style={{ padding: 24 }}>Marca lo que quieres etiquetar. Cada etiqueta lleva un QR: al escanearlo con el celular se abre la ficha de esa cosa.</p> : marcadas.map((f) => (
            <div key={f.clave} className="etq"><Qr texto={urlDe(f.id)} tam={tam === "grande" ? 120 : 92} /><div><small className="etq-marca">ASTRA Bolivia</small><b>{f.id}</b><span>{f.titulo}</span>{f.lugar && <small>{f.lugar}</small>}</div></div>
          ))}
        </section>
      </div>
    </div>
  );
}
