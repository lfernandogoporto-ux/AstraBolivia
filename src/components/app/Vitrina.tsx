"use client";

// Vitrina: todo lo que hay, en tarjetas como una tienda. Se usa en cada cuarto (debajo del 3D) y en Inventario.
import { useMemo, useState } from "react";
import { useDatos, type Api, type EstadoStock } from "@/lib/datos";
import type { Producto, TipoBien } from "@/lib/tipos";
import { plural, unidades } from "@/lib/util";
import { CajaIso, Icono, IconoProducto } from "./iconos";
import { Vacio } from "./ui";
import { Filtro } from "./Filtro";
import { useOperar } from "./Operar";
import { useCarrito } from "./Carrito";
import { buscar, camposProducto } from "@/lib/buscar";
import { Parecido } from "./Elegir";

export interface ItemVitrina {
  p: Producto;
  /** Unidades en este cuarto (o en casa, si es todo el inventario). */
  aqui: number;
  est: EstadoStock;
  lugares: { mueble: string; corto: string }[];
}

type Orden = "nombre" | "mas" | "menos" | "faltan";
const ORDEN: Record<Orden, string> = { nombre: "Nombre (A–Z)", mas: "Más cantidad", menos: "Menos cantidad", faltan: "Lo que falta primero" };
const PESO: Record<EstadoStock, number> = { agotado: 0, bajo: 1, ok: 2 };

/** Texto corto del lugar: "D-R1 · nivel 2" o "D-R1 · Caja azul". */
function corto(api: Api, mueble: string, nivel: number, caja: string | null) {
  const m = api.mueble.get(mueble);
  const cod = m?.codigo ?? m?.nombre ?? "Mueble";
  const cj = caja ? api.caja.get(caja) : undefined;
  if (cj) return `${cod} · ${cj.nombre}`;
  if (m?.tipo === "mesa") return `${cod} · ${nivel === 2 ? "debajo" : "encima"}`;
  if (m?.tipo === "zona_piso") return cod;
  return `${cod} · nivel ${nivel}`;
}

/** Arma las tarjetas: solo lo de un cuarto si se da la letra, o todo el inventario. */
export function itemsDe(api: Api, productos: Producto[], letra?: string): ItemVitrina[] {
  const enCuarto = letra ? new Set(api.muebles.filter((m) => m.ambiente === letra).map((m) => m.id)) : null;
  const res: ItemVitrina[] = [];
  for (const p of productos) {
    if (!p.activo) continue;
    if (p.tipo_bien === "activo") {
      const act = (api.activosDeProducto.get(p.codigo) ?? []).filter((a) => !enCuarto || (a.mueble_id && enCuarto.has(a.mueble_id)));
      if (enCuarto && !act.length) continue;
      const casa = act.filter((a) => !api.activosAfuera.has(a.codigo));
      const vistos = new Set<string>();
      const lugares = act.filter((a) => a.mueble_id && !vistos.has(a.mueble_id) && vistos.add(a.mueble_id)).map((a) => ({ mueble: a.mueble_id!, corto: corto(api, a.mueble_id!, 1, null) }));
      const aqui = enCuarto ? casa.length : api.enCasa(p);
      res.push({ p, aqui, est: enCuarto ? (aqui === 0 ? "agotado" : api.estado(p)) : api.estado(p), lugares });
    } else {
      const filas = (api.stockDeProducto.get(p.codigo) ?? []).filter((s) => !enCuarto || enCuarto.has(s.mueble_id)).sort((a, b) => b.cantidad - a.cantidad);
      if (enCuarto && !filas.length) continue;
      const aqui = enCuarto ? filas.reduce((n, s) => n + s.cantidad, 0) : api.enCasa(p);
      const vistos = new Set<string>();
      const lugares = filas.map((s) => ({ mueble: s.mueble_id, corto: corto(api, s.mueble_id, s.nivel, s.caja_id) })).filter((l) => !vistos.has(l.corto) && vistos.add(l.corto));
      const est: EstadoStock = enCuarto && aqui === 0 ? "agotado" : api.estado(p);
      res.push({ p, aqui, est, lugares });
    }
  }
  return res;
}

/** Vitrina completa de un cuarto: resumen, cajas, filtros y tarjetas. */
export function VitrinaCuarto({ letra, nombre, onUbicar, onCaja, onAbrir }: {
  letra: string; nombre: string; onUbicar: (mueble: string) => void; onCaja: (mueble: string, caja: string) => void; onAbrir: (codigo: string) => void;
}) {
  const { api } = useDatos();
  const [q, setQ] = useState("");
  const [mueble, setMueble] = useState("");
  const [estado, setEstado] = useState<"" | EstadoStock>("");
  const [tipo, setTipo] = useState<"" | TipoBien>("");
  const [orden, setOrden] = useState<Orden>("nombre");

  const todos = useMemo(() => itemsDe(api, api.productos, letra), [api, letra]);
  const muebles = useMemo(() => api.muebles.filter((m) => m.ambiente === letra && (api.stockDeMueble.get(m.id)?.length || api.activosDeMueble.get(m.id)?.length))
    .sort((a, b) => (a.codigo ?? "").localeCompare(b.codigo ?? "", "es", { numeric: true })), [api, letra]);
  const cajas = useMemo(() => {
    const ids = new Set(api.muebles.filter((m) => m.ambiente === letra).map((m) => m.id));
    return api.cajas.filter((c) => ids.has(c.mueble_id));
  }, [api, letra]);

  const { lista, parecido, contar } = useMemo(() => {
    const r = buscar(todos, q, (it) => [...camposProducto(api, it.p).slice(0, 3), it.lugares.map((l) => l.corto).join(" ")]);
    const cumple = { mueble: (it: ItemVitrina, v: string) => it.lugares.some((l) => l.mueble === v), estado: (it: ItemVitrina, v: string) => it.est === v, tipo: (it: ItemVitrina, v: string) => it.p.tipo_bien === v };
    const puesto = { mueble, estado, tipo } as Record<keyof typeof cumple, string>;
    const claves = Object.keys(cumple) as (keyof typeof cumple)[];
    /** Cuántas cosas quedarían al elegir esa opción, contando la búsqueda y los demás filtros. */
    const contar = (c: keyof typeof cumple, v: string) => r.lista.filter((it) => cumple[c](it, v) && claves.every((k) => k === c || !puesto[k] || cumple[k](it, puesto[k]))).length;
    const pasan = r.lista.filter((it) => claves.every((k) => !puesto[k] || cumple[k](it, puesto[k])));
    return { lista: q.trim() && orden === "nombre" ? pasan : ordenar(pasan, orden), parecido: r.parecido, contar };
  }, [api, todos, q, mueble, estado, tipo, orden]);

  const cuantas = todos.reduce((n, it) => n + it.aqui, 0);
  const faltan = todos.filter((it) => it.est !== "ok").length;
  const hayFiltro = !!(q || mueble || estado || tipo);

  if (!todos.length && !cajas.length) return null;

  return (
    <section className="vitrina" aria-labelledby="vit-titulo">
      <header className="vit-cab">
        <div>
          <h2 id="vit-titulo">Lo que hay en {nombre}</h2>
          <p className="sub">Toca una tarjeta para ver la ficha, o el lugar para verlo en el 3D.</p>
        </div>
        <div className="vit-resumen" role="list">
          <span role="listitem"><b className="cifra">{todos.length}</b>{todos.length === 1 ? "producto" : "productos"}</span>
          <span role="listitem"><b className="cifra">{cuantas}</b>{unidades(cuantas, null)}</span>
          {cajas.length > 0 && <span role="listitem"><b className="cifra">{cajas.length}</b>{cajas.length === 1 ? "caja" : "cajas"}</span>}
          <span role="listitem" className={faltan ? "falta" : ""}><b className="cifra">{faltan}</b>{faltan === 1 ? "por reponer" : "por reponer"}</span>
        </div>
      </header>

      {cajas.length > 0 && (
        <div className="vit-cajas" role="list" aria-label="Cajas de este cuarto">
          {cajas.map((c) => {
            const n = (api.stockDeCaja.get(c.id) ?? []).reduce((k, s) => k + s.cantidad, 0);
            const m = api.mueble.get(c.mueble_id);
            return (
              <button key={c.id} type="button" role="listitem" className={`vit-caja${c.fuera_desde ? " fuera" : ""}`} onClick={() => onCaja(c.mueble_id, c.id)}>
                <CajaIso color={c.color} tam={46} tipo={c.tipo} fuera={!!c.fuera_desde} />
                <span><b>{c.nombre}</b><small>{c.fuera_desde ? `La tiene ${c.fuera_con ?? "alguien"}` : `${m?.codigo ?? ""} · ${n ? plural(n, "cosa", "cosas") : "vacía"}`}</small></span>
              </button>
            );
          })}
        </div>
      )}

      <div className="vit-filtros">
        <div className="campo-buscar"><Icono n="buscar" s={18} /><input type="search" placeholder={`Buscar en ${nombre}…`} value={q} onChange={(e) => setQ(e.target.value)} aria-label={`Buscar en ${nombre}`} autoComplete="off" /></div>
        {muebles.length > 1 && <Filtro rotulo="Mueble" todas="Todos" valor={mueble} onCambio={setMueble} opciones={muebles.map((m) => ({ v: m.id, l: m.codigo ?? m.nombre ?? "Mueble", ayuda: m.codigo && m.nombre ? m.nombre : undefined, n: contar("mueble", m.id) }))} />}
        <Filtro rotulo="Cuánto queda" todas="Todo" valor={estado} onCambio={setEstado} opciones={[{ v: "ok" as EstadoStock, l: "Bien", n: contar("estado", "ok") }, { v: "bajo", l: "Poco", n: contar("estado", "bajo") }, { v: "agotado", l: "Agotado", n: contar("estado", "agotado") }]} />
        <Filtro rotulo="Clase" todas="Todas" valor={tipo} onCambio={setTipo} opciones={[{ v: "consumible" as TipoBien, l: "Se gasta", n: contar("tipo", "consumible") }, { v: "reutilizable", l: "Se reutiliza", n: contar("tipo", "reutilizable") }, { v: "activo", l: "Equipo con código", n: contar("tipo", "activo") }]} />
        <Filtro rotulo="Ordenar" valor={orden} onCambio={(v) => { if (v) setOrden(v); }} opciones={(Object.keys(ORDEN) as Orden[]).map((k) => ({ v: k, l: ORDEN[k] }))} />
      </div>

      <Parecido q={q} hay={parecido} />
      {lista.length === 0
        ? <Vacio icono="buscar" titulo={hayFiltro ? "Nada con ese filtro" : "Este cuarto aún no tiene productos"} texto={hayFiltro ? "Quita algún filtro o busca otra cosa." : "Toca un mueble en el 3D para guardar algo."}>
          {hayFiltro && <button className="btn sec chico" onClick={() => { setQ(""); setMueble(""); setEstado(""); setTipo(""); }}>Quitar filtros</button>}
        </Vacio>
        : <RejillaProductos items={lista} enCuarto onAbrir={onAbrir} onUbicar={onUbicar} />}
      {hayFiltro && lista.length > 0 && <p className="sub vit-pie-n">Mostrando {lista.length} de {todos.length}</p>}
    </section>
  );
}

export function ordenar(r: ItemVitrina[], orden: Orden) {
  const c = r.slice();
  if (orden === "nombre") c.sort((a, b) => a.p.nombre.localeCompare(b.p.nombre, "es"));
  else if (orden === "mas") c.sort((a, b) => b.aqui - a.aqui);
  else if (orden === "menos") c.sort((a, b) => a.aqui - b.aqui);
  else c.sort((a, b) => PESO[a.est] - PESO[b.est] || a.aqui - b.aqui);
  return c;
}
export { ORDEN };
export type { Orden };

/** Las tarjetas en rejilla. */
export function RejillaProductos({ items, enCuarto, onAbrir, onUbicar }: { items: ItemVitrina[]; enCuarto?: boolean; onAbrir: (codigo: string) => void; onUbicar?: (mueble: string) => void }) {
  const { api } = useDatos();
  const operar = useOperar();
  const carrito = useCarrito();
  const puedeOperar = api.puede("admin", "directivo", "staff", "mentor");
  const precio = useMemo(() => new Map(api.costos.map((c) => [c.producto, c.precio_venta])), [api.costos]);
  return (
    <ul className="vit-rejilla">
      {items.map(({ p, aqui, est, lugares }) => {
        const fuera = api.fuera(p);
        const pv = p.se_vende ? precio.get(p.codigo) : null;
        const accion = p.tipo_bien === "consumible" ? "sacar" : "prestar";
        return (
          <li key={p.codigo} className={`vit-tarjeta est-${est}`}>
            <button type="button" className="vit-foto" onClick={() => onAbrir(p.codigo)} aria-label={`Ver la ficha de ${p.nombre}`}>
              <IconoProducto p={p} tam={92} />
              <span className={`vit-estado ${est}`}>{est === "agotado" ? "Agotado" : est === "bajo" ? "Queda poco" : "Disponible"}</span>
              {p.tipo_bien === "activo" && <span className="vit-sello">Equipo</span>}
              {pv != null && <span className="vit-precio">Bs {Number(pv).toFixed(0)}</span>}
            </button>
            <div className="vit-cuerpo">
              <h3 title={p.nombre}>{p.nombre}</h3>
              <p className="vit-spec">{p.especificacion || api.subcategorias.find((s) => s.codigo === p.subcategoria)?.nombre || p.codigo}</p>
              <p className="vit-cant"><b className="cifra">{aqui}</b><span>{unidades(aqui, p.unidad)} {enCuarto ? "aquí" : "en casa"}</span>{fuera > 0 && <small>· {fuera} prestado{fuera > 1 ? "s" : ""}</small>}</p>
              {lugares.length > 0 && (
                <div className="vit-lugares">
                  {lugares.slice(0, 2).map((l) => onUbicar
                    ? <button key={l.corto} type="button" className="vit-lugar" onClick={() => onUbicar(l.mueble)} aria-label={`Ver ${l.corto} en el 3D`}><Icono n="pin" s={13} /><span>{l.corto}</span></button>
                    : <span key={l.corto} className="vit-lugar"><Icono n="pin" s={13} /><span>{l.corto}</span></span>)}
                  {lugares.length > 2 && <span className="vit-lugar mas">+{lugares.length - 2}</span>}
                </div>
              )}
            </div>
            <div className="vit-pie">
              <button type="button" className="btn sec chico" onClick={() => onAbrir(p.codigo)}>Ver ficha</button>
              {puedeOperar && aqui > 0 && <button type="button" className="btn chico" onClick={() => operar({ tipo: accion, producto: p.codigo })}>{accion === "sacar" ? "Sacar" : "Prestar"}</button>}
              {puedeOperar && carrito && api.enCasa(p) > (carrito.items.get(p.codigo) ?? 0) && (
                <button type="button" className={`btn sec chico vit-carro${carrito.items.has(p.codigo) ? " en" : ""}`} onClick={() => carrito.agregar(p.codigo)} aria-label={`Agregar ${p.nombre} al carrito`} title="Agregar al carrito">
                  <Icono n="carrito" s={17} />{carrito.items.has(p.codigo) && <b>{carrito.items.get(p.codigo)}</b>}
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
