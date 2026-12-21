"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useDatos } from "@/lib/datos";
import { actualizar, usePwa } from "@/lib/pwa";
import { llamar, salir } from "@/lib/acciones";
import type { Persona, Producto } from "@/lib/tipos";
import { diasEntre, fechaCorta, hoyISO, sumarDias, unidades } from "@/lib/util";
import { Icono } from "./iconos";
import { IconoProducto } from "./iconos";
import { AtajosFecha, Avatar, Cantidad, Insignia, Segmentado } from "./ui";
import { buscar, camposProducto } from "@/lib/buscar";
import { Parecido } from "./Elegir";

interface Sesion { persona: Persona; pin: string }
const INACTIVO_MS = 60_000;

export function Tablet() {
  const { api, enLinea } = useDatos();
  const [ses, setSes] = useState<Sesion | null>(null);
  const [aviso, setAviso] = useState<{ t: string; ok: boolean } | null>(null);
  // La tablet está sola en la pared: si hay versión nueva se actualiza cuando nadie la usa, y no apaga la pantalla.
  const { nueva } = usePwa();
  useEffect(() => { if (nueva && !ses) actualizar(); }, [nueva, ses]);
  useEffect(() => {
    let luz: WakeLockSentinel | null = null, fuera = false;
    const prender = () => { if (document.visibilityState === "visible") void navigator.wakeLock?.request("screen").then((l) => { if (fuera) void l.release(); else luz = l; }).catch(() => null); };
    prender(); document.addEventListener("visibilitychange", prender);
    return () => { fuera = true; document.removeEventListener("visibilitychange", prender); void luz?.release().catch(() => null); };
  }, []);
  const t = api.tablet;
  const amb = t ? api.ambiente.get(t.ambiente) : undefined;

  const msg = useCallback((texto: string, ok = true) => { setAviso({ t: texto, ok }); setTimeout(() => setAviso(null), 3800); }, []);
  if (!t || !amb) return <div className="pagina"><div className="tarjeta"><h2>Esta cuenta no es de una tablet</h2><p className="sub">Las tablets entran con la cuenta que crea el administrador en Personas → Tablets.</p></div></div>;
  return (
    <div className="kiosco">
      <header className="kiosco-cab">
        <Image src="/logo-astra.webp" alt="ASTRA" width={36} height={38} />
        <div><b>{amb.nombre}</b><span>{t.nombre}</span></div>
        {!enLinea && <span className="estado-red"><Icono n="sinred" s={15} />Sin internet</span>}
        <Reloj />
        {ses && <button className="kiosco-salir" onClick={() => setSes(null)}><Icono n="salir" s={20} />Terminé</button>}
      </header>
      {ses ? <Trabajo ses={ses} amb={amb.letra} msg={msg} onSalir={() => setSes(null)} /> : <Quien amb={amb.letra} onEntrar={setSes} />}
      {aviso && <div className={`kiosco-aviso${aviso.ok ? "" : " mal"}`} role="status"><Icono n={aviso.ok ? "check" : "alerta"} s={22} />{aviso.t}</div>}
      <button className="kiosco-cerrar" onClick={() => void salir()} aria-label="Cerrar la sesión de la tablet"><Icono n="candado" s={16} /></button>
    </div>
  );
}

function Reloj() {
  const [h, setH] = useState("");
  useEffect(() => { const f = () => setH(new Intl.DateTimeFormat("es-BO", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/La_Paz" }).format(new Date())); f(); const i = setInterval(f, 15000); return () => clearInterval(i); }, []);
  return <span className="kiosco-reloj">{h}</span>;
}

// ---------- 1. quién eres ----------
function Quien({ amb, onEntrar }: { amb: string; onEntrar: (s: Sesion) => void }) {
  const { api } = useDatos();
  const [elegida, setElegida] = useState<Persona | null>(null);
  const [pin, setPin] = useState(""); const [error, setError] = useState(""); const [mira, setMira] = useState(false);
  const gente = useMemo(() => api.personas.filter((p) => p.activo && p.rol !== "consulta" && api.conPin.has(p.id)).sort((a, b) => Number(api.cuartos.some((c) => c.persona_id === b.id && c.ambiente === amb)) - Number(api.cuartos.some((c) => c.persona_id === a.id && c.ambiente === amb)) || a.nombre.localeCompare(b.nombre, "es")), [api, amb]);

  const probar = useCallback(async (p: string) => {
    if (!elegida || mira) return;
    setMira(true); setError("");
    const r = await llamar<boolean>("tablet_pin_ok", { p_persona: elegida.id, p_pin: p });
    setMira(false);
    if (r.ok && r.datos === true) return onEntrar({ persona: elegida, pin: p });
    setPin(""); setError(!r.ok ? r.error : "PIN incorrecto");
  }, [elegida, mira, onEntrar]);

  const tecla = (d: string) => { if (mira) return; const n = (pin + d).slice(0, 6); setPin(n); setError(""); if (n.length === 4) void probar(n); };
  if (!elegida) return (
    <main className="kiosco-cuerpo">
      <h1>¿Quién eres?</h1>
      <div className="kiosco-gente">{gente.map((p) => <button key={p.id} onClick={() => { setElegida(p); setPin(""); setError(""); }}><Avatar nombre={p.nombre} tam={76} foto={p.foto_url} /><b>{p.nombre.split(" ")[0]}</b><small>{p.nombre.split(" ").slice(1).join(" ")}</small></button>)}</div>
      {gente.length === 0 && <p className="sub">Nadie tiene PIN todavía. El administrador lo pone en Personas.</p>}
    </main>
  );
  return (
    <main className="kiosco-cuerpo kiosco-pin">
      <Avatar nombre={elegida.nombre} tam={84} foto={elegida.foto_url} />
      <h1>Hola, {elegida.nombre.split(" ")[0]}</h1>
      <p className="sub">Pon tu PIN</p>
      <div className={`pin-puntos${error ? " mal" : ""}`} aria-live="polite">{[0, 1, 2, 3].map((i) => <i key={i} className={pin.length > i ? "on" : ""} />)}</div>
      <p className="pin-error" role="alert">{error}</p>
      <div className="teclado">{["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => <button key={d} onClick={() => tecla(d)}>{d}</button>)}
        <button className="aux" onClick={() => setElegida(null)} aria-label="Elegir a otra persona"><Icono n="izq" s={26} /></button><button onClick={() => tecla("0")}>0</button><button className="aux" onClick={() => setPin(pin.slice(0, -1))} aria-label="Borrar"><Icono n="cerrar" s={26} /></button></div>
    </main>
  );
}

// ---------- 2. qué haces ----------
function Trabajo({ ses, amb, msg, onSalir }: { ses: Sesion; amb: string; msg: (t: string, ok?: boolean) => void; onSalir: () => void }) {
  const { api, recargar } = useDatos();
  const [vista, setVista] = useState<"sacar" | "devolver">("sacar");
  const [q, setQ] = useState(""); const [prod, setProd] = useState<Producto | null>(null);
  const reloj = useRef<ReturnType<typeof setTimeout>>(undefined);
  const reiniciar = useCallback(() => { clearTimeout(reloj.current); reloj.current = setTimeout(onSalir, INACTIVO_MS); }, [onSalir]);
  useEffect(() => { reiniciar(); const ev = ["pointerdown", "keydown"] as const; ev.forEach((e) => window.addEventListener(e, reiniciar)); return () => { clearTimeout(reloj.current); ev.forEach((e) => window.removeEventListener(e, reiniciar)); }; }, [reiniciar]);

  // La tablet no puede leer los préstamos de nadie: se los pide a la base con el PIN de quien está aquí.
  const [filas, setFilas] = useState<{ id: number; vuelve_el: string; cantidad: number; activo: string | null; producto: string | null }[] | null>(null);
  const traer = useCallback(async () => {
    const r = await llamar<NonNullable<typeof filas>>("tablet_prestamos", { p_persona: ses.persona.id, p_pin: ses.pin });
    if (r.ok && Array.isArray(r.datos)) setFilas(r.datos);
  }, [ses.persona.id, ses.pin]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial desde la base
  useEffect(() => { void traer(); }, [traer]);
  const mios = useMemo(() => (filas ?? []).map((f) => {
    const dias = diasEntre(f.vuelve_el, hoyISO());
    return { prestamo: { id: f.id, vuelve_el: f.vuelve_el }, producto: f.producto ? api.producto.get(f.producto) : undefined, cantidad: f.cantidad, activo: f.activo ? { codigo: f.activo } : null, atrasado: dias > 0, diasAtraso: Math.max(0, dias) };
  }), [filas, api.producto]);
  const aqui = useMemo(() => {
    const enCuarto = new Set(api.stock.filter((s) => api.mueble.get(s.mueble_id)?.ambiente === amb && s.cantidad > 0).map((s) => s.producto));
    for (const a of api.activos) if (a.mueble_id && api.mueble.get(a.mueble_id)?.ambiente === amb) enCuarto.add(a.producto);
    return api.productos.filter((p) => p.activo && enCuarto.has(p.codigo));
  }, [api, amb]);
  // sin escribir nada: lo de este cuarto; al buscar: todo ASTRA
  const { lista, parecido } = useMemo(() => buscar(q.trim() ? api.productos.filter((p) => p.activo) : aqui, q, (p) => camposProducto(api, p)), [api, aqui, q]);

  const devolver = async (id: number) => {
    const r = await llamar("tablet_mov_devolver", { p_hizo: ses.persona.id, p_pin: ses.pin, p_prestamo: id, p_estado: "bueno", p_nota: null });
    if (!r.ok) return msg(r.error, false);
    msg("Devuelto. ¡Gracias!"); void recargar(); void traer();
  };

  return (
    <main className="kiosco-cuerpo kiosco-trabajo">
      <div className="kiosco-saludo"><Avatar nombre={ses.persona.nombre} tam={48} /><div><b>{ses.persona.nombre}</b><span>{mios.length ? `Tienes ${mios.length} cosa${mios.length > 1 ? "s" : ""} prestada${mios.length > 1 ? "s" : ""}` : filas ? "No debes nada" : "Buscando lo que tienes…"}</span></div></div>
      <Segmentado etiqueta="Qué haces" valor={vista} onCambio={setVista} opciones={[{ v: "sacar", l: "Sacar o prestar" }, { v: "devolver", l: "Devolver", n: mios.filter((m) => m.atrasado).length }]} />
      {vista === "sacar" ? (
        <>
          <div className="kiosco-buscar"><Icono n="buscar" s={24} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="¿Qué necesitas?" aria-label="Buscar material" autoComplete="off" /></div>
          <Parecido q={q} hay={parecido} />
          <div className="kiosco-rejilla">{lista.slice(0, 60).map((p) => { const n = api.enCasa(p), est = api.estado(p); return (
            <button key={p.codigo} disabled={n === 0} onClick={() => setProd(p)} className={n === 0 ? "agotado" : ""}>
              <IconoProducto p={p} tam={72} /><b>{p.nombre}</b><small>{n === 0 ? "Agotado" : `${n} ${unidades(n, p.unidad)}`}</small>{est === "bajo" && <Insignia tono="aviso">Poco</Insignia>}
            </button>); })}{lista.length === 0 && <p className="sub">No encontré nada con eso.</p>}</div>
        </>
      ) : mios.length === 0 ? <p className="kiosco-vacio"><Icono n="check" s={40} />No tienes nada para devolver.</p> : (
        <div className="kiosco-lista">{mios.map((v) => <div key={v.prestamo.id} className="kiosco-fila">{v.producto && <IconoProducto p={v.producto} tam={56} />}<div><b>{v.producto?.nombre}{v.cantidad > 1 ? ` ×${v.cantidad}` : ""}{v.activo ? ` · ${v.activo.codigo}` : ""}</b><span>{v.atrasado ? `Atrasado ${v.diasAtraso} día${v.diasAtraso > 1 ? "s" : ""}` : `Vuelve el ${fechaCorta(v.prestamo.vuelve_el)}`}</span></div><button className="btn grande" onClick={() => void devolver(v.prestamo.id)}>Ya lo devolví</button></div>)}</div>
      )}
      {prod && <Retirar p={prod} ses={ses} onCerrar={() => setProd(null)} onTraer={traer} msg={msg} />}
    </main>
  );
}

function Retirar({ p, ses, onCerrar, onTraer, msg }: { p: Producto; ses: Sesion; onCerrar: () => void; onTraer: () => void; msg: (t: string, ok?: boolean) => void }) {
  const { api, recargar } = useDatos();
  const esActivo = p.tipo_bien === "activo";
  const filas = (api.stockDeProducto.get(p.codigo) ?? []).filter((s) => s.cantidad > 0).sort((a, b) => b.cantidad - a.cantidad);
  const libres = (api.activosDeProducto.get(p.codigo) ?? []).filter((a) => !api.activosAfuera.has(a.codigo) && !/^(baja|da[nñ]ado|roto|perdido|en reparaci)/i.test(a.estado));
  const [modo, setModo] = useState<"sacar" | "prestar">(esActivo || p.tipo_bien === "reutilizable" ? "prestar" : "sacar");
  const [cant, setCant] = useState(1); const [vuelve, setVuelve] = useState(sumarDias(hoyISO(), 1)); const [env, setEnv] = useState(false);
  const [lugar, setLugar] = useState(filas[0]?.id ?? ""); const [unidad, setUnidad] = useState(libres[0]?.codigo ?? "");
  const max = esActivo ? 1 : filas.find((s) => s.id === lugar)?.cantidad ?? 0;
  const ok = async () => {
    setEnv(true);
    const r = await llamar("tablet_mov_registrar", { p_hizo: ses.persona.id, p_pin: ses.pin, p_tipo: modo === "prestar" ? "prestamo" : "salida", p_stock: esActivo ? null : lugar, p_activo: esActivo ? unidad : null, p_cantidad: esActivo ? 1 : cant, p_para: ses.persona.nombre, p_persona: ses.persona.id, p_rama: ses.persona.rama, p_vuelve: modo === "prestar" ? vuelve : null });
    setEnv(false);
    if (!r.ok) return msg(r.error, false);
    msg(modo === "prestar" ? `Anotado: ${p.nombre}, vuelve el ${fechaCorta(vuelve)}.` : `Anotado: ${cant} de ${p.nombre}.`); void recargar(); onTraer(); onCerrar();
  };
  return (
    <div className="hoja-fondo" onMouseDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
      <div className="hoja kiosco-hoja" role="dialog" aria-modal="true" aria-label={p.nombre}>
        <header className="hoja-cab"><div className="fila" style={{ flexWrap: "nowrap" }}><IconoProducto p={p} tam={64} /><div><h2>{p.nombre}</h2><p>{p.especificacion ?? p.codigo}</p></div></div><button className="btn-icono" onClick={onCerrar} aria-label="Cerrar"><Icono n="cerrar" /></button></header>
        <div className="hoja-cuerpo">
          {!esActivo && p.tipo_bien !== "reutilizable" && <Segmentado etiqueta="Qué pasa" valor={modo} onCambio={setModo} opciones={[{ v: "sacar", l: "Lo gasto" }, { v: "prestar", l: "Lo devuelvo" }]} />}
          {esActivo ? (libres.length === 0 ? <p className="sub">No hay unidades libres ahora.</p> : <div className="lugares">{libres.map((u) => <button key={u.codigo} className={u.codigo === unidad ? "on" : ""} onClick={() => setUnidad(u.codigo)}><span>{u.codigo}{u.notas ? ` · ${u.notas}` : ""}</span></button>)}</div>)
            : <>{filas.length > 1 && <div className="lugares">{filas.map((s) => <button key={s.id} className={s.id === lugar ? "on" : ""} onClick={() => { setLugar(s.id); setCant(1); }}><span><Icono n="pin" s={15} />{api.lugarTexto(s.mueble_id, s.lado, s.nivel, s.posicion, s.caja_id)}</span><b>{s.cantidad}</b></button>)}</div>}
              <Cantidad valor={cant} onCambio={setCant} max={Math.max(1, max)} unidad={p.unidad} grande /></>}
          {modo === "prestar" && <AtajosFecha valor={vuelve} onCambio={setVuelve} />}
        </div>
        <footer className="hoja-pie"><button className="btn sec grande" onClick={onCerrar}>Cancelar</button><button className="btn grande" disabled={env || (esActivo ? !unidad : max < 1)} onClick={() => void ok()}>{env ? "Anotando…" : "Listo, anotar"}</button></footer>
      </div>
    </div>
  );
}
