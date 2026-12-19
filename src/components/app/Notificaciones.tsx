"use client";

// Campana de avisos: lo que alguien tiene que atender, según su rol. Se calcula con los datos en vivo.
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useDatos, type Api } from "@/lib/datos";
import { fechaCorta, hace, plural, sumarDias } from "@/lib/util";
import { Icono, type NombreIcono } from "./iconos";
import { Hoja } from "./ui";
import { cuando, faltantes, horario } from "./Reservas";

export interface Notificacion { id: string; tono: "alerta" | "aviso" | "info" | "ok"; icono: NombreIcono; titulo: string; texto: string; href: string }

export function calcularAvisos(api: Api): Notificacion[] {
  const out: Notificacion[] = [];
  const staff = api.puede("admin", "directivo", "staff");
  const manana = sumarDias(api.hoy, 1);
  const mio = (id: string | null) => !!api.yo && id === api.yo.id;

  for (const v of api.abiertos) {
    if (!staff && !mio(v.prestamo.persona_id)) continue;
    const que = `${v.producto?.nombre ?? "Material"}${v.cantidad > 1 ? ` ×${v.cantidad}` : ""}`;
    if (v.atrasado) out.push({ id: `atr-${v.prestamo.id}-${v.diasAtraso}`, tono: "alerta", icono: "alerta", titulo: `Atrasado: ${que}`, texto: `${v.prestamo.quien} · ${plural(v.diasAtraso, "día", "días")} de atraso`, href: "/prestamos" });
    else if (v.prestamo.vuelve_el === api.hoy) out.push({ id: `hoy-${v.prestamo.id}`, tono: "aviso", icono: "reloj", titulo: `Vuelve hoy: ${que}`, texto: v.prestamo.quien, href: "/prestamos" });
    else if (v.prestamo.vuelve_el === manana) out.push({ id: `man-${v.prestamo.id}`, tono: "info", icono: "reloj", titulo: `Vuelve mañana: ${que}`, texto: v.prestamo.quien, href: "/prestamos" });
  }

  for (const r of api.reservasProximas) {
    if (!staff && !mio(r.persona_id) && !mio(r.creado_por)) continue;
    const faltan = faltantes(api, r);
    const quien = r.persona_id ? api.persona.get(r.persona_id)?.nombre.split(" ")[0] : null;
    if (r.fecha <= sumarDias(api.hoy, 7) && faltan.length) {
      out.push({ id: `rfalta-${r.id}-${faltan.length}`, tono: "alerta", icono: "calendario", titulo: `Falta material para «${r.titulo}»`, texto: `${cuando(r.fecha, api.hoy)} · ${faltan.slice(0, 2).map((f) => `${f.p.nombre} (faltan ${f.falta})`).join(", ")}${faltan.length > 2 ? "…" : ""}`, href: "/reservas" });
    } else if (r.fecha === api.hoy || r.fecha === manana) {
      out.push({ id: `res-${r.id}-${r.fecha}`, tono: "info", icono: "calendario", titulo: `${cuando(r.fecha, api.hoy)}: ${r.titulo}`, texto: `${horario(r)}${quien ? ` · ${quien}` : ""} · prepara ${plural((api.itemsDeReserva.get(r.id) ?? []).length, "cosa", "cosas")}`, href: "/reservas" });
    }
  }

  if (staff) {
    for (const p of api.productos) {
      if (!p.activo) continue;
      if (api.estado(p) === "agotado") out.push({ id: `ago-${p.codigo}`, tono: "alerta", icono: "reponer", titulo: `${p.nombre} se agotó`, texto: p.stock_minimo ? `Mínimo ${p.stock_minimo}` : "No queda ninguno", href: "/reponer" });
    }
    const bajos = api.productos.filter((p) => p.activo && api.estado(p) === "bajo");
    if (bajos.length) out.push({ id: `bajos-${bajos.map((p) => p.codigo).join(".").slice(0, 80)}`, tono: "aviso", icono: "reponer", titulo: `${plural(bajos.length, "producto está", "productos están")} por acabarse`, texto: bajos.slice(0, 3).map((p) => p.nombre).join(", ") + (bajos.length > 3 ? "…" : ""), href: "/reponer" });
    for (const a of api.mantenimientoVencido) {
      out.push({ id: `mant-${a.codigo}-${a.ultimo_mantenimiento}`, tono: "aviso", icono: "llave", titulo: `Toca mantenimiento: ${api.producto.get(a.producto)?.nombre ?? a.codigo}`, texto: `${a.codigo} · último ${fechaCorta(a.ultimo_mantenimiento)}`, href: "/ajustes" });
    }
    for (const c of api.cajasAfuera) {
      if (c.fuera_vuelve_el && c.fuera_vuelve_el < api.hoy) out.push({ id: `caja-${c.id}-${c.fuera_desde}`, tono: "alerta", icono: "caja", titulo: `La caja «${c.nombre}» no volvió`, texto: `La tiene ${c.fuera_con ?? "alguien"} · tenía que volver el ${fechaCorta(c.fuera_vuelve_el)}`, href: `/plano/${api.mueble.get(c.mueble_id)?.ambiente ?? ""}?m=${c.mueble_id}&c=${c.id}` });
    }
    for (const a of api.avisos) {
      if ((a.tipo === "roto" || a.tipo === "falta") && Date.now() - new Date(a.creado_en).getTime() < 14 * 86400000) {
        out.push({ id: `av-${a.id}`, tono: "aviso", icono: "info", titulo: a.tipo === "roto" ? "Volvió algo dañado" : "Falta algo", texto: `${a.mensaje} · ${hace(a.creado_en)}`, href: a.producto ? `/inventario?p=${encodeURIComponent(a.producto)}` : "/inicio" });
      }
    }
  }
  const peso = { alerta: 0, aviso: 1, info: 2, ok: 3 };
  return out.sort((a, b) => peso[a.tono] - peso[b.tono]);
}

// ---------- lo leído se guarda en este aparato ----------
const CLAVE = "astra-avisos-leidos";
const oyentes = new Set<() => void>();
let cache: string | null = null;
const leer = () => { if (cache == null) { try { cache = localStorage.getItem(CLAVE) ?? "[]"; } catch { cache = "[]"; } } return cache; };
const suscribir = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; };
function marcar(ids: string[]) {
  const s = new Set<string>(JSON.parse(leer()));
  ids.forEach((i) => s.add(i));
  cache = JSON.stringify([...s].slice(-400));
  try { localStorage.setItem(CLAVE, cache); } catch { /* sin espacio */ }
  oyentes.forEach((f) => f());
}

export function Campana() {
  const { api, cargando } = useDatos();
  const [abierta, setAbierta] = useState(false);
  const avisos = useMemo(() => calcularAvisos(api), [api]);
  const leidosTxt = useSyncExternalStore(suscribir, leer, () => "[]");
  const leidos = useMemo(() => new Set<string>(JSON.parse(leidosTxt)), [leidosTxt]);
  const nuevos = avisos.filter((a) => !leidos.has(a.id));
  const vistos = useRef<Set<string> | null>(null);

  // Aviso del sistema (si la persona lo activó) cuando aparece algo nuevo con la app abierta.
  useEffect(() => {
    if (cargando) return;
    const ids = new Set(avisos.map((a) => a.id));
    if (vistos.current && typeof Notification !== "undefined" && Notification.permission === "granted") {
      for (const a of avisos) if (!vistos.current.has(a.id) && !leidos.has(a.id) && a.tono !== "info") {
        try { new Notification(a.titulo, { body: a.texto, icon: "/logo-astra.webp", tag: a.id }); } catch { /* el navegador no deja */ }
      }
    }
    vistos.current = ids;
  }, [avisos, cargando, leidos]);

  if (api.tablet) return null;
  return (
    <>
      <button type="button" className="btn-icono campana" onClick={() => setAbierta(true)} aria-label={nuevos.length ? `Avisos: ${nuevos.length} sin leer` : "Avisos"} title="Avisos">
        <Icono n="campana" s={22} />{nuevos.length > 0 && <b>{nuevos.length > 9 ? "9+" : nuevos.length}</b>}
      </button>
      {abierta && <HojaAvisos avisos={avisos} leidos={leidos} onCerrar={() => setAbierta(false)} />}
    </>
  );
}

function HojaAvisos({ avisos, leidos, onCerrar }: { avisos: Notificacion[]; leidos: Set<string>; onCerrar: () => void }) {
  const [permiso, setPermiso] = useState<NotificationPermission | "no">(() => (typeof Notification === "undefined" ? "no" : Notification.permission));
  const sinLeer = avisos.filter((a) => !leidos.has(a.id));
  const pedir = async () => { if (typeof Notification === "undefined") return; setPermiso(await Notification.requestPermission()); };
  return (
    <Hoja abierta onCerrar={onCerrar} titulo="Avisos" sub={sinLeer.length ? plural(sinLeer.length, "sin leer", "sin leer") : "Estás al día"}
      pie={sinLeer.length ? <button className="btn sec" onClick={() => marcar(avisos.map((a) => a.id))}><Icono n="check" s={18} />Marcar todo como leído</button> : undefined}>
      {permiso === "default" && (
        <div className="aviso-permiso">
          <Icono n="campana" s={20} />
          <div><b>¿Te aviso también en este aparato?</b><span>Sale una notificación cuando algo se atrasa o falta material, mientras la app esté abierta.</span></div>
          <button className="btn chico" onClick={() => void pedir()}>Activar</button>
        </div>
      )}
      {avisos.length === 0 ? (
        <div className="vacio"><span><Icono n="check" s={26} /></span><b>Todo en orden</b><p className="sub">Cuando algo se atrase, se agote o falte material para un curso, aparece aquí.</p></div>
      ) : (
        <ul className="avisos-lista">
          {avisos.map((a) => (
            <li key={a.id}>
              <Link href={a.href} className={`aviso-item ${a.tono}${leidos.has(a.id) ? " leido" : ""}`} onClick={() => { marcar([a.id]); onCerrar(); }}>
                <span className="aviso-ico"><Icono n={a.icono} s={18} /></span>
                <span className="aviso-txt"><b>{a.titulo}</b><small>{a.texto}</small></span>
                {!leidos.has(a.id) && <i className="aviso-punto" aria-label="Sin leer" />}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Hoja>
  );
}
