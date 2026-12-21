"use client";

// Todo el inventario en memoria (son unos cientos de filas) y al día con la base en tiempo real.
// La seguridad no depende de esto: cada consulta pasa por las reglas de la base (RLS).
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { createClient } from "./supabase/client";
import { fijarUsuario } from "./acciones";
import type {
  Activo, Ambiente, Aviso, Caja, Compra, Costo, Cuarto, Kit, KitItem, Movimiento, MovimientoCaja, Mueble, Persona, Prestamo,
  Producto, Rama, Reserva, ReservaItem, Rol, Stock, Subcategoria, Tablet,
} from "./tipos";
import { diasEntre, hoyISO, sumarDias, diaDe } from "./util";

export interface Afuera { activo: string | null; producto: string | null; cantidad: number; vuelve_el: string }

export interface PrestamoVista {
  prestamo: Prestamo; salida: Movimiento | undefined; producto: Producto | undefined; activo: Activo | undefined;
  cantidad: number; persona: Persona | undefined; hizo: Persona | undefined; atrasado: boolean; diasAtraso: number;
  externo: boolean; institucion: string | null;
}

export type EstadoStock = "ok" | "bajo" | "agotado";

interface Estado {
  ambientes: Ambiente[]; ramas: Rama[]; subcategorias: Subcategoria[]; personas: Persona[]; cuartos: Cuarto[];
  tablets: Tablet[]; muebles: Mueble[]; productos: Producto[]; costos: Costo[]; cajas: Caja[]; stock: Stock[];
  activos: Activo[]; movimientos: Movimiento[]; prestamos: Prestamo[]; avisos: Aviso[]; kits: Kit[]; kitItems: KitItem[];
  movCajas: MovimientoCaja[]; conPin: Set<string>; reservas: Reserva[]; reservaItems: ReservaItem[]; compras: Compra[];
  /** Equipos con código que están prestados (la tablet no ve los préstamos, así que se los pide aparte). */
  /** Lo prestado por todos, sin decir quién lo tiene. null: este rol ya ve los préstamos completos. */
  afuera: Afuera[] | null;
}

const VACIO: Estado = {
  ambientes: [], ramas: [], subcategorias: [], personas: [], cuartos: [], tablets: [], muebles: [], productos: [],
  costos: [], cajas: [], stock: [], activos: [], movimientos: [], prestamos: [], avisos: [], kits: [], kitItems: [],
  movCajas: [], conPin: new Set(), afuera: null, reservas: [], reservaItems: [], compras: [],
};

function crearApi(e: Estado, yo: Persona | null) {
  const porId = <T extends { id: string }>(a: T[]) => new Map(a.map((x) => [x.id, x]));
  const mueble = porId(e.muebles), caja = porId(e.cajas), persona = porId(e.personas);
  const producto = new Map(e.productos.map((p) => [p.codigo, p]));
  const activo = new Map(e.activos.map((a) => [a.codigo, a]));
  const ambiente = new Map(e.ambientes.map((a) => [a.letra, a]));
  const rama = new Map(e.ramas.map((r) => [r.codigo, r]));
  const movimiento = new Map(e.movimientos.map((m) => [m.id, m]));
  const stockPorId = porId(e.stock);

  const stockDeMueble = new Map<string, Stock[]>(), stockDeCaja = new Map<string, Stock[]>(), stockDeProducto = new Map<string, Stock[]>();
  for (const s of e.stock) {
    (stockDeMueble.get(s.mueble_id) ?? stockDeMueble.set(s.mueble_id, []).get(s.mueble_id)!).push(s);
    if (s.caja_id) (stockDeCaja.get(s.caja_id) ?? stockDeCaja.set(s.caja_id, []).get(s.caja_id)!).push(s);
    (stockDeProducto.get(s.producto) ?? stockDeProducto.set(s.producto, []).get(s.producto)!).push(s);
  }
  const cajasDeMueble = new Map<string, Caja[]>();
  for (const c of e.cajas) (cajasDeMueble.get(c.mueble_id) ?? cajasDeMueble.set(c.mueble_id, []).get(c.mueble_id)!).push(c);
  const activosDeMueble = new Map<string, Activo[]>(), activosDeProducto = new Map<string, Activo[]>();
  for (const a of e.activos) {
    if (a.mueble_id) (activosDeMueble.get(a.mueble_id) ?? activosDeMueble.set(a.mueble_id, []).get(a.mueble_id)!).push(a);
    (activosDeProducto.get(a.producto) ?? activosDeProducto.set(a.producto, []).get(a.producto)!).push(a);
  }

  const hoy = hoyISO();
  const itemsDeReserva = new Map<string, ReservaItem[]>();
  for (const i of e.reservaItems) (itemsDeReserva.get(i.reserva_id) ?? itemsDeReserva.set(i.reserva_id, []).get(i.reserva_id)!).push(i);
  /** Reservas que siguen apartadas, de hoy en adelante, por fecha y hora. */
  const reservasProximas = e.reservas.filter((r) => r.estado === "apartada" && r.fecha >= hoy)
    .sort((a, b) => (a.fecha + (a.hora_inicio ?? "")).localeCompare(b.fecha + (b.hora_inicio ?? "")));
  /** Cuánto de un producto está apartado para un día (sin contar una reserva, para cuando se edita). */
  const reservadoEl = (producto: string, fecha: string, sin?: string) => e.reservas
    .filter((r) => r.estado === "apartada" && r.fecha === fecha && r.id !== sin)
    .reduce((n, r) => n + (itemsDeReserva.get(r.id) ?? []).filter((i) => i.producto === producto).reduce((k, i) => k + i.cantidad, 0), 0);
  /** Reservas de los próximos días que piden este producto (para avisar antes de prestarlo). */
  const reservasDe = (producto: string, dias = 10) => reservasProximas
    .filter((r) => r.fecha <= sumarDias(hoy, dias))
    .map((r) => ({ r, cantidad: (itemsDeReserva.get(r.id) ?? []).filter((i) => i.producto === producto).reduce((k, i) => k + i.cantidad, 0) }))
    .filter((x) => x.cantidad > 0);
  const abiertos: PrestamoVista[] = e.prestamos.filter((p) => p.devolucion == null).map((p) => {
    const salida = movimiento.get(p.salida);
    const st = salida?.stock_id ? stockPorId.get(salida.stock_id) : undefined;
    const act = salida?.activo ? activo.get(salida.activo) : undefined;
    const prod = act ? producto.get(act.producto) : st ? producto.get(st.producto) : undefined;
    const dias = diasEntre(p.vuelve_el, hoy);
    return {
      prestamo: p, salida, producto: prod, activo: act, cantidad: salida?.cantidad ?? 1,
      persona: p.persona_id ? persona.get(p.persona_id) : undefined, hizo: salida ? persona.get(salida.hizo) : undefined,
      atrasado: dias > 0, diasAtraso: Math.max(0, dias), externo: !!salida?.externo, institucion: salida?.institucion ?? null,
    };
  }).sort((a, b) => a.prestamo.vuelve_el.localeCompare(b.prestamo.vuelve_el));

  const fueraPorProducto = new Map<string, number>(), prestadoActivo = new Map<string, PrestamoVista>();
  for (const v of abiertos) {
    if (v.activo) prestadoActivo.set(v.activo.codigo, v);
  }

  /** Todo lo que está prestado ahora, con el día en que vuelve. */
  const prestadoAhora: Afuera[] = e.afuera ?? abiertos.map((v) => ({ activo: v.activo?.codigo ?? null, producto: v.producto?.codigo ?? null, cantidad: v.cantidad, vuelve_el: v.prestamo.vuelve_el }));
  const activosAfuera = new Set<string>([...prestadoActivo.keys(), ...prestadoAhora.flatMap((x) => x.activo ?? [])]);
  for (const x of prestadoAhora) if (x.producto) fueraPorProducto.set(x.producto, (fueraPorProducto.get(x.producto) ?? 0) + x.cantidad);
  const enCasa = (p: Producto) =>
    p.tipo_bien === "activo"
      ? (activosDeProducto.get(p.codigo) ?? []).filter((a) => !activosAfuera.has(a.codigo)).length
      : (stockDeProducto.get(p.codigo) ?? []).reduce((n, s) => n + s.cantidad, 0);
  const fuera = (p: Producto) => fueraPorProducto.get(p.codigo) ?? 0;
  const total = (p: Producto) => enCasa(p) + fuera(p);
  const estado = (p: Producto): EstadoStock => {
    if (p.stock_minimo === 0) return "ok";
    const n = enCasa(p);
    return n === 0 ? "agotado" : n < p.stock_minimo ? "bajo" : "ok";
  };

  // ---------- dinero ----------
  const costoMapa = new Map(e.costos.map((c) => [c.producto, c.costo_referencia == null ? null : Number(c.costo_referencia)]));
  /** Costo de una unidad en Bs (0 si no se sabe). */
  const costo = (p: Producto | string) => costoMapa.get(typeof p === "string" ? p : p.codigo) ?? 0;
  const comprasDe = new Map<string, Compra[]>();
  for (const c of e.compras) (comprasDe.get(c.producto) ?? comprasDe.set(c.producto, []).get(c.producto)!).push(c);
  for (const l of comprasDe.values()) l.sort((a, b) => b.creado_en.localeCompare(a.creado_en));
  /** Cuánto vale todo lo que hay (en casa y prestado). */
  const valorInventario = e.productos.filter((p) => p.activo).reduce((n, p) => n + costo(p) * total(p), 0);
  /** Cuánto se gastó en compras entre dos fechas (ISO, inclusive). */
  const gastoEntre = (desde: string, hasta: string) => e.compras.filter((c) => diaDe(c.creado_en) >= desde && diaDe(c.creado_en) <= hasta).reduce((n, c) => n + Number(c.total), 0);
  /** Cantidad sugerida para reponer (la misma que usa la lista de compras). */
  const sugerido = (p: Producto) => p.cantidad_reposicion ?? Math.max(1, p.stock_minimo * 2 - enCasa(p));
  const costoReponer = e.productos.filter((p) => p.activo && estado(p) !== "ok").reduce((n, p) => n + costo(p) * sugerido(p), 0);

  const rol: Rol | null = yo?.rol ?? null;
  const puede = (...roles: Rol[]) => rol != null && roles.includes(rol);
  const cuidaCuarto = (letra: string) =>
    puede("admin", "directivo") || (puede("staff") && !!yo && e.cuartos.some((c) => c.persona_id === yo.id && c.ambiente === letra));

  const mantenimientoVencido = e.activos.filter((a) => {
    if (!a.mantenimiento_cada_dias || !a.ultimo_mantenimiento) return false;
    return diasEntre(a.ultimo_mantenimiento, hoy) >= a.mantenimiento_cada_dias;
  });

  /** Dónde está algo, en palabras: "Depósito · D-R1 · nivel 2 · lugar 1 · Cartón A". */
  const lugarTexto = (mueble_id: string | null, lado = 1, nivel = 1, pos = 1, caja_id: string | null = null) => {
    const m = mueble_id ? mueble.get(mueble_id) : undefined;
    if (!m) return "Sin lugar en el plano";
    const amb = ambiente.get(m.ambiente)?.nombre ?? m.ambiente;
    const cel = m.tipo === "mesa"
      ? `${m.codigo ?? "Mesa"} · ${nivel === 2 ? "debajo" : "encima"}`
      : m.tipo === "zona_piso" ? `${m.codigo ?? "Zona"}` : `${m.codigo ?? "Mueble"}${m.dos_lados ? ` · lado ${lado}` : ""} · nivel ${nivel} · lugar ${pos}`;
    const cj = caja_id ? caja.get(caja_id) : undefined;
    return [amb, cel, cj ? cj.nombre : null].filter(Boolean).join(" · ");
  };

  return {
    ...e, yo, rol, puede, cuidaCuarto, hoy,
    mueble, caja, persona, producto, activo, ambiente, rama, movimiento, stockPorId,
    stockDeMueble, stockDeCaja, stockDeProducto, cajasDeMueble, activosDeMueble, activosDeProducto,
    abiertos, atrasados: abiertos.filter((v) => v.atrasado), prestadoActivo, prestadoAhora, activosAfuera, enCasa, fuera, total, estado,
    mantenimientoVencido, lugarTexto, costo, comprasDe, valorInventario, gastoEntre, sugerido, costoReponer, itemsDeReserva, reservasProximas, reservadoEl, reservasDe,
    cajasAfuera: e.cajas.filter((c) => c.fuera_desde),
    tablet: yo ? e.tablets.find((t) => t.user_id === yo.user_id) ?? null : null,
  };
}

export type Api = ReturnType<typeof crearApi>;
interface Ctx { api: Api; cargando: boolean; error: string | null; recargar: () => Promise<void>; enLinea: boolean; /** Si se ve la copia de este aparato, de cuándo es. */ copiaDe: number | null }
const Contexto = createContext<Ctx | null>(null);

export function useDatos() {
  const c = useContext(Contexto);
  if (!c) throw new Error("useDatos va dentro de <ProveedorDatos>");
  return c;
}

/** Si cambia lo que se guarda en la copia sin internet, se sube este número y las copias viejas se ignoran. */
const COPIA_VERSION = 5;

/** Con señal muy mala el pedido puede quedar colgado: pasado este tiempo se muestra la copia y el pedido sigue por detrás. */
const PACIENCIA = 5000;

export function ProveedorDatos({ children }: { children: ReactNode }) {
  const [e, setE] = useState<Estado>(VACIO);
  const [yo, setYo] = useState<Persona | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [enLinea, setEnLinea] = useState(true);
  const sb = useMemo(() => createClient(), []);
  const temporizador = useRef<ReturnType<typeof setTimeout>>(undefined);

  const [copiaDe, setCopiaDe] = useState<number | null>(null);
  const turno = useRef(0), hayDatos = useRef(false), ultima = useRef(0);

  /** Muestra lo último que se guardó en este aparato. Si se sabe quién entró, la copia tiene que ser suya. */
  const usarCopia = useCallback((uid?: string) => {
    if (hayDatos.current) { setEnLinea(false); return true; } // ya hay algo en pantalla: se deja
    try {
      const g = JSON.parse(localStorage.getItem("astra-copia") ?? "null");
      if (g?.v !== COPIA_VERSION || !g?.e || (uid && g.uid !== uid)) return false;
      setE({ ...g.e, afuera: g.e.afuera ?? null, reservas: g.e.reservas ?? [], reservaItems: g.e.reservaItems ?? [], compras: g.e.compras ?? [], conPin: new Set(g.e.conPin) });
      setYo((g.e.personas as Persona[]).find((p) => p.user_id === g.uid) ?? null);
      fijarUsuario(g.uid); hayDatos.current = true;
      setCopiaDe(g.en ?? null); setEnLinea(false); setError(null); setCargando(false);
      return true;
    } catch { return false; /* copia dañada */ }
  }, []);

  const cargar = useCallback(async () => {
    const mio = ++turno.current;
    let uid: string | undefined;
    const demora = setTimeout(() => { if (mio === turno.current) usarCopia(uid); }, navigator.onLine ? PACIENCIA : 0);
    try {
      const { data: claims, error: eSesion } = await sb.auth.getClaims();
      uid = claims?.claims?.sub;
      // sin internet no se puede renovar la sesión, pero eso no es haber salido: se sigue con la copia
      if (!uid && eSesion && (!navigator.onLine || isAuthRetryableFetchError(eSesion) || eSesion.status === 0)) throw new Error("Sin conexión");
      if (!uid) { setError("Sin sesión"); setCargando(false); return; }
      const desde = new Date(Date.now() - 120 * 86400000).toISOString();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const q = <T,>(t: string, f?: (x: any) => any): Promise<T[]> => (f ? f(sb.from(t).select("*")) : sb.from(t).select("*"))// eslint-disable-next-line @typescript-eslint/no-explicit-any
.then((r: any) => {
        if (r.error) throw new Error(`${t}: ${r.error.message}`);
        return r.data as T[];
      });
      const [ambientes, ramas, subcategorias, personas, cuartos, tablets, muebles, productos, costos, cajas, stock, activos,
        movimientos, prestamos, avisos, kits, kitItems, movCajas, pines, reservas, reservaItems, compras] = await Promise.all([
        q<Ambiente>("ambientes", (x) => x.order("letra")), q<Rama>("ramas"), q<Subcategoria>("subcategorias", (x) => x.order("codigo")),
        q<Persona>("personas", (x) => x.order("nombre")), q<Cuarto>("cuartos_a_cargo"), q<Tablet>("tablets"), q<Mueble>("muebles"),
        q<Producto>("productos", (x) => x.order("codigo")), q<Costo>("productos_costos"), q<Caja>("cajas", (x) => x.order("codigo")),
        q<Stock>("stock"), q<Activo>("activos", (x) => x.order("codigo")),
        q<Movimiento>("movimientos", (x) => x.gte("creado_en", desde).order("id", { ascending: false }).limit(1500)),
        q<Prestamo>("prestamos", (x) => x.order("id", { ascending: false }).limit(800)),
        q<Aviso>("avisos", (x) => x.order("id", { ascending: false }).limit(120)), q<Kit>("kits", (x) => x.order("nombre")),
        q<KitItem>("kit_items"), q<MovimientoCaja>("movimientos_caja", (x) => x.order("id", { ascending: false }).limit(150)),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        sb.rpc("personas_con_pin").then((r: any) => (Array.isArray(r.data) ? r.data : []) as string[]),
        q<Reserva>("reservas", (x) => x.gte("fecha", new Date(Date.now() - 60 * 86400000).toISOString().slice(0, 10)).order("fecha")),
        q<ReservaItem>("reserva_items"),
        q<Compra>("compras", (x) => x.gte("creado_en", new Date(Date.now() - 400 * 86400000).toISOString()).order("creado_en", { ascending: false }).limit(2000)),
      ]);
      for (const c of compras) { c.costo_unitario = Number(c.costo_unitario); c.total = Number(c.total); }
      // salidas de préstamos abiertos que quedaron fuera de la ventana de fechas
      const vistos = new Set(movimientos.map((m) => m.id));
      const faltan = prestamos.filter((p) => p.devolucion == null && !vistos.has(p.salida)).map((p) => p.salida);
      if (faltan.length) movimientos.push(...(await q<Movimiento>("movimientos", (x) => x.in("id", faltan))));
      // la base entrega los decimales como texto en algunos casos
      const n = (v: unknown) => (v == null ? null : Number(v));
      for (const m of muebles) { m.x = Number(m.x); m.y = Number(m.y); m.ancho = Number(m.ancho); m.fondo = Number(m.fondo); m.angulo = n(m.angulo); }
      for (const c of cajas) { c.pos_x = n(c.pos_x); c.pos_y = n(c.pos_y); }
      movimientos.sort((a, b) => b.creado_en.localeCompare(a.creado_en) || b.id - a.id);
      for (const a of activos) { a.pos_x = n(a.pos_x); a.pos_y = n(a.pos_y); }
      let afuera: Afuera[] | null = null;
      // Mentores, visitas y tablets no ven los préstamos de otros, pero sí qué equipos no están.
      const miRol = personas.find((p) => p.user_id === uid)?.rol;
      if (miRol === "mentor" || miRol === "consulta") {
        const r = await sb.rpc("material_afuera");
        if (!r.error && Array.isArray(r.data)) afuera = r.data as Afuera[];
      }
      if (mio !== turno.current) return; // llegó otra carga más nueva
      setYo(personas.find((p) => p.user_id === uid) ?? null);
      fijarUsuario(uid); hayDatos.current = true; ultima.current = Date.now(); setEnLinea(true); setCopiaDe(null);
      setE({ ambientes, ramas, subcategorias, personas, cuartos, tablets, muebles, productos, costos, cajas, stock, activos,
        movimientos, prestamos, avisos, kits, kitItems, movCajas, conPin: new Set(pines), afuera, reservas, reservaItems, compras });
      setError(null);
      try { localStorage.setItem("astra-copia", JSON.stringify({ v: COPIA_VERSION, e: { ambientes, ramas, subcategorias, personas, cuartos, tablets, muebles, productos, costos, cajas, stock, activos, movimientos, prestamos, avisos, kits, kitItems, movCajas, conPin: pines, afuera, reservas, reservaItems, compras }, uid, en: Date.now() })); } catch { /* sin espacio: no pasa nada */ }
    } catch (err) {
      if (mio !== turno.current) return;
      if (usarCopia(uid)) return; // sin internet: la última copia guardada en este aparato
      setError(err instanceof Error ? err.message : "No se pudo cargar");
    } finally {
      clearTimeout(demora);
      if (mio === turno.current) setCargando(false);
    }
  }, [sb, usarCopia]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial de datos externos
  useEffect(() => { void cargar(); }, [cargar]);

  useEffect(() => {
    const aviso = () => { clearTimeout(temporizador.current); temporizador.current = setTimeout(() => void cargar(), 600); };
    const canal = sb.channel("inventario-en-vivo");
    for (const tabla of ["stock", "movimientos", "prestamos", "cajas", "avisos", "muebles", "activos", "reservas", "reserva_items", "compras"]) {
      canal.on("postgres_changes", { event: "*", schema: "public", table: tabla }, aviso);
    }
    canal.subscribe();
    const arriba = () => { setEnLinea(true); void cargar(); }, abajo = () => setEnLinea(false);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- estado inicial de la red
    setEnLinea(navigator.onLine);
    window.addEventListener("online", arriba); window.addEventListener("offline", abajo);
    return () => { void sb.removeChannel(canal); clearTimeout(temporizador.current); window.removeEventListener("online", arriba); window.removeEventListener("offline", abajo); };
  }, [sb, cargar]);

  // El aviso de "volvió internet" no siempre llega (wifi sin salida, celular dormido): mientras falte, se prueba solo.
  useEffect(() => {
    if (enLinea) return;
    const i = setInterval(() => { if (document.visibilityState === "visible") void cargar(); }, 15000);
    return () => clearInterval(i);
  }, [enLinea, cargar]);
  // Una app instalada queda abierta por días: al volver a ella se trae lo nuevo.
  useEffect(() => {
    const f = () => { if (document.visibilityState === "visible" && ultima.current && Date.now() - ultima.current > 60000) void cargar(); };
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, [cargar]);

  const api = useMemo(() => crearApi(e, yo), [e, yo]);
  const valor = useMemo(() => ({ api, cargando, error, recargar: cargar, enLinea, copiaDe }), [api, cargando, error, cargar, enLinea, copiaDe]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}
