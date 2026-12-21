"use client";

import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import qrcode from "qrcode-generator";
import { Icono, type NombreIcono } from "./iconos";
import { hoyISO, sumarDias, fechaLarga, inicial, unidades } from "@/lib/util";

// ---------- avisos breves ----------
interface Toast { id: number; texto: string; tono: "ok" | "error" | "info"; deshacer?: () => void }
const CtxToast = createContext<(t: string, o?: { tono?: Toast["tono"]; deshacer?: () => void }) => void>(() => {});
export const useAviso = () => useContext(CtxToast);

export function ProveedorAvisos({ children }: { children: ReactNode }) {
  const [lista, setLista] = useState<Toast[]>([]);
  const sig = useRef(1);
  const quitar = useCallback((id: number) => setLista((l) => l.filter((t) => t.id !== id)), []);
  const poner = useCallback((texto: string, o: { tono?: Toast["tono"]; deshacer?: () => void } = {}) => {
    const id = sig.current++;
    setLista((l) => [...l.slice(-2), { id, texto, tono: o.tono ?? "ok", deshacer: o.deshacer }]);
    setTimeout(() => quitar(id), o.deshacer ? 6500 : o.tono === "error" ? 6000 : 3600);
  }, [quitar]);
  return (
    <CtxToast.Provider value={poner}>
      {children}
      <div className="avisos" role="status" aria-live="polite">
        {lista.map((t) => (
          <div key={t.id} className={`aviso aviso-${t.tono}`}>
            <Icono n={t.tono === "error" ? "alerta" : t.tono === "info" ? "info" : "check"} s={18} />
            <span>{t.texto}</span>
            {t.deshacer && <button type="button" onClick={() => { t.deshacer?.(); quitar(t.id); }}>Deshacer</button>}
          </div>
        ))}
      </div>
    </CtxToast.Provider>
  );
}

// ---------- revisar antes de guardar ----------
type Errores = Record<string, string | false | null | undefined>;
/** Revisa un formulario al tocar su botón. Si falta algo lo dice junto al campo, lleva hasta ahí y deja el cursor puesto.
 *  El botón no se apaga por datos que faltan: apagado no explica nada y la persona no sabe qué le falta. */
export function useRevisar(errores: Errores) {
  const [ver, setVer] = useState(false);
  const faltan = Object.values(errores).some(Boolean);
  const error = (k: string) => (ver && errores[k]) || undefined;
  /** Marca lo que falta y devuelve si se puede seguir. */
  const revisar = () => {
    if (!faltan) return true;
    setVer(true);
    requestAnimationFrame(() => requestAnimationFrame(irAlError));
    return false;
  };
  const intentar = (hacer: () => unknown) => () => { if (revisar()) void hacer(); };
  return { error, revisar, intentar, faltan };
}

function irAlError() {
  const hojas = document.querySelectorAll(".hoja");
  const c = (hojas[hojas.length - 1] ?? document).querySelector<HTMLElement>(".con-error");
  if (!c) return;
  const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
  c.scrollIntoView({ block: "center", behavior: quieto ? "auto" : "smooth" });
  // el aviso suelto (Falta) no tiene campo propio: el cursor va a lo primero que se puede tocar debajo
  const tocable = "input:not([type=hidden]):not([type=file]):not([disabled]), select, textarea, button:not([disabled])";
  let blanco = c.querySelector<HTMLElement>(tocable);
  for (let s = c.nextElementSibling; !blanco && s; s = s.nextElementSibling) blanco = s.matches(tocable) ? (s as HTMLElement) : s.querySelector<HTMLElement>(tocable);
  blanco?.focus({ preventScroll: true });
  if (!quieto) { c.classList.remove("sacude"); void c.offsetWidth; c.classList.add("sacude"); }
}

/** Aviso de lo que falta cuando no hay un campo donde ponerlo (una lista para elegir, por ejemplo). */
export function Falta({ error }: { error?: string }) {
  return error ? <div className="campo-grupo con-error"><small className="campo-error" role="alert"><Icono n="alerta" s={15} />{error}</small></div> : null;
}

// ---------- hoja lateral / inferior ----------
let hojasAbiertas = 0;
export function Hoja({ abierta, onCerrar, titulo, sub, children, pie, ancha }: {
  abierta: boolean; onCerrar: () => void; titulo: ReactNode; sub?: ReactNode; children: ReactNode; pie?: ReactNode; ancha?: boolean;
}) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const previo = useRef<Element | null>(null);
  // onCerrar cambia en cada dibujo: si el efecto dependiera de él, cada dato nuevo le quitaría el foco a quien está escribiendo.
  const alCerrar = useRef(onCerrar);
  useEffect(() => { alCerrar.current = onCerrar; }, [onCerrar]);
  useEffect(() => {
    if (!abierta) return;
    previo.current = document.activeElement;
    // con varias hojas una encima de otra, Escape cierra solo la de arriba
    const f = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const todas = document.querySelectorAll(".hoja");
      if (todas[todas.length - 1] === ref.current) { e.preventDefault(); alCerrar.current(); }
    };
    document.addEventListener("keydown", f);
    hojasAbiertas++; document.body.style.overflow = "hidden";
    const t = setTimeout(() => { if (!ref.current?.contains(document.activeElement)) ref.current?.focus(); }, 30);
    return () => {
      clearTimeout(t); document.removeEventListener("keydown", f);
      if (--hojasAbiertas <= 0) { hojasAbiertas = 0; document.body.style.overflow = ""; }
      (previo.current as HTMLElement | null)?.focus?.();
    };
  }, [abierta]);
  if (!abierta || typeof document === "undefined") return null;
  return createPortal(
    <div className="hoja-fondo" onMouseDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
      <div className={`hoja${ancha ? " ancha" : ""}`} role="dialog" aria-modal="true" aria-labelledby={id} ref={ref} tabIndex={-1}>
        <div className="hoja-asa" aria-hidden="true" />
        <header className="hoja-cab">
          <div><h2 id={id}>{titulo}</h2>{sub && <p>{sub}</p>}</div>
          <button type="button" className="btn-icono" onClick={onCerrar} aria-label="Cerrar"><Icono n="cerrar" /></button>
        </header>
        <div className="hoja-cuerpo">{children}</div>
        {pie && <footer className="hoja-pie">{pie}</footer>}
      </div>
    </div>,
    document.body,
  );
}

// ---------- selección ----------
export function Chips<T extends string>({ opciones, valor, onCambio, etiqueta, multi, rotulo }: {
  opciones: { v: T; l: ReactNode; n?: number; tono?: "alerta"; ayuda?: string }[]; valor: T | T[]; onCambio: (v: T) => void; etiqueta?: string; multi?: boolean;
  /** Texto visible que dice de qué trata este grupo de botones. */
  rotulo?: string;
}) {
  const activo = (v: T) => (multi ? (valor as T[]).includes(v) : valor === v);
  const grupo = (
    <div className="chips" role={multi ? "group" : "radiogroup"} aria-label={etiqueta ?? rotulo}>
      {opciones.map((o) => (
        <button key={o.v} type="button" role={multi ? "checkbox" : "radio"} aria-checked={activo(o.v)} title={o.ayuda} className={`chip${activo(o.v) ? " on" : ""}${o.tono ? ` ${o.tono}` : ""}`} onClick={() => onCambio(o.v)}>
          {o.l}{o.n != null && <b>{o.n}</b>}
        </button>
      ))}
    </div>
  );
  return rotulo ? <div className="chips-fila"><span className="rotulo">{rotulo}</span>{grupo}</div> : grupo;
}

/** Pestañas con una pastilla que se desliza al elegir. */
export function Segmentado<T extends string>({ opciones, valor, onCambio, etiqueta }: {
  opciones: { v: T; l: ReactNode; n?: number }[]; valor: T; onCambio: (v: T) => void; etiqueta?: string;
}) {
  const i = Math.max(0, opciones.findIndex((o) => o.v === valor));
  return (
    <div className="seg" role="tablist" aria-label={etiqueta} style={{ ["--n" as string]: opciones.length, ["--i" as string]: i }}>
      <span className="seg-pastilla" aria-hidden="true" />
      {opciones.map((o) => (
        <button key={o.v} type="button" role="tab" aria-selected={o.v === valor} className={o.v === valor ? "on" : ""} onClick={() => onCambio(o.v)}>
          {o.l}{o.n != null && o.n > 0 && <b>{o.n}</b>}
        </button>
      ))}
    </div>
  );
}

export function Cantidad({ valor, onCambio, min = 1, max = 999, unidad, grande }: {
  valor: number; onCambio: (n: number) => void; min?: number; max?: number; unidad?: string; grande?: boolean;
}) {
  const poner = (n: number) => onCambio(Math.max(min, Math.min(max, Math.round(n) || min)));
  // mientras se escribe se respeta lo escrito (también vacío); al salir se muestra el número que quedó
  const [txt, setTxt] = useState<string | null>(null);
  const escribir = (t: string) => {
    const s = t.replace(/\D/g, "").slice(0, 5);
    setTxt(s === "" || (Number(s) >= min && Number(s) <= max) ? s : null);
    if (s !== "") poner(Number(s));
  };
  return (
    <div className={`cantidad${grande ? " grande" : ""}`}>
      <button type="button" onClick={() => poner(valor - 1)} disabled={valor <= min} aria-label="Una menos"><Icono n="menos" /></button>
      <label>
        <input inputMode="numeric" pattern="[0-9]*" value={txt ?? valor} onChange={(e) => escribir(e.target.value)} onBlur={() => setTxt(null)} onFocus={(e) => e.target.select()} aria-label="Cantidad" />
        {unidad && <span>{unidades(valor, unidad)}</span>}
      </label>
      <button type="button" onClick={() => poner(valor + 1)} disabled={valor >= max} aria-label="Una más"><Icono n="mas" /></button>
    </div>
  );
}

/** Campo de número: deja borrar y volver a escribir, y nunca entrega algo fuera del rango. */
export function Numero({ valor, onCambio, min = 0, max = 99999, entero }: { valor: number; onCambio: (n: number) => void; min?: number; max?: number; entero?: boolean }) {
  const [txt, setTxt] = useState<string | null>(null);
  const escribir = (t: string) => {
    let s = t.replace(",", ".").replace(/[^0-9.]/g, "");
    if (entero) s = s.split(".")[0]!;
    setTxt(s);
    const n = Number(s);
    if (s !== "" && Number.isFinite(n)) onCambio(Math.max(min, Math.min(max, n)));
  };
  return <input type="text" inputMode={entero ? "numeric" : "decimal"} value={txt ?? String(valor)} onChange={(e) => escribir(e.target.value)} onBlur={() => setTxt(null)} autoComplete="off" />;
}

/** Para acciones que no se pueden deshacer: hay que mantener apretado. */
export function Mantener({ onConfirmar, children, deshabilitado, antes }: { onConfirmar: () => void; children: ReactNode; deshabilitado?: boolean;
  /** Se pregunta al empezar a apretar: si dice que no, no arranca (sirve para avisar qué falta). */
  antes?: () => boolean;
}) {
  const [p, setP] = useState(0);
  const raf = useRef<number>(0), t0 = useRef(0), alTerminar = useRef(onConfirmar);
  useEffect(() => { alTerminar.current = onConfirmar; }, [onConfirmar]);
  const parar = useCallback(() => { cancelAnimationFrame(raf.current); setP(0); }, []);
  const empezar = () => {
    if (deshabilitado || (antes && !antes())) return;
    t0.current = performance.now();
    const paso = () => {
      const k = Math.min(1, (performance.now() - t0.current) / 900);
      setP(k);
      if (k >= 1) { parar(); alTerminar.current(); } else raf.current = requestAnimationFrame(paso);
    };
    raf.current = requestAnimationFrame(paso);
  };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return (
    <button type="button" className="mantener" disabled={deshabilitado} onPointerDown={empezar} onPointerUp={parar} onPointerLeave={parar} onPointerCancel={parar}
      onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) empezar(); }} onKeyUp={parar} style={{ ["--p" as string]: p }}>
      <span className="mantener-relleno" aria-hidden="true" />
      <span className="mantener-texto"><Icono n="basura" s={18} />{p > 0 ? "Sigue apretando…" : children}</span>
    </button>
  );
}

export function AtajosFecha({ valor, onCambio }: { valor: string; onCambio: (iso: string) => void }) {
  const hoy = hoyISO();
  const finMes = (() => { const d = new Date(hoy + "T12:00:00"); return new Date(d.getFullYear(), d.getMonth() + 1, 0, 12).toISOString().slice(0, 10); })();
  const opciones = [
    { l: "Hoy", sub: "esta noche", v: hoy }, { l: "Mañana", sub: "", v: sumarDias(hoy, 1) },
    { l: "En 3 días", sub: "", v: sumarDias(hoy, 3) }, { l: "Próxima semana", sub: "", v: sumarDias(hoy, 7) },
    { l: "Fin de mes", sub: "", v: finMes },
  ];
  const [otra, setOtra] = useState(false);
  return (
    <div className="atajos">
      <div className="atajos-rejilla">
        {opciones.map((o) => (
          <button key={o.l} type="button" className={!otra && valor === o.v ? "on" : ""} onClick={() => { setOtra(false); onCambio(o.v); }}>
            <b>{o.l}</b><small>{new Intl.DateTimeFormat("es-BO", { day: "numeric", month: "short" }).format(new Date(o.v + "T12:00:00")).replace(".", "")}</small>
          </button>
        ))}
        <button type="button" className={otra ? "on" : ""} onClick={() => setOtra(true)}><b>Otra fecha…</b><small>elegir</small></button>
      </div>
      {otra && <input type="date" className="campo" value={valor} min={hoy} onChange={(e) => e.target.value && onCambio(e.target.value)} aria-label="Fecha en que vuelve" />}
      <p className="atajos-res"><Icono n="reloj" s={16} />Vuelve el <b>{fechaLarga(valor)}</b></p>
    </div>
  );
}

// ---------- piezas chicas ----------
export function Insignia({ tono = "neutro", children, icono }: { tono?: "neutro" | "ok" | "aviso" | "alerta" | "info"; children: ReactNode; icono?: NombreIcono }) {
  return <span className={`insignia ${tono}`}>{icono && <Icono n={icono} s={13} />}{children}</span>;
}

export function Avatar({ nombre, tam = 36, foto }: { nombre: string; tam?: number; foto?: string | null }) {
  const h = [...nombre].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 7);
  // eslint-disable-next-line @next/next/no-img-element
  if (foto) return <img src={foto} alt="" width={tam} height={tam} className="avatar" style={{ width: tam, height: tam }} />;
  return <span className="avatar" style={{ width: tam, height: tam, fontSize: tam * 0.38, background: `oklch(0.9 0.05 ${h})`, color: `oklch(0.34 0.09 ${h})` }} aria-hidden="true">{inicial(nombre)}</span>;
}

export function Vacio({ icono = "inventario", titulo, texto, children }: { icono?: NombreIcono; titulo: string; texto?: string; children?: ReactNode }) {
  return (
    <div className="vacio">
      <span><Icono n={icono} s={28} /></span>
      <h3>{titulo}</h3>
      {texto && <p>{texto}</p>}
      {children}
    </div>
  );
}

export function Campo({ etiqueta, children, ayuda, error }: { etiqueta: string; children: ReactNode; ayuda?: string;
  /** Qué falta o qué está mal (lo da useRevisar). */
  error?: string;
}) {
  const id = useId();
  const caja = useRef<HTMLDivElement>(null);
  // une la etiqueta con su campo: tocar el nombre lo activa y el lector de pantalla lo lee, también el error
  useEffect(() => {
    const el = caja.current?.querySelector<HTMLElement>("input:not([type=hidden]):not([type=file]), select, textarea");
    if (!el) return;
    if (!el.id) el.id = id;
    if (error) { el.setAttribute("aria-invalid", "true"); el.setAttribute("aria-describedby", `${id}-e`); }
    else if (el.getAttribute("aria-describedby") === `${id}-e`) { el.removeAttribute("aria-invalid"); el.removeAttribute("aria-describedby"); }
  });
  return (
    <div className={`campo-grupo${error ? " con-error" : ""}`}>
      <label htmlFor={id}>{etiqueta}</label>
      <div ref={caja}>{children}</div>
      {error && <small className="campo-error" id={`${id}-e`} role="alert"><Icono n="alerta" s={15} />{error}</small>}
      {ayuda && <small>{ayuda}</small>}
    </div>
  );
}

export function Qr({ texto, tam = 140, oscuro = false }: { texto: string; tam?: number; oscuro?: boolean }) {
  const svg = useMemo(() => {
    const q = qrcode(0, "M"); q.addData(texto); q.make();
    return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }).replace("<svg", `<svg role="img" aria-label="Código QR ${texto}"`);
  }, [texto]);
  return <div className={`qr${oscuro ? " oscuro" : ""}`} style={{ width: tam, height: tam }} dangerouslySetInnerHTML={{ __html: svg }} />;
}

export function Esqueleto({ filas = 4 }: { filas?: number }) {
  return <div className="esqueleto" aria-busy="true" aria-label="Cargando">{Array.from({ length: filas }, (_, i) => <span key={i} style={{ ["--i" as string]: i }} />)}</div>;
}
