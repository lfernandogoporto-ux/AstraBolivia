"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useIr } from "@/lib/ir";
import Link from "next/link";
import { useDatos, type EstadoStock } from "@/lib/datos";
import { bs, fechaCorta, fechaDocumento, hace, hoyISO, plural, unidades } from "@/lib/util";
import { pdfInventario } from "@/lib/pdf";
import type { Producto, TipoBien } from "@/lib/tipos";
import { Icono } from "./iconos";
import { IconoProducto } from "./iconos";
import { Hoja, Insignia, Segmentado, Vacio } from "./ui";
import { Filtro } from "./Filtro";
import { itemsDe, ordenar, ORDEN, RejillaProductos, type Orden } from "./Vitrina";
import { useOperar } from "./Operar";
import { FormProducto } from "./FormProducto";
import { buscar, camposProducto } from "@/lib/buscar";
import { Parecido } from "./Elegir";

const TIPOS: Record<TipoBien, string> = { consumible: "Se gasta", reutilizable: "Se reutiliza", activo: "Equipo con código" };
const AYUDA_TIPO: Record<TipoBien, string> = { consumible: "Se acaba al usarlo: pegamento, papel, tornillos", reutilizable: "Se usa y vuelve: tijeras, reglas, cables", activo: "Equipo caro con su propio código: impresoras, telescopios" };

const SIN_AREA = "—";

export function Inventario() {
  const { api } = useDatos();
  const { ir } = useIr();
  const sp = useSearchParams();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [estado, setEstado] = useState<"" | EstadoStock>("");
  const [tipo, setTipo] = useState<"" | TipoBien>("");
  const [rama, setRama] = useState("");
  const [nuevo, setNuevo] = useState(false);
  const [vista, setVista] = useState<"tienda" | "lista">("tienda");
  const [orden, setOrden] = useState<Orden>("nombre");
  const [verFiltros, setVerFiltros] = useState(false);
  const [armando, setArmando] = useState(false);
  const abierto = sp.get("p");
  const esStaff = api.puede("admin", "directivo", "staff");

  useEffect(() => { if (sp.get("accion") === "sacar") document.getElementById("buscar-inv")?.focus(); }, [sp]);

  const cats = useMemo(() => {
    const m = new Map<string, string>();
    for (const s of api.subcategorias) m.set(s.categoria, s.categoria);
    return [...m.keys()].sort();
  }, [api.subcategorias]);

  const categoriaDe = useMemo(() => new Map(api.subcategorias.map((s) => [s.codigo, s.categoria])), [api.subcategorias]);
  const { lista, parecido, contar } = useMemo(() => {
    const r = buscar(api.productos.filter((p) => p.activo), q, (p) => camposProducto(api, p));
    const de = { estado: (p: Producto) => api.estado(p) as string, tipo: (p: Producto) => p.tipo_bien as string, rama: (p: Producto) => p.rama ?? SIN_AREA, cat: (p: Producto) => categoriaDe.get(p.subcategoria) ?? "" };
    const puesto = { estado, tipo, rama, cat } as Record<keyof typeof de, string>;
    const claves = Object.keys(de) as (keyof typeof de)[];
    /** Cuántas cosas quedarían al elegir esa opción, contando la búsqueda y los demás filtros. */
    const contar = (c: keyof typeof de, v: string) => r.lista.filter((p) => de[c](p) === v && claves.every((k) => k === c || !puesto[k] || de[k](p) === puesto[k])).length;
    return { lista: r.lista.filter((p) => claves.every((k) => !puesto[k] || de[k](p) === puesto[k])), parecido: r.parecido, contar };
  }, [api, q, cat, tipo, rama, estado, categoriaDe]);

  const activos = [estado, tipo, rama, cat].filter(Boolean).length;
  const quitar = () => { setEstado(""); setTipo(""); setRama(""); setCat(""); };
  const tarjetas = useMemo(() => { const l = itemsDe(api, lista); return q.trim() && orden === "nombre" ? l : ordenar(l, orden); }, [api, lista, orden, q]);
  const nombreSub = (c: string) => api.subcategorias.find((s) => s.codigo === c)?.nombre ?? c;

  const exportar = async () => {
    setArmando(true);
    try {
      const donde = (p: Producto) => p.tipo_bien === "activo"
        ? [...new Set((api.activosDeProducto.get(p.codigo) ?? []).map((a) => api.lugarTexto(a.mueble_id)))].join(", ")
        : (api.stockDeProducto.get(p.codigo) ?? []).map((s) => api.lugarTexto(s.mueble_id, s.lado, s.nivel, s.posicion, s.caja_id)).join(", ");
      const filtros = [q.trim() && `«${q.trim()}»`, cat, tipo && TIPOS[tipo as TipoBien], rama && (rama === SIN_AREA ? "sin área" : api.rama.get(rama)?.nombre ?? rama), estado && ({ ok: "bien", bajo: "queda poco", agotado: "agotado" } as Record<string, string>)[estado]].filter(Boolean);
      const orden = [...lista].sort((a, b) => a.codigo.localeCompare(b.codigo));
      await pdfInventario({
        hoy: fechaDocumento(hoyISO()),
        filtro: filtros.length ? `Filtrado por: ${filtros.join(", ")}` : "Todo el inventario",
        resumen: { productos: lista.length, agotados: lista.filter((p) => api.estado(p) === "agotado").length, poco: lista.filter((p) => api.estado(p) === "bajo").length,
          valor: esStaff ? bs(lista.reduce((n, p) => n + api.costo(p) * (api.enCasa(p) + api.fuera(p)), 0)) : undefined },
        filas: orden.map((p) => ({ codigo: p.codigo, nombre: p.nombre, categoria: nombreSub(p.subcategoria), enCasa: `${api.enCasa(p)} ${unidades(api.enCasa(p), p.unidad)}`, afuera: api.fuera(p), minimo: p.stock_minimo, estado: api.estado(p), donde: donde(p) })),
      }, `inventario-astra-${hoyISO()}.pdf`);
    } finally { setArmando(false); }
  };
  const nada = <Vacio icono="buscar" titulo={q.trim() ? `No encontré «${q.trim()}»${activos ? " con esos filtros" : ""}` : "No hay nada con esos filtros"} texto={activos ? "Quita los filtros o cambia lo que buscas." : "Prueba con otra palabra."}>
    {activos > 0 && <button className="btn sec chico" onClick={quitar}>Quitar filtros</button>}
  </Vacio>;

  return (
    <div className="pagina">
      <div className="barra-filtros">
        <div className="campo-buscar"><Icono n="buscar" s={18} /><input id="buscar-inv" type="search" placeholder="Buscar por nombre, código, categoría o cuarto" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar en el inventario" /></div>
        <div className="fila junto inv-acciones">
          <Segmentado etiqueta="Cómo ver" valor={vista} onCambio={setVista} opciones={[{ v: "tienda", l: <><Icono n="tienda" s={16} />Tienda</> }, { v: "lista", l: <><Icono n="lista" s={16} />Lista</> }]} />
          <button className="btn sec" onClick={() => void exportar()} disabled={armando}><Icono n="descargar" s={18} />{armando ? "Armando…" : "PDF"}</button>
          {esStaff && <Link className="btn sec" href="/ajustes#importar"><Icono n="descargar" s={18} />Importar</Link>}
          {esStaff && <button className="btn" onClick={() => setNuevo(true)}><Icono n="mas" s={18} />Nuevo</button>}
          <button type="button" className="btn sec btn-filtros" aria-expanded={verFiltros} aria-controls="filtros-inv" onClick={() => setVerFiltros((v) => !v)}>
            <Icono n="filtro" s={18} />Filtros{activos > 0 && <span className="cuenta-filtros">{activos}</span>}
          </button>
        </div>
      </div>

      <div id="filtros-inv" className={`filtros${verFiltros ? " abiertos" : ""}`}>
        <Filtro rotulo="Cuánto queda" todas="Todo" valor={estado} onCambio={setEstado} opciones={[
          { v: "ok", l: "Bien", ayuda: "Hay suficiente" }, { v: "bajo", l: "Poco", ayuda: "Menos del mínimo que definiste" }, { v: "agotado", l: "Agotado", ayuda: "No queda ninguno" }].map((o) => ({ ...o, v: o.v as EstadoStock, n: contar("estado", o.v) }))} />
        <Filtro rotulo="Clase" todas="Todas" valor={tipo} onCambio={setTipo} opciones={(Object.keys(TIPOS) as TipoBien[]).map((k) => ({ v: k, l: TIPOS[k], ayuda: AYUDA_TIPO[k], n: contar("tipo", k) }))} />
        <Filtro rotulo="Categoría" todas="Todas" valor={cat} onCambio={setCat} opciones={cats.map((c) => ({ v: c, l: c, n: contar("cat", c) }))} />
        <Filtro rotulo="Área" todas="Todas" valor={rama} onCambio={setRama} opciones={[...api.ramas.filter((r) => r.activa).sort((a, b) => Number(a.codigo === "GEN") - Number(b.codigo === "GEN") || a.nombre.localeCompare(b.nombre, "es")).map((r) => ({ v: r.codigo, l: r.nombre, n: contar("rama", r.codigo) })), ...(api.productos.some((p) => p.activo && !p.rama) ? [{ v: SIN_AREA, l: "Sin área", ayuda: "Ponla en la ficha de cada producto", n: contar("rama", SIN_AREA) }] : [])]} />
        <Filtro rotulo="Ordenar" valor={orden} onCambio={(v) => { if (v) setOrden(v); }} opciones={(Object.keys(ORDEN) as Orden[]).map((k) => ({ v: k, l: ORDEN[k] }))} />
        {activos > 0 && <button type="button" className="filtro-quitar" onClick={quitar}><Icono n="cerrar" s={16} />Quitar filtros</button>}
      </div>

      <Parecido q={q} hay={parecido} />
      {vista === "tienda" ? (
        lista.length === 0 ? <section className="tarjeta">{nada}</section> : <>
          <RejillaProductos items={tarjetas} onAbrir={(c) => ir(`/inventario?p=${encodeURIComponent(c)}`)} onUbicar={(id) => { const m = api.mueble.get(id); if (m) ir(`/plano/${m.ambiente}?m=${id}`); }} />
          <p className="sub pie-tabla">{plural(lista.length, "producto", "productos")}</p>
        </>
      ) : <section className="tarjeta sin-relleno">
        {lista.length === 0 ? nada : (
          <div className="tabla-envoltura">
            <table className="tabla tabla-inv">
              <thead><tr><th>Producto</th><th>Dónde</th><th className="num-col">Hay</th><th>Estado</th><th /></tr></thead>
              <tbody>
                {tarjetas.map(({ p }) => {
                  const est = api.estado(p), filas = api.stockDeProducto.get(p.codigo) ?? [], act = api.activosDeProducto.get(p.codigo) ?? [];
                  const donde = p.tipo_bien === "activo" ? (act[0] ? api.lugarTexto(act[0].mueble_id) : "—") : filas[0] ? api.lugarTexto(filas[0].mueble_id, filas[0].lado, filas[0].nivel, filas[0].posicion, filas[0].caja_id) : "Sin lugar";
                  const mas = (p.tipo_bien === "activo" ? act.length : filas.length) - 1;
                  return (
                    <tr key={p.codigo} onClick={() => ir(`/inventario?p=${encodeURIComponent(p.codigo)}`)} tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter") ir(`/inventario?p=${encodeURIComponent(p.codigo)}`); }} className="fila-click">
                      <td><div className="fila junto" style={{ flexWrap: "nowrap" }}><IconoProducto p={p} tam={40} /><div style={{ minWidth: 0 }}><div className="t-fuerte">{p.nombre}</div><div className="sub">{p.codigo}{p.especificacion ? ` · ${p.especificacion}` : ""}</div></div></div></td>
                      <td className="sub col-donde">{donde}{mas > 0 && <b> +{mas}</b>}</td>
                      <td className="num-col"><span className="cifra">{api.enCasa(p)}</span>{api.fuera(p) > 0 && <small className="sub"> +{api.fuera(p)} afuera</small>}</td>
                      <td>{est === "agotado" ? <Insignia tono="alerta">Agotado</Insignia> : est === "bajo" ? <Insignia tono="aviso">Poco</Insignia> : <Insignia tono="ok">Bien</Insignia>}</td>
                      <td className="der-col"><Icono n="der" s={18} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="sub pie-tabla">{plural(lista.length, "producto", "productos")}</p>
      </section>}

      {abierto && <FichaProducto codigo={abierto} onCerrar={() => ir("/inventario")} />}
      {nuevo && <FormProducto onCerrar={() => setNuevo(false)} />}
    </div>
  );
}

/** Ficha de un producto en una hoja. Se abre desde Inventario o desde la vitrina de un cuarto. */
export function FichaProducto({ codigo, onCerrar }: { codigo: string; onCerrar: () => void }) {
  const { api } = useDatos();
  const operar = useOperar();
  const [editar, setEditar] = useState<Producto | null>(null);
  const sel = api.producto.get(codigo);
  const esStaff = api.puede("admin", "directivo", "staff");
  if (!sel) return null;
  const nombreSub = (c: string) => api.subcategorias.find((s) => s.codigo === c)?.nombre ?? c;
  const nada = api.enCasa(sel) <= 0; // agotado o todo prestado: no se puede sacar ni prestar
  const accion = sel.tipo_bien === "consumible" ? "sacar" : "prestar";
  return (
    <>
      <Hoja abierta onCerrar={onCerrar} titulo={sel.nombre} sub={`${sel.codigo} · ${nombreSub(sel.subcategoria)}`} ancha
        pie={api.puede("admin", "directivo", "staff", "mentor") ? <>
          <button className="btn" disabled={nada} title={nada ? "No queda ninguno en casa" : undefined} onClick={() => operar({ tipo: accion, producto: sel.codigo })}>
            {nada ? "No queda en casa" : accion === "sacar" ? "Sacar" : "Prestar"}
          </button>
          {sel.tipo_bien !== "activo" && esStaff && <button className="btn sec" onClick={() => operar({ tipo: "reponer", producto: sel.codigo })}>Reponer</button>}
        </> : undefined}>
        <Detalle p={sel} onEditar={() => setEditar(sel)} />
      </Hoja>
      {editar && <FormProducto producto={editar} onCerrar={() => setEditar(null)} />}
    </>
  );
}

/** Costo, valor de lo que hay y cómo cambió el precio en cada compra. */
function Precios({ p }: { p: Producto }) {
  const { api } = useDatos();
  const cu = api.costo(p);
  const compras = api.comprasDe.get(p.codigo) ?? [];
  if (!cu && !compras.length) return <div className="datos-fila"><span>Costo de cada uno</span><b className="sub">Sin precio todavía{api.puede("admin", "directivo") ? " · ponlo en Editar ficha" : ""}</b></div>;
  const gastado = compras.reduce((n, c) => n + c.total, 0);
  return (
    <section className="precios">
      <div className="precios-kpis">
        <div><small>Cada uno</small><b className="cifra">{bs(cu)}</b></div>
        <div><small>Vale lo que hay</small><b className="cifra">{bs(cu * api.total(p))}</b></div>
        {compras.length > 0 && <div><small>Gastado en compras</small><b className="cifra">{bs(gastado)}</b></div>}
      </div>
      {compras.length > 0 && (
        <>
          <h3 className="sec-t">Compras y precios</h3>
          <ul className="precios-lista">
            {compras.slice(0, 6).map((c, i) => {
              const ant = compras[i + 1];
              const dif = ant ? c.costo_unitario - ant.costo_unitario : 0;
              return (
                <li key={c.id}>
                  <span className="sub">{fechaCorta(c.creado_en)}</span>
                  <span>{c.cantidad} × {bs(c.costo_unitario)}{c.nota ? <small className="sub"> · {c.nota}</small> : null}</span>
                  {dif !== 0 ? <span className={`precio-cambio ${dif > 0 ? "sube" : "baja"}`}>{dif > 0 ? "▲" : "▼"} {bs(Math.abs(dif))}</span> : <span />}
                  <b className="cifra">{bs(c.total)}</b>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}

function Detalle({ p, onEditar }: { p: Producto; onEditar: () => void }) {
  const { api } = useDatos();
  const operar = useOperar();
  const esStaff = api.puede("admin", "directivo", "staff");
  const filas = (api.stockDeProducto.get(p.codigo) ?? []).slice().sort((a, b) => b.cantidad - a.cantidad);
  const act = api.activosDeProducto.get(p.codigo) ?? [];
  const hist = api.movimientos.filter((m) => {
    if (m.activo) return api.activo.get(m.activo)?.producto === p.codigo;
    return m.stock_id ? api.stockPorId.get(m.stock_id)?.producto === p.codigo : false;
  }).slice(0, 8);
  const prestados = api.abiertos.filter((v) => v.producto?.codigo === p.codigo);
  const est = api.estado(p);
  return (
    <>
      <div className="detalle-cab">
        <IconoProducto p={p} tam={84} />
        <div className="detalle-num"><span className="cifra grande-n">{api.enCasa(p)}</span><small>{unidades(api.enCasa(p), p.unidad)} en casa{api.fuera(p) > 0 ? ` · ${api.fuera(p)} afuera` : ""}</small>
          {p.stock_minimo > 0 && <small>Mínimo {p.stock_minimo}</small>}</div>
        <div>{est === "agotado" ? <Insignia tono="alerta" icono="alerta">Agotado</Insignia> : est === "bajo" ? <Insignia tono="aviso" icono="alerta">Poco</Insignia> : <Insignia tono="ok" icono="check">Bien</Insignia>}</div>
      </div>
      {p.especificacion && <p style={{ margin: 0 }}>{p.especificacion}</p>}
      <div className="datos-fila"><span>Tipo</span><b>{TIPOS[p.tipo_bien]}</b></div>
      {p.rama && <div className="datos-fila"><span>Área</span><b>{api.rama.get(p.rama)?.nombre ?? p.rama}</b></div>}
      {esStaff && <Precios p={p} />}

      <section>
        <h3 className="sec-t">{p.tipo_bien === "activo" ? "Unidades" : "Dónde está"}</h3>
        {p.tipo_bien === "activo" ? (
          <div className="lista">{act.map((a) => { const pr = api.prestadoActivo.get(a.codigo); return (
            <div key={a.codigo} className="fila-item" style={{ cursor: "default" }}>
              <span className="cod">{a.codigo}</span><div><span className="t">{pr ? `Lo tiene ${pr.prestamo.quien}` : api.lugarTexto(a.mueble_id)}</span><span className="s">{a.estado}{a.notas ? ` · ${a.notas}` : ""}</span></div>
              {pr ? (pr.atrasado ? <Insignia tono="alerta">Atrasado</Insignia> : <Insignia tono="info">Prestado</Insignia>) : <Insignia tono="ok">Aquí</Insignia>}
            </div>); })}</div>
        ) : filas.length === 0 ? <p className="sub">No tiene lugar en el plano todavía.</p> : (
          <div className="lista">{filas.map((s) => (
            <div key={s.id} className="fila-item" style={{ cursor: "default" }}>
              <Icono n="pin" s={18} /><div><span className="t">{api.lugarTexto(s.mueble_id, s.lado, s.nivel, s.posicion, s.caja_id)}</span><span className="s">{s.verificado_en ? `Contado ${hace(s.verificado_en)}` : "Nunca contado"}</span></div>
              <div className="fila junto"><b className="cifra">{s.cantidad}</b>{esStaff && <button className="btn chico sec" onClick={() => operar({ tipo: "contar", stockId: s.id })}>Contar</button>}</div>
            </div>))}
          </div>
        )}
      </section>

      {prestados.length > 0 && (
        <section><h3 className="sec-t">Prestado ahora</h3>
          <div className="lista">{prestados.map((v) => (
            <div key={v.prestamo.id} className="fila-item" style={{ cursor: "default" }}><Icono n="usuario" s={18} /><div><span className="t">{v.prestamo.quien}{v.cantidad > 1 ? ` · ${v.cantidad}` : ""}</span><span className="s">Vuelve el {fechaCorta(v.prestamo.vuelve_el)}</span></div>
              {api.puede("admin", "directivo", "staff", "mentor") && <button className="btn chico" onClick={() => operar({ tipo: "devolver", prestamo: v.prestamo.id })}>Devolver</button>}</div>))}</div>
        </section>
      )}

      {hist.length > 0 && (
        <section><h3 className="sec-t">Historia</h3>
          <ul className="historia">{hist.map((m) => (<li key={m.id}><span className={`mov-ico ${m.tipo}`} /><span><b>{m.tipo === "entrada" ? "Entraron" : m.tipo === "salida" ? "Salieron" : m.tipo === "prestamo" ? "Préstamo" : m.tipo === "devolucion" ? "Devolución" : m.tipo === "baja" ? "Baja" : "Ajuste"}</b> {m.cantidad > 1 ? `${m.cantidad} · ` : ""}{api.persona.get(m.hizo)?.nombre}{m.para ? ` → ${m.para}` : ""}</span><small>{hace(m.creado_en)}</small></li>))}</ul>
        </section>
      )}

      {esStaff && (
        <div className="fila">
          <button className="btn sec chico" onClick={onEditar}><Icono n="editar" s={16} />Editar ficha</button>
          {p.tipo_bien !== "activo" && filas.some((s) => s.cantidad > 0) && <button className="btn sec chico" onClick={() => operar({ tipo: "baja", producto: p.codigo })}><Icono n="basura" s={16} />Dar de baja</button>}
          <Link className="btn sec chico" href={`/etiquetas?p=${encodeURIComponent(p.codigo)}`}><Icono n="etiquetas" s={16} />Etiqueta QR</Link>
        </div>
      )}
    </>
  );
}
