"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useDatos } from "@/lib/datos";
import { BotonInstalar } from "./Instalar";
import { actualizar, llamar, explicar } from "@/lib/acciones";
import { csv, descargar, diasEntre, fechaCorta, hoyISO, leerCsv, plano, plural } from "@/lib/util";
import type { TipoBien } from "@/lib/tipos";
import { Icono } from "./iconos";
import { IconoProducto } from "./iconos";
import { Insignia, Mantener, Vacio, useAviso } from "./ui";
import { SelectorLugar, lugarVacio, type Lugar } from "./Operar";
import { createClient } from "@/lib/supabase/client";
import { Elegir } from "./Elegir";

const norm = (t: string) => plano(t).replace(/[^a-z0-9]+/g, " ").trim();
const TIPOS: Record<string, TipoBien> = { consumible: "consumible", reutilizable: "reutilizable", activo: "activo", "activo fijo": "activo", equipo: "activo" };

export function Ajustes() {
  const { api } = useDatos();
  if (!api.puede("admin", "directivo", "staff")) return <div className="pagina"><Vacio icono="candado" titulo="Esta pantalla es del staff" /></div>;
  return (
    <div className="pagina" style={{ maxWidth: 980 }}>
      <Importar />
      <Mantenimiento />
      <Copias />
      <Cuenta />
    </div>
  );
}

// ---------- importar desde el Excel de ASTRA ----------
interface Fila { codigo: string; nombre: string; especificacion: string; subcategoria: string; tipo_bien: TipoBien; unidad: string; stock_minimo: number; cantidad: number; error?: string; nuevo: boolean }

function Importar() {
  const { api, recargar } = useDatos();
  const aviso = useAviso();
  const [filas, setFilas] = useState<Fila[] | null>(null);
  const [nombre, setNombre] = useState("");
  const [lugar, setLugar] = useState<Lugar>(lugarVacio("D"));
  const [avance, setAvance] = useState<number | null>(null);
  const subs = useMemo(() => new Set(api.subcategorias.map((s) => s.codigo)), [api.subcategorias]);

  const leer = async (f?: File) => {
    if (!f) return;
    const filas = leerCsv(await f.text());
    if (filas.length < 2) return aviso("El archivo está vacío.", { tono: "error" });
    const cab = filas[0]!.map(norm);
    const col = (...c: string[]) => cab.findIndex((h) => c.some((x) => h === x || h.startsWith(x)));
    const iN = col("nombre", "producto"), iE = col("especificacion", "detalle", "descripcion"), iS = col("subcategoria"), iT = col("tipo de bien", "tipo"), iU = col("unidad"), iM = col("stock minimo", "minimo"), iC = col("cantidad", "stock actual", "existencia"), iK = col("codigo");
    if (iN < 0) return aviso("No encontré la columna “Nombre”. Exporta la hoja PRODUCTOS como CSV con sus encabezados.", { tono: "error" });
    const usados = new Map<string, number>();
    for (const p of api.productos) { const k = p.codigo.slice(0, 7), n = Number(p.codigo.split("-").pop()) || 0; usados.set(k, Math.max(usados.get(k) ?? 0, n)); }
    const out: Fila[] = [];
    for (const r of filas.slice(1)) {
      const nom = (r[iN] ?? "").trim(); if (!nom) continue;
      const sub = (r[iS] ?? "").trim().slice(0, 7).toUpperCase();
      const tipo = TIPOS[norm(r[iT] ?? "")] ?? "consumible";
      let codigo = (r[iK] ?? "").trim().toUpperCase(); const existe = !!codigo && api.producto.has(codigo);
      if (!existe && (!codigo || !/^[A-Z]{3}-[A-Z]{3}-\d{3}$/.test(codigo)) && subs.has(sub)) { const n = (usados.get(sub) ?? 0) + 1; usados.set(sub, n); codigo = `${sub}-${String(n).padStart(3, "0")}`; }
      out.push({ codigo, nombre: nom, especificacion: (r[iE] ?? "").trim(), subcategoria: sub, tipo_bien: tipo, unidad: (r[iU] ?? "").trim() || "unidad", stock_minimo: Math.max(0, Math.round(Number((r[iM] ?? "").replace(",", "."))) || 0), cantidad: Math.max(0, Math.round(Number((r[iC] ?? "").replace(",", "."))) || 0), nuevo: !existe,
        error: !subs.has(sub) ? `La subcategoría “${(r[iS] ?? "").trim() || "vacía"}” no existe` : undefined });
    }
    setFilas(out); setNombre(f.name);
  };

  const buenas = filas?.filter((f) => !f.error) ?? [];
  const conCant = buenas.filter((f) => f.cantidad > 0 && f.tipo_bien !== "activo");
  const importar = async () => {
    if (!filas) return;
    setAvance(0);
    const sb = createClient();
    const lote = buenas.map((f) => ({ codigo: f.codigo, nombre: f.nombre, especificacion: f.especificacion || null, subcategoria: f.subcategoria, tipo_bien: f.tipo_bien, unidad: f.unidad, stock_minimo: f.stock_minimo, activo: true }));
    for (let i = 0; i < lote.length; i += 50) {
      const { error } = await sb.from("productos").upsert(lote.slice(i, i + 50), { onConflict: "codigo" });
      if (error) { setAvance(null); return aviso(`No se pudo importar: ${explicar(error.message)}`, { tono: "error" }); }
      setAvance(Math.min(100, Math.round(((i + 50) / (lote.length + conCant.length)) * 100)));
    }
    let n = 0, malas = 0;
    if (lugar.mueble) for (const f of conCant) {
      const r = await llamar("stock_colocar", { p_producto: f.codigo, p_mueble: lugar.mueble, p_lado: lugar.lado, p_nivel: lugar.nivel, p_posicion: lugar.pos, p_caja: lugar.caja || null, p_cantidad: f.cantidad, p_motivo: "Importado del Excel" });
      if (r.ok) n++; else malas++; setAvance(Math.round(((lote.length + n + malas) / (lote.length + conCant.length)) * 100));
    }
    setAvance(null); setFilas(null);
    aviso(`Listo: ${plural(lote.length, "producto", "productos")}${n ? ` y ${plural(n, "cantidad", "cantidades")}` : ""}${malas ? `, ${plural(malas, "cantidad", "cantidades")} con problema` : ""}.`); await recargar();
  };

  return (
    <section className="tarjeta" id="importar">
      <header><h2>Traer el Excel de ASTRA</h2><Insignia tono="info">Una sola vez</Insignia></header>
      <p className="sub" style={{ marginTop: 0 }}>En Google Sheets abre la hoja <b>PRODUCTOS</b> → Archivo → Descargar → Valores separados por comas (.csv) y súbela aquí. Si ya existe un código se actualiza; si es nuevo se crea. Se entienden las columnas Nombre, Especificación, Subcategoría, Tipo de bien, Unidad, Stock mínimo y (si la tienes) Cantidad.</p>
      {!filas ? (
        <label className="subir" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void leer(e.dataTransfer.files[0]); }}><Icono n="descargar" s={26} /><b>Elegir archivo CSV</b><span>o arrástralo hasta aquí</span><input type="file" accept=".csv,text/csv" hidden onChange={(e) => void leer(e.target.files?.[0])} /></label>
      ) : (
        <div className="pila">
          <div className="fila entre"><b>{nombre}</b><button className="btn fantasma chico" onClick={() => setFilas(null)}>Elegir otro</button></div>
          <div className="fila junto"><Insignia tono="ok">{plural(buenas.filter((f) => f.nuevo).length, "nuevo", "nuevos")}</Insignia><Insignia tono="info">{buenas.filter((f) => !f.nuevo).length} se actualizan</Insignia>{filas.length - buenas.length > 0 && <Insignia tono="alerta" icono="alerta">{filas.length - buenas.length} con problema</Insignia>}</div>
          <div className="tabla-envoltura" style={{ maxHeight: 280, overflow: "auto", border: "1px solid var(--linea)", borderRadius: 12 }}>
            <table className="tabla"><thead><tr><th>Código</th><th>Nombre</th><th>Sub.</th><th>Tipo</th><th>Cant.</th></tr></thead><tbody>
              {filas.slice(0, 60).map((f, i) => <tr key={i} style={f.error ? { background: "var(--alerta-fondo)" } : undefined}><td>{f.codigo || "—"}</td><td>{f.nombre}{f.error && <div className="sub" style={{ color: "var(--senal-txt)" }}>{f.error}</div>}</td><td>{f.subcategoria}</td><td>{f.tipo_bien}</td><td>{f.cantidad || ""}</td></tr>)}
            </tbody></table>
          </div>
          {conCant.length > 0 && <div className="pila"><b>¿Dónde dejo las {conCant.length} cantidades por ahora?</b><p className="sub" style={{ margin: 0 }}>Elige un lugar de paso. Después las vas acomodando en el plano.</p><SelectorLugar valor={lugar} onCambio={setLugar} /></div>}
          <button className="btn grande" disabled={avance != null || buenas.length === 0 || (conCant.length > 0 && !lugar.mueble)} onClick={() => void importar()}>{avance != null ? `Importando… ${avance}%` : `Importar ${plural(buenas.length, "producto", "productos")}`}</button>
        </div>
      )}
    </section>
  );
}

// ---------- mantenimiento de equipos ----------
function Mantenimiento() {
  const { api, recargar } = useDatos();
  const aviso = useAviso();
  const hoy = hoyISO();
  const equipos = api.activos.filter((a) => a.mantenimiento_cada_dias).map((a) => ({ a, p: api.producto.get(a.producto), dias: a.ultimo_mantenimiento ? diasEntre(a.ultimo_mantenimiento, hoy) : 9999 }));
  const hecho = async (cod: string) => { const r = await actualizar("activos", { ultimo_mantenimiento: hoy }, { codigo: cod }); if (!r.ok) return aviso(r.error, { tono: "error" }); aviso("Mantenimiento anotado."); await recargar(); };
  const programar = async (cod: string, dias: number) => { const r = await actualizar("activos", { mantenimiento_cada_dias: dias || null }, { codigo: cod }); if (!r.ok) return aviso(r.error, { tono: "error" }); await recargar(); };
  const sin = api.activos.filter((a) => !a.mantenimiento_cada_dias);
  const [nuevo, setNuevo] = useState("");
  return (
    <section className="tarjeta">
      <header><h2>Mantenimiento de equipos</h2><small>{equipos.length} programados</small></header>
      {equipos.length === 0 ? <p className="sub">Ningún equipo tiene mantenimiento programado.</p> : (
        <div className="lista">{equipos.sort((x, y) => (y.dias - (y.a.mantenimiento_cada_dias ?? 0)) - (x.dias - (x.a.mantenimiento_cada_dias ?? 0))).map(({ a, p, dias }) => {
          const venc = dias >= (a.mantenimiento_cada_dias ?? 0);
          return <div key={a.codigo} className="fila-item" style={{ cursor: "default" }}>{p ? <IconoProducto p={p} tam={38} /> : <span />}<div><span className="t">{p?.nombre} · {a.codigo}</span><span className="s">Cada {a.mantenimiento_cada_dias} días · último {a.ultimo_mantenimiento ? fechaCorta(a.ultimo_mantenimiento) : "nunca"}</span></div><div className="fila junto">{venc && <Insignia tono="alerta" icono="alerta">Toca</Insignia>}<button className={`btn chico${venc ? "" : " sec"}`} onClick={() => void hecho(a.codigo)}>Hecho hoy</button></div></div>;
        })}</div>
      )}
      {sin.length > 0 && <div className="fila" style={{ marginTop: 12 }}><div style={{ flex: "1 1 280px" }}><Elegir etiqueta="Programar mantenimiento" vacia="+ Programar mantenimiento de un equipo…" limpiar valor={nuevo} onCambio={setNuevo} opciones={sin.map((a) => ({ v: a.codigo, l: api.producto.get(a.producto)?.nombre ?? a.codigo, s: a.codigo }))} /></div>{nuevo && <div className="fila junto"><span className="sub">¿Cada cuánto?</span>{[30, 90, 180, 365].map((d) => <button key={d} type="button" className="btn chico sec" onClick={() => { void programar(nuevo, d); setNuevo(""); }}>{d === 365 ? "1 año" : `${d} días`}</button>)}</div>}</div>}
    </section>
  );
}

// ---------- copias y datos de ejemplo ----------
function Copias() {
  const { api, recargar } = useDatos();
  const aviso = useAviso();
  const [hecho, setHecho] = useState(false);
  const ejemplos = api.productos.filter((p) => p.ejemplo).length + api.personas.filter((p) => p.ejemplo).length;
  const exp = (n: string, f: (string | number | null | undefined)[][]) => descargar(`${n}-${hoyISO()}.csv`, csv(f));
  const nom = (id: string) => api.persona.get(id)?.nombre ?? "";
  return (
    <section className="tarjeta">
      <header><h2>Copias de seguridad</h2><small>archivos para guardar</small></header>
      <p className="sub" style={{ marginTop: 0 }}>Guarda una copia de los datos en tu compu o en Drive. No es para leer: sirve para recuperar todo si algún día hace falta.</p>
      <div className="fila">
        <button className="btn sec" onClick={() => exp("productos", [["Código", "Nombre", "Especificación", "Subcategoría", "Tipo", "Unidad", "Mínimo", "Hay", "Afuera"], ...api.productos.map((p) => [p.codigo, p.nombre, p.especificacion, p.subcategoria, p.tipo_bien, p.unidad, p.stock_minimo, api.enCasa(p), api.fuera(p)])])}><Icono n="descargar" s={18} />Productos</button>
        <button className="btn sec" onClick={() => exp("stock", [["Producto", "Código", "Lugar", "Cantidad", "Último conteo"], ...api.stock.map((s) => [api.producto.get(s.producto)?.nombre, s.producto, api.lugarTexto(s.mueble_id, s.lado, s.nivel, s.posicion, s.caja_id), s.cantidad, s.verificado_en?.slice(0, 10)])])}><Icono n="descargar" s={18} />Dónde está todo</button>
        <button className="btn sec" onClick={() => exp("movimientos", [["Fecha", "Tipo", "Producto", "Cantidad", "Quién", "Para", "Motivo"], ...api.movimientos.map((m) => { const s = m.stock_id ? api.stockPorId.get(m.stock_id) : undefined; const a = m.activo ? api.activo.get(m.activo) : undefined; return [m.creado_en.slice(0, 16).replace("T", " "), m.tipo, api.producto.get(a?.producto ?? s?.producto ?? "")?.nombre, m.cantidad, nom(m.hizo), m.para, m.motivo]; })])}><Icono n="descargar" s={18} />Movimientos</button>
        <button className="btn sec" onClick={() => exp("prestamos", [["Quién", "Qué", "Sale", "Vuelve", "Devuelto"], ...api.prestamos.map((p) => { const s = api.movimiento.get(p.salida); const st = s?.stock_id ? api.stockPorId.get(s.stock_id) : undefined; const a = s?.activo ? api.activo.get(s.activo) : undefined; return [p.quien, api.producto.get(a?.producto ?? st?.producto ?? "")?.nombre, s?.creado_en.slice(0, 10), p.vuelve_el, p.devuelto_en?.slice(0, 10)]; })])}><Icono n="descargar" s={18} />Préstamos</button>
      </div>
      {api.puede("admin") && ejemplos > 0 && !hecho && (
        <div className="zona-peligro">
          <div><b>Datos de ejemplo</b><p className="sub" style={{ margin: "2px 0 0" }}>Hay {ejemplos} productos y personas de muestra para probar el sistema. Cuando cargues los datos reales de ASTRA, bórralos. Tus datos reales no se tocan.</p></div>
          <Mantener onConfirmar={async () => { const r = await llamar("borrar_datos_de_ejemplo"); if (!r.ok) return aviso(r.error, { tono: "error" }); setHecho(true); aviso("Se borraron los datos de ejemplo."); await recargar(); }}>Mantén apretado para borrar los ejemplos</Mantener>
        </div>
      )}
    </section>
  );
}

function Cuenta() {
  const { api } = useDatos();
  return (
    <section className="tarjeta">
      <header><h2>Mi cuenta</h2></header>
      <div className="fila entre"><div><b>{api.yo?.nombre}</b><div className="sub">{api.yo?.codigo}</div></div><Link className="btn sec" href="/cuenta/clave"><Icono n="llave" s={18} />Cambiar contraseña</Link></div>
      <div className="fila" style={{ marginTop: 12 }}><BotonInstalar className="btn sec"><Icono n="descargar" s={18} />Instalar la app en este aparato</BotonInstalar></div>
    </section>
  );
}
