"use client";

// Carrito: juntar varias cosas de la tienda y sacarlas de una vez, o apartarlas para un curso.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useDatos } from "@/lib/datos";
import { llamar } from "@/lib/acciones";
import { hoyISO, plural, sumarDias } from "@/lib/util";
import { Icono, IconoProducto } from "./iconos";
import { AtajosFecha, Avatar, Campo, Cantidad, Chips, Hoja, useAviso, useRevisar } from "./ui";
import { SelectorPersona } from "./Operar";
import { FormReserva } from "./Reservas";

interface CtxCarrito {
  items: Map<string, number>;
  poner: (codigo: string, n: number) => void;
  agregar: (codigo: string) => void;
  quitar: (codigo: string) => void;
  vaciar: () => void;
  abrir: () => void;
}
const Ctx = createContext<CtxCarrito | null>(null);
export const useCarrito = () => useContext(Ctx);
const CLAVE = "astra-carrito";

export function ProveedorCarrito({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Map<string, number>>(() => new Map());
  const [abierto, setAbierto] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- se lee lo guardado en este aparato al entrar
  useEffect(() => { try { setItems(new Map(JSON.parse(localStorage.getItem(CLAVE) ?? "[]"))); } catch { /* nada guardado */ } }, []);
  const guardar = useCallback((m: Map<string, number>) => { try { localStorage.setItem(CLAVE, JSON.stringify([...m])); } catch { /* sin espacio */ } return m; }, []);
  const poner = useCallback((c: string, n: number) => setItems((m) => { const x = new Map(m); if (n <= 0) x.delete(c); else x.set(c, n); return guardar(x); }), [guardar]);
  const agregar = useCallback((c: string) => setItems((m) => guardar(new Map(m).set(c, (m.get(c) ?? 0) + 1))), [guardar]);
  const quitar = useCallback((c: string) => setItems((m) => { const x = new Map(m); x.delete(c); return guardar(x); }), [guardar]);
  const vaciar = useCallback(() => setItems(guardar(new Map())), [guardar]);
  const abrir = useCallback(() => setAbierto(true), []);
  const valor = useMemo(() => ({ items, poner, agregar, quitar, vaciar, abrir }), [items, poner, agregar, quitar, vaciar, abrir]);
  return (
    <Ctx.Provider value={valor}>
      {children}
      <BotonCarrito />
      {abierto && <HojaCarrito onCerrar={() => setAbierto(false)} />}
    </Ctx.Provider>
  );
}

function BotonCarrito() {
  const c = useCarrito()!;
  const { api } = useDatos();
  if (!api.puede("admin", "directivo", "staff", "mentor") || api.tablet) return null;
  const n = [...c.items.values()].reduce((a, b) => a + b, 0);
  if (!n) return null;
  return (
    <button type="button" className="carrito-flotante" onClick={c.abrir} aria-label={`Abrir el carrito: ${plural(n, "cosa", "cosas")}`}>
      <Icono n="carrito" s={22} /><span>Carrito</span><b>{n}</b>
    </button>
  );
}

function HojaCarrito({ onCerrar }: { onCerrar: () => void }) {
  const c = useCarrito()!;
  const { api, recargar } = useDatos();
  const aviso = useAviso();
  const esMentor = api.rol === "mentor";
  const [persona, setPersona] = useState(esMentor ? api.yo?.id ?? "" : "");
  const [nombre, setNombre] = useState(esMentor ? api.yo?.nombre ?? "" : "");
  const [uso, setUso] = useState("");
  const [rama, setRama] = useState(api.yo?.rama ?? "");
  const lista = [...c.items.entries()].map(([codigo, n]) => ({ p: api.producto.get(codigo), n })).filter((x) => x.p);
  const hayQueVuelve = lista.some((x) => x.p!.tipo_bien !== "consumible");
  const [vuelve, setVuelve] = useState(sumarDias(hoyISO(), 1));
  const [enviando, setEnviando] = useState(false);
  const [reservar, setReservar] = useState(false);
  const faltan = lista.filter((x) => api.enCasa(x.p!) < x.n);
  const listo = lista.length > 0 && faltan.length === 0;
  const { error, intentar } = useRevisar({ quien: nombre.trim().length < 2 && "Elige para quién es o escribe la actividad." });

  const sacar = async () => {
    setEnviando(true);
    const r = await llamar<number>("carrito_sacar", {
      p_items: lista.map((x) => ({ producto: x.p!.codigo, cantidad: x.n })), p_para: nombre.trim(),
      p_persona: persona && persona !== "__otra" ? persona : null, p_uso: uso.trim() || null, p_rama: rama || null, p_vuelve: hayQueVuelve ? vuelve : null,
    }, { cola: `${plural(lista.length, "cosa", "cosas")} del carrito para ${nombre.trim()}` });
    setEnviando(false);
    if (!r.ok) { aviso(r.error, { tono: "error" }); return; }
    aviso(r.enCola ? "Sin internet: queda guardado y se enviará solo." : `Listo: salieron ${plural(lista.length, "cosa", "cosas")} para ${nombre.trim()}.`, { tono: r.enCola ? "info" : "ok" });
    c.vaciar(); await recargar(); onCerrar();
  };

  if (reservar) return <FormReserva inicial={lista.map((x) => ({ producto: x.p!.codigo, cantidad: x.n }))} onCerrar={() => setReservar(false)} onGuardada={() => { c.vaciar(); onCerrar(); }} />;

  return (
    <Hoja abierta onCerrar={onCerrar} titulo="Carrito" sub={lista.length ? `${plural(lista.length, "producto", "productos")} para sacar juntos` : "Vacío"} ancha
      pie={lista.length ? <>
        <button className="btn sec" onClick={() => setReservar(true)}><Icono n="calendario" s={18} />Apartar para un curso</button>
        <button className="btn" disabled={!listo || enviando} aria-busy={enviando} onClick={intentar(sacar)}>{enviando ? "Registrando…" : "Sacar todo ahora"}</button>
      </> : undefined}>
      {lista.length === 0 ? <p className="sub">Agrega cosas desde la tienda con el botón del carrito.</p> : (
        <>
          <div className="lista">
            {lista.map(({ p, n }) => {
              const hay = api.enCasa(p!);
              return (
                <div key={p!.codigo} className="fila-item res-item" style={{ cursor: "default" }}>
                  <IconoProducto p={p!} tam={38} />
                  <div style={{ minWidth: 0 }}><span className="t">{p!.nombre}</span><span className={`s${hay < n ? " res-corto" : ""}`}>{hay < n ? `Solo hay ${hay}` : `Hay ${hay}`} · {p!.tipo_bien === "consumible" ? "se gasta" : "vuelve"}</span></div>
                  <div className="fila junto" style={{ flexWrap: "nowrap" }}>
                    <div style={{ width: 150 }}><Cantidad valor={n} onCambio={(v) => c.poner(p!.codigo, v)} max={Math.max(1, hay)} unidad={p!.unidad} /></div>
                    <button type="button" className="btn-icono" onClick={() => c.quitar(p!.codigo)} aria-label={`Quitar ${p!.nombre}`}><Icono n="cerrar" s={18} /></button>
                  </div>
                </div>
              );
            })}
          </div>
          <button type="button" className="btn fantasma chico" style={{ justifySelf: "start" }} onClick={c.vaciar}>Vaciar carrito</button>
          <Campo etiqueta="Para quién o qué actividad" error={error("quien")}>
            {esMentor ? <div className="fila junto"><Avatar nombre={api.yo!.nombre} tam={30} /><b>{api.yo!.nombre}</b></div>
              : <SelectorPersona valor={persona} onCambio={setPersona} texto={nombre} onTexto={setNombre} />}
          </Campo>
          <Campo etiqueta="Para qué"><input type="text" value={uso} onChange={(e) => setUso(e.target.value)} placeholder="Ej.: taller de cohetes del sábado" /></Campo>
          <Campo etiqueta="Área"><Chips etiqueta="Área" valor={rama} onCambio={(v) => setRama(rama === v ? "" : v)} opciones={api.ramas.filter((r) => r.activa).map((r) => ({ v: r.codigo, l: r.nombre }))} /></Campo>
          {hayQueVuelve && <Campo etiqueta="Lo que se reutiliza vuelve el" ayuda="Lo que se gasta (papel, pegamento…) sale y no vuelve."><AtajosFecha valor={vuelve} onCambio={setVuelve} /></Campo>}
        </>
      )}
    </Hoja>
  );
}
