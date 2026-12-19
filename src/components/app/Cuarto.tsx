"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useDatos } from "@/lib/datos";
import { actualizar } from "@/lib/acciones";
import { anguloSilla, geoDe, type CuartoGeo } from "@/lib/plano";
import { GUARDA, TIPOS_MUEBLE, type Caja, type Mueble } from "@/lib/tipos";
import { plural } from "@/lib/util";
import { Icono } from "./iconos";
import { CajaIso, IconoProducto } from "./iconos";
import { Avatar, Chips, Hoja, Insignia, useAviso, Vacio } from "./ui";
import { MuebleHoja } from "./MuebleHoja";
import { FormMueble } from "./FormMueble";
import { Vista3D } from "./Vista3D";
import { VitrinaCuarto } from "./Vitrina";
import { FichaProducto } from "./Inventario";

export function Cuarto({ letra }: { letra: string }) {
  const { api, recargar } = useDatos();
  const aviso = useAviso();
  const router = useRouter();
  const sp = useSearchParams();
  const geo = geoDe(letra);
  const amb = api.ambiente.get(letra);
  const [diseno, setDiseno] = useState(false);
  const [tres, setTres] = useState(true);
  const [nuevo, setNuevo] = useState(false);
  const [ficha, setFicha] = useState<string | null>(null);
  const muebles = useMemo(() => api.muebles.filter((m) => m.ambiente === letra), [api.muebles, letra]);
  const selId = sp.get("m");
  const sel = selId ? api.mueble.get(selId) : undefined;
  const puedeEditar = api.cuidaCuarto(letra);
  const ar = geo?.ar ?? 1.4;
  const resp = api.cuartos.filter((c) => c.ambiente === letra).map((c) => ({ p: api.persona.get(c.persona_id), cargo: c.cargo })).filter((x) => x.p);

  useEffect(() => { if (sp.get("c") && !selId) { const c = api.caja.get(sp.get("c")!); if (c) router.replace(`/plano/${letra}?m=${c.mueble_id}&c=${c.id}`); } }, [sp, selId, api, letra, router]);

  if (!amb) return <div className="pagina"><Vacio icono="plano" titulo="Ese cuarto no existe"><Link className="btn" href="/plano">Volver al plano</Link></Vacio></div>;
  const abrir = (m: Mueble) => { router.replace(`/plano/${letra}?m=${m.id}`, { scroll: false }); };
  const ubicar = (id: string) => { const m = api.mueble.get(id); if (!m) return; abrir(m); document.querySelector(".sala-tarjeta")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); };
  const mesas = muebles.filter((m) => m.tipo === "mesa");
  const mover = async (id: string, x: number, y: number) => { const r = await actualizar("muebles", { x, y }, { id }); if (!r.ok) aviso(r.error, { tono: "error" }); else await recargar(); };

  return (
    <div className="pagina">
      <div className="cuarto-cab">
        <Link href="/plano" className="btn-icono" aria-label="Volver al plano"><Icono n="izq" /></Link>
        <div className="cuarto-titulo"><h2><span className="cuarto-ficha chica">{letra}</span> {amb.nombre}</h2>
          <div className="fila junto sub">{resp.length ? resp.map((r) => <span key={r.p!.id} className="fila junto" style={{ gap: 6 }}><Avatar nombre={r.p!.nombre} tam={22} />{r.p!.nombre.split(" ")[0]}{r.cargo === "suplente" ? " (suplente)" : ""}</span>) : "Sin responsable"}</div>
        </div>
        <div className="seg-mini" role="group" aria-label="Cómo ver el cuarto"><button type="button" aria-pressed={tres} className={tres ? "on" : ""} onClick={() => setTres(true)}>3D</button><button type="button" aria-pressed={!tres} className={!tres ? "on" : ""} onClick={() => setTres(false)}>Plano</button></div>
        {puedeEditar && <div className="fila junto">
          {diseno && <button className="btn sec" onClick={() => setNuevo(true)}><Icono n="mas" s={18} />Mueble</button>}
          <button className={`btn ${diseno ? "" : "sec"}`} onClick={() => setDiseno((d) => !d)}><Icono n="editar" s={18} />{diseno ? "Listo" : "Acomodar"}</button>
        </div>}
      </div>
      {diseno && <p className="aviso-diseno"><Icono n="info" s={18} />Arrastra los muebles para acomodarlos como están en el cuarto de verdad. Toca uno para editar su tamaño o borrarlo.</p>}

      <section className="tarjeta sala-tarjeta">
        {tres
          ? <Vista3D letra={letra} selId={selId} diseno={diseno} onMueble={(id) => { const m = api.mueble.get(id); if (m) abrir(m); }} onMover={(id, x, y) => void mover(id, x, y)} />
          : <div className="sala-marco" style={{ "--ar": ar } as React.CSSProperties}>
            <Sala letra={letra} ar={ar} muebles={muebles} diseno={diseno} selId={selId} cajaId={sp.get("c")} onAbrir={abrir} mesas={mesas} />
          </div>}
        <div className="leyenda">
          <span><i className="l-estante" />Estante o mueble</span><span><i className="l-mesa" />Mesa (se ven las cajas)</span><span><i className="l-pelig" />Hay algo agotado</span><span><i className="l-fuera" />Caja que salió</span>
        </div>
      </section>

      {!diseno && <VitrinaCuarto letra={letra} nombre={amb.nombre} onAbrir={setFicha} onUbicar={ubicar} onCaja={(m, c) => router.replace(`/plano/${letra}?m=${m}&c=${c}`, { scroll: false })} />}
      {ficha && <FichaProducto codigo={ficha} onCerrar={() => setFicha(null)} />}

      {sel && !diseno && <MuebleHoja mueble={sel} cajaId={sp.get("c")} onCerrar={() => router.replace(`/plano/${letra}`, { scroll: false })} />}
      {sel && diseno && <FormMueble mueble={sel} letra={letra} onCerrar={() => router.replace(`/plano/${letra}`, { scroll: false })} />}
      {nuevo && <FormMueble letra={letra} onCerrar={() => setNuevo(false)} />}
    </div>
  );
}

/** El cuarto visto desde arriba, como lo dibuja un arquitecto: piso en metros, paredes gruesas y puertas con su giro. */
function PisoPlano({ g }: { g: CuartoGeo }) {
  const w = g.w * 0.28, h = g.h * 0.206; // el terreno mide 28 × 20,6 m
  const puertas = (g.puertas ?? []).map((p, i) => {
    const vertical = p.lado === "e" || p.lado === "o", largo = vertical ? h : w, an = Math.min(p.ancho ?? 0.9, largo - 0.3);
    const a = Math.max(0.15, Math.min(largo - an - 0.15, p.t * largo - an / 2)), b = a + an;
    const borde = p.lado === "s" ? h : p.lado === "e" ? w : 0, dentro = p.lado === "n" || p.lado === "o" ? an : -an;
    const pt = (lo: number, pr: number) => (vertical ? `${(borde + pr).toFixed(3)} ${lo.toFixed(3)}` : `${lo.toFixed(3)} ${(borde + pr).toFixed(3)}`);
    const fuera = p.lado === "n" || p.lado === "o" ? -0.06 : 0.06; // el muro va por fuera del piso
    const giro = (p.lado === "n" || p.lado === "e") ? 0 : 1;
    return <g key={i}><path className="pl-hueco" d={`M${pt(a, fuera)}L${pt(b, fuera)}`} />{!p.abierta && <><path className="pl-giro" d={`M${pt(b, 0)}A${an} ${an} 0 0 ${giro ? 0 : 1} ${pt(a, dentro)}`} /><path className="pl-hoja" d={`M${pt(a, 0)}L${pt(a, dentro)}`} /></>}</g>;
  });
  const lineas = (n: number, largo: number, f: (k: number) => string) => Array.from({ length: Math.floor(n / 0.5) }, (_, k) => <path key={k} className={k % 2 ? "pl-metro" : undefined} d={f((k + 1) * 0.5)} />);
  return (
    <svg className="sala-piso" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
      <rect className="pl-piso" width={w} height={h} />
      <g className="pl-grilla">{lineas(w, h, (k) => `M${k} 0V${h}`)}{lineas(h, w, (k) => `M0 ${k}H${w}`)}</g>
      <rect className="pl-muro" x="-.06" y="-.06" width={w + 0.12} height={h + 0.12} />
      {puertas}
    </svg>
  );
}

function Sala({ letra, ar, muebles, diseno, selId, cajaId, onAbrir, mesas }: { letra: string; ar: number; muebles: Mueble[]; diseno: boolean; selId: string | null; cajaId: string | null; onAbrir: (m: Mueble) => void; mesas: Mueble[] }) {
  const { recargar } = useDatos();
  const aviso = useAviso();
  const geo = geoDe(letra);
  const [mov, setMov] = useState<{ id: string; x: number; y: number } | null>(null);

  const empezar = (e: React.PointerEvent, m: Mueble) => {
    if (!diseno) return;
    const marco = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
    const el = e.currentTarget as HTMLElement; el.setPointerCapture(e.pointerId);
    const dx = (e.clientX - marco.left) / marco.width * 100 - m.x, dy = (e.clientY - marco.top) / marco.height * 100 - m.y;
    let ult = { x: m.x, y: m.y };
    const mover = (ev: PointerEvent) => {
      ult = { x: Math.max(0, Math.min(100 - m.ancho, Math.round(((ev.clientX - marco.left) / marco.width * 100 - dx) * 10) / 10)), y: Math.max(0, Math.min(100 - m.fondo, Math.round(((ev.clientY - marco.top) / marco.height * 100 - dy) * 10) / 10)) };
      setMov({ id: m.id, ...ult });
    };
    const soltar = async () => {
      el.removeEventListener("pointermove", mover); el.removeEventListener("pointerup", soltar);
      if (Math.abs(ult.x - m.x) > 0.2 || Math.abs(ult.y - m.y) > 0.2) {
        const r = await actualizar("muebles", { x: ult.x, y: ult.y }, { id: m.id });
        if (!r.ok) aviso(r.error, { tono: "error" }); else await recargar();
      } else onAbrir(m);
      setMov(null);
    };
    el.addEventListener("pointermove", mover); el.addEventListener("pointerup", soltar);
  };

  return (
    <div className="sala" style={{ aspectRatio: String(ar) }} id="sala">
      <PisoPlano g={geo} />
      {muebles.map((m) => {
        const p = mov?.id === m.id ? mov : m;
        const estilo: React.CSSProperties = { left: `${p.x}%`, top: `${p.y}%`, width: `${m.ancho}%`, height: `${m.fondo}%` };
        if (m.tipo === "silla") {
          const ang = m.angulo ?? anguloSilla(m, mesas, ar);
          return <div key={m.id} id={"mueble-" + m.id} className={`m-silla${diseno ? " mover" : ""}`} style={{ ...estilo, "--ang": `${ang}deg` } as React.CSSProperties} onPointerDown={(e) => empezar(e, m)} aria-hidden="true"><span /></div>;
        }
        if (m.tipo === "tv" || m.tipo === "pizarra") return <div key={m.id} className={`m-${m.tipo}${diseno ? " mover" : ""}`} style={estilo} onPointerDown={(e) => empezar(e, m)} title={m.nombre ?? m.codigo ?? ""} />;
        return <MuebleSala key={m.id} m={m} estilo={estilo} diseno={diseno} activo={selId === m.id} cajaId={cajaId} onClick={() => onAbrir(m)} onPointerDown={(e) => empezar(e, m)} />;
      })}
    </div>
  );
}

function MuebleSala({ m, estilo, diseno, activo, cajaId, onClick, onPointerDown }: { m: Mueble; estilo: React.CSSProperties; diseno: boolean; activo: boolean; cajaId: string | null; onClick: () => void; onPointerDown: (e: React.PointerEvent) => void }) {
  const { api } = useDatos();
  const guarda = GUARDA.has(m.tipo);
  const filas = api.stockDeMueble.get(m.id) ?? [];
  const unidades = filas.reduce((n, s) => n + s.cantidad, 0);
  const alerta = filas.some((s) => { const p = api.producto.get(s.producto); return p && api.estado(p) === "agotado"; });
  const cajas = api.cajasDeMueble.get(m.id) ?? [];
  const activos = api.activosDeMueble.get(m.id) ?? [];
  const clase = `t-${m.tipo}${m.forma === "gabinete" ? " gabinete" : ""} m-${m.tipo === "mesa" ? "mesa" : guarda ? (m.tipo === "zona_piso" ? "zona" : "estante") : "otro"}${diseno ? " mover" : ""}${activo ? " sel" : ""}${alerta ? " alerta" : ""}${m.forma === "oval" ? " oval" : ""}${m.forma === "L" ? ` ele esq-${m.esquina ?? "bl"}` : ""}`;
  const etiqueta = m.codigo ?? m.nombre ?? TIPOS_MUEBLE[m.tipo];
  const mesa = m.tipo === "mesa";
  const libres = mesa ? cajas.filter((c) => c.nivel === 1) : [];
  return (
    <button type="button" id={"mueble-" + m.id} className={clase} style={estilo} onClick={diseno ? undefined : onClick} onPointerDown={onPointerDown} aria-label={`${etiqueta}${m.nombre ? ` ${m.nombre}` : ""}${unidades ? `, ${unidades} cosas` : ""}`}>
      {m.tipo !== "mesa" && m.niveles.length > 0 && <span className={`m-niveles${m.fondo > m.ancho ? " alto" : ""}`} aria-hidden="true">{Array.from({ length: Math.max(...m.niveles) }, (_, i) => <i key={i} />)}</span>}
      {mesa && libres.map((c) => <span key={c.id} className={`m-caja-mini${cajaId === c.id ? " pulso" : ""}${c.fuera_desde ? " fuera" : ""}`} style={{ left: `${c.pos_x ?? 50}%`, top: `${c.pos_y ?? 50}%`, background: c.fuera_desde ? "transparent" : c.color ?? "#c8a06a" }} />)}
      {mesa && activos.filter((a) => a.pos_x != null).map((a) => <span key={a.codigo} className="m-activo-mini" style={{ left: `${a.pos_x}%`, top: `${a.pos_y}%` }} />)}
      <span className="m-etq">{etiqueta}</span>
      {(unidades > 0 || (mesa && cajas.length > 0)) && !diseno && <span className="m-cuenta">{mesa ? plural(cajas.length, "caja", "cajas") : unidades}</span>}
      {alerta && <span className="m-punto" aria-hidden="true" />}
    </button>
  );
}

export { CajaIso, IconoProducto, Chips, Hoja, Insignia };
export type { Caja };
