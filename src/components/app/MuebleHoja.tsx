"use client";

import { useRef, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useDatos } from "@/lib/datos";
import { actualizar, borrar, insertar, llamar, subirFoto } from "@/lib/acciones";
import { TIPOS_MUEBLE, type Activo, type Caja, type Mueble } from "@/lib/tipos";
import { hace, fechaCorta, plural } from "@/lib/util";
import { CajaIso, Icono, IconoProducto } from "./iconos";
import { Campo, Cantidad, Chips, Falta, Hoja, Insignia, Mantener, Segmentado, useAviso, useRevisar } from "./ui";
import { SelectorLugar, lugarVacio, useOperar, type Lugar } from "./Operar";
import { buscar, camposProducto } from "@/lib/buscar";
import { Parecido } from "./Elegir";

const TAM_CAJA: Record<string, number> = { S: 15, M: 20, L: 27 }; // S, M y L: así lo guarda la base
const TAMANOS = [{ v: "S", l: "Pequeña" }, { v: "M", l: "Mediana" }, { v: "L", l: "Grande" }];
const COLORES = ["#c8a06a", "#dfe9f7", "#2f6bff", "#222222", "#e0262e", "#2ea84a", "#ffd000", "#cfe8ff"];
const TIPOS_CAJA = [["caja", "Caja"], ["maleta", "Maleta o estuche"], ["organizador", "Organizador"], ["carton", "Cartón"], ["frasco", "Tarro"]] as const;

export function MuebleHoja({ mueble: m, cajaId, onCerrar }: { mueble: Mueble; cajaId: string | null; onCerrar: () => void }) {
  const { api } = useDatos();
  const aviso = useAviso();
  const [cajaSel, setCajaSel] = useState<string | null>(cajaId);
  const [poner, setPoner] = useState<{ lado: number; nivel: number; pos: number } | null>(null);
  const esStaff = api.puede("admin", "directivo", "staff");
  const filas = api.stockDeMueble.get(m.id) ?? [];
  const caja = cajaSel ? api.caja.get(cajaSel) : undefined;
  const verificar = async () => {
    const r = await llamar<number>("stock_verificar", { p_stocks: filas.map((s) => s.id) });
    aviso(r.ok ? `Verificaste ${plural(filas.length, "lugar", "lugares")}.` : r.error, { tono: r.ok ? "ok" : "error" });
  };
  return (
    <>
      <Hoja abierta onCerrar={onCerrar} ancha titulo={`${m.codigo ?? TIPOS_MUEBLE[m.tipo]}${m.nombre ? ` · ${m.nombre}` : ""}`} sub={`${TIPOS_MUEBLE[m.tipo]} · ${api.ambiente.get(m.ambiente)?.nombre}`}
        pie={esStaff && filas.length > 0 ? <button className="btn sec" onClick={() => void verificar()}><Icono n="check" s={18} />Todo está en su lugar</button> : undefined}>
        {m.tipo === "mesa" ? <Mesa m={m} onCaja={setCajaSel} onPoner={(nivel) => setPoner({ lado: 1, nivel, pos: 1 })} cajaId={cajaId} />
          : m.tipo === "silla" || m.tipo === "tv" || m.tipo === "pizarra" ? <p className="sub">Este mueble no guarda cosas. Si quieres mover o cambiar su tamaño, usa “Acomodar” en el cuarto.</p>
          : <Estante m={m} onCaja={setCajaSel} onPoner={(lado, nivel, pos) => setPoner({ lado, nivel, pos })} />}
        {m.activo_codigo && <ActivoFijo codigo={m.activo_codigo} />}
      </Hoja>
      {caja && <CajaPanel caja={caja} onCerrar={() => setCajaSel(null)} />}
      {poner && <PonerAqui m={m} {...poner} onCerrar={() => setPoner(null)} />}
    </>
  );
}

function ActivoFijo({ codigo }: { codigo: string }) {
  const { api } = useDatos();
  const a = api.activo.get(codigo), p = a && api.producto.get(a.producto);
  if (!a || !p) return null;
  return <div className="tarjeta-int"><IconoProducto p={p} tam={32} /><div><b>{p.nombre}</b><div className="sub">{a.codigo} · {a.estado}</div></div></div>;
}

// ---------- estante: vista de frente ----------
function Estante({ m, onCaja, onPoner }: { m: Mueble; onCaja: (id: string) => void; onPoner: (lado: number, nivel: number, pos: number) => void }) {
  const { api } = useDatos();
  const router = useRouter();
  const esStaff = api.puede("admin", "directivo", "staff");
  const [lado, setLado] = useState(1);
  const filas = (api.stockDeMueble.get(m.id) ?? []).filter((s) => s.cantidad > 0);
  const cajas = api.cajasDeMueble.get(m.id) ?? [];
  const niveles = m.tipo === "zona_piso" || m.niveles.length === 0 ? [1] : m.niveles.map((n) => n || 1);
  const ir = (cod: string) => router.push(`/inventario?p=${encodeURIComponent(cod)}`);

  return (
    <div className="pila">
      {m.dos_lados && <Segmentado etiqueta="Lado" valor={String(lado)} onCambio={(v) => setLado(Number(v))} opciones={[{ v: "1", l: "Lado 1" }, { v: "2", l: "Lado 2" }]} />}
      <div className={`estante${m.tipo === "zona_piso" ? " piso" : ""}`}>
        {[...niveles].map((slots, i) => ({ slots, nivel: i + 1 })).reverse().map(({ slots, nivel }) => (
          <div key={nivel} className="estante-nivel">
            <span className="estante-n" aria-hidden="true">{m.tipo === "zona_piso" ? "Piso" : `N${nivel}`}</span>
            <div className="estante-celdas" style={{ gridTemplateColumns: `repeat(${Math.max(1, slots)}, minmax(0, 1fr))` }}>
              {Array.from({ length: Math.max(1, slots) }, (_, k) => k + 1).map((pos) => {
                const items = filas.filter((s) => s.lado === lado && s.nivel === nivel && s.posicion === pos && !s.caja_id);
                const cs = cajas.filter((c) => c.lado === lado && c.nivel === nivel && c.posicion === pos);
                const vacio = items.length === 0 && cs.length === 0;
                return (
                  <div key={pos} className={`celda${vacio ? " vacia" : ""}`}>
                    {cs.map((c) => (
                      <button key={c.id} type="button" className={`celda-caja${c.fuera_desde ? " fuera" : ""}`} onClick={() => onCaja(c.id)}>
                        <CajaIso color={c.color} tipo={c.tipo} tam={46} fuera={!!c.fuera_desde} /><span>{c.nombre}</span>
                        <small>{c.fuera_desde ? `Con ${c.fuera_con}` : plural((api.stockDeCaja.get(c.id) ?? []).length, "cosa", "cosas").replace(/^0 cosas$/, "vacía")}</small>
                      </button>
                    ))}
                    {items.map((s) => { const p = api.producto.get(s.producto); if (!p) return null; const est = api.estado(p); return (
                      <button key={s.id} type="button" className="celda-prod" onClick={() => ir(p.codigo)} title={`${p.nombre} · ${s.cantidad}`}>
                        <IconoProducto p={p} tam={34} /><span>{p.nombre}</span><b className={est === "agotado" ? "ag" : est === "bajo" ? "bj" : ""}>{s.cantidad}</b>
                      </button>); })}
                    {vacio && (esStaff ? <button type="button" className="celda-mas" onClick={() => onPoner(lado, nivel, pos)} aria-label={`Poner algo en el nivel ${nivel}, lugar ${pos}`}><Icono n="mas" s={18} /></button> : <span className="celda-nada">vacío</span>)}
                    {!vacio && esStaff && <button type="button" className="celda-mas chica" onClick={() => onPoner(lado, nivel, pos)} aria-label="Poner otra cosa aquí"><Icono n="mas" s={14} /></button>}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------- mesa: vista desde arriba ----------
function Mesa({ m, onCaja, onPoner, cajaId }: { m: Mueble; onCaja: (id: string) => void; onPoner: (nivel: number) => void; cajaId: string | null }) {
  const { api, recargar } = useDatos();
  const aviso = useAviso();
  const router = useRouter();
  const esStaff = api.puede("admin", "directivo", "staff");
  const [nivel, setNivel] = useState(1);
  const [local, setLocal] = useState<Record<string, { x: number; y: number }>>({});
  const ref = useRef<HTMLDivElement>(null);
  const geoAr = m.ancho * (api.ambientes.length ? 1.45 : 1.45) / Math.max(1, m.fondo);
  const cajas = (api.cajasDeMueble.get(m.id) ?? []).filter((c) => c.nivel === nivel);
  const todas = api.cajasDeMueble.get(m.id) ?? [];
  const activos = (api.activosDeMueble.get(m.id) ?? []).filter((a) => a.codigo !== m.activo_codigo);
  const n1 = todas.filter((c) => c.nivel === 1).length, n2 = todas.filter((c) => c.nivel === 2).length;

  const auto = (i: number, total: number) => ({ x: 14 + (i * 72) / Math.max(1, total - 1 || 1), y: 84 });
  const posDe = (c: Caja, i: number, total: number) => local[c.id] ?? (c.pos_x != null && c.pos_y != null ? { x: c.pos_x, y: c.pos_y } : auto(i, total));
  const sinPos = cajas.filter((c) => c.pos_x == null);

  const arrastrar = (e: React.PointerEvent, id: string, tipo: "caja" | "activo", inicial: { x: number; y: number }, clic: () => void) => {
    const el = e.currentTarget as HTMLElement;
    if (!esStaff) { clic(); return; }
    const marco = ref.current!.getBoundingClientRect();
    el.setPointerCapture(e.pointerId);
    const x0 = e.clientX, y0 = e.clientY; let movido = false; let ult = inicial;
    const mover = (ev: PointerEvent) => {
      if (!movido && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
      movido = true;
      ult = { x: Math.max(12, Math.min(88, Math.round(((ev.clientX - marco.left) / marco.width) * 1000) / 10)), y: Math.max(16, Math.min(76, Math.round(((ev.clientY - marco.top) / marco.height) * 1000) / 10)) };
      setLocal((l) => ({ ...l, [id]: ult }));
    };
    const soltar = async () => {
      el.removeEventListener("pointermove", mover); el.removeEventListener("pointerup", soltar);
      if (!movido) { clic(); return; }
      const r = tipo === "caja" ? await llamar("caja_mover", { p_caja: id, p_mueble: m.id, p_lado: 1, p_nivel: nivel, p_posicion: 1, p_x: ult.x, p_y: ult.y }) : await actualizar("activos", { pos_x: ult.x, pos_y: ult.y }, { codigo: id });
      if (!r.ok) { aviso(r.error, { tono: "error" }); setLocal((l) => Object.fromEntries(Object.entries(l).filter(([k]) => k !== id))); } else { await recargar(); }
    };
    el.addEventListener("pointermove", mover); el.addEventListener("pointerup", soltar);
  };

  return (
    <div className="pila">
      <Chips etiqueta="Dónde en la mesa" valor={String(nivel)} onCambio={(v) => setNivel(Number(v))} opciones={[{ v: "1", l: "Encima", n: n1 }, { v: "2", l: "Debajo", n: n2 }]} />
      <div className={`mesa-vista nivel-${nivel}${m.forma === "oval" ? " oval" : ""}${m.forma === "L" ? ` ele esq-${m.esquina ?? "bl"}` : ""}`} ref={ref} style={{ aspectRatio: String(Math.min(2.4, Math.max(0.55, geoAr))) }}>
        {nivel === 2 && <span className="mesa-debajo">Debajo de la mesa</span>}
        {cajas.map((c) => {
          const p = posDe(c, sinPos.indexOf(c), sinPos.length);
          const px = TAM_CAJA[c.tamano ?? "M"] ?? 20;
          return (
            <div key={c.id} role="button" tabIndex={0} className={`mesa-caja${c.fuera_desde ? " fuera" : ""}${cajaId === c.id ? " pulso" : ""}${esStaff ? " arrastrable" : ""}`} style={{ left: `${p.x}%`, top: `${p.y}%`, ["--t" as string]: `${px}cqw` }}
              onPointerDown={(e) => arrastrar(e, c.id, "caja", p, () => onCaja(c.id))} onKeyDown={(e) => { if (e.key === "Enter") onCaja(c.id); }} aria-label={`${c.nombre}${c.fuera_desde ? `, afuera con ${c.fuera_con}` : ""}`}>
              <CajaIso color={c.color} tipo={c.tipo} tam={96} fuera={!!c.fuera_desde} />
              <span className="mesa-etq">{c.nombre}{c.fuera_desde && <small>Con {c.fuera_con}{c.fuera_vuelve_el ? ` · vuelve ${fechaCorta(c.fuera_vuelve_el)}` : ""}</small>}</span>
            </div>
          );
        })}
        {nivel === 1 && activos.filter((a) => a.pos_x != null).map((a) => {
          const p = api.producto.get(a.producto); const l = local[a.codigo] ?? { x: a.pos_x!, y: a.pos_y! };
          return p ? <div key={a.codigo} className={`mesa-activo${esStaff ? " arrastrable" : ""}`} style={{ left: `${l.x}%`, top: `${l.y}%` }} onPointerDown={(e) => arrastrar(e, a.codigo, "activo", l, () => router.push(`/inventario?p=${encodeURIComponent(p.codigo)}`))}><IconoProducto p={p} tam={64} /><span className="mesa-etq">{a.codigo}</span></div> : null;
        })}
        {cajas.length === 0 && !activos.length && <span className="mesa-vacia">No hay nada {nivel === 1 ? "encima" : "debajo"}</span>}
      </div>
      {esStaff && <div className="fila"><button className="btn sec" onClick={() => onPoner(nivel)}><Icono n="mas" s={18} />Poner una caja</button><span className="sub">Arrastra las cajas para dejarlas donde están en la mesa.</span></div>}
      {activos.some((a) => a.pos_x == null) && <p className="sub">También hay {activos.filter((a) => a.pos_x == null).map((a) => api.producto.get(a.producto)?.nombre).join(", ")} en esta mesa (sin posición).</p>}
    </div>
  );
}

// ---------- panel de una caja ----------
export function CajaPanel({ caja: c0, onCerrar }: { caja: Caja; onCerrar: () => void }) {
  const { api, recargar } = useDatos();
  const aviso = useAviso();
  const operar = useOperar();
  const router = useRouter();
  const [vista, setVista] = useState<"contenido" | "editar" | "mover">("contenido");
  const c = api.caja.get(c0.id) ?? c0;
  const filas = api.stockDeCaja.get(c.id) ?? [];
  const esStaff = api.puede("admin", "directivo", "staff");
  const puede = api.puede("admin", "directivo", "staff", "mentor");
  const m = api.mueble.get(c.mueble_id);
  const [nuevo, setNuevo] = useState(false);
  const [f, setF] = useState({ nombre: c.nombre, tipo: c.tipo, color: c.color ?? "#c8a06a", tamano: c.tamano ?? "M", medidas: c.medidas ?? "", foto_url: c.foto_url ?? "" });
  const [dest, setDest] = useState<Lugar>(lugarVacio(m?.ambiente ?? "D"));

  const [ocupado, setOcupado] = useState(false);
  const { error, revisar } = useRevisar({ nombre: f.nombre.trim().length < 2 && "Escribe el nombre de la caja." });
  const mov = useRevisar({ destino: !dest.mueble && "Elige el mueble adonde va la caja." });
  const unaVez = async (f: () => Promise<unknown>) => { setOcupado(true); try { await f(); } finally { setOcupado(false); } };
  const guardar = async () => {
    const r = await actualizar("cajas", { nombre: f.nombre.trim(), tipo: f.tipo, color: f.color, tamano: f.tamano, medidas: f.medidas.trim() || null, foto_url: f.foto_url || null }, { id: c.id });
    if (!r.ok) return aviso(r.error, { tono: "error" });
    aviso("Caja guardada."); await recargar(); setVista("contenido");
  };
  const mover = async () => {
    const dm = api.mueble.get(dest.mueble); if (!dm) return;
    const r = await llamar("caja_mover", { p_caja: c.id, p_mueble: dm.id, p_lado: dest.lado, p_nivel: dest.nivel, p_posicion: dest.pos, p_x: dm.tipo === "mesa" ? 50 : null, p_y: dm.tipo === "mesa" ? 50 : null });
    if (!r.ok) return aviso(r.error, { tono: "error" });
    aviso(`${c.nombre} ahora está en ${dm.codigo}.`); await recargar(); onCerrar(); router.replace(`/plano/${dm.ambiente}?m=${dm.id}&c=${c.id}`);
  };
  const subir = async (file?: File) => { if (!file) return; const r = await subirFoto(file, "cajas"); if (r.ok && r.datos) setF((x) => ({ ...x, foto_url: r.datos! })); else if (!r.ok) aviso(r.error, { tono: "error" }); };
  const eliminar = async () => {
    const r = await borrar("cajas", { id: c.id });
    if (!r.ok) return aviso(filas.length ? "Primero saca lo que tiene adentro." : r.error, { tono: "error" });
    aviso("Caja borrada."); await recargar(); onCerrar();
  };

  return (
    <Hoja abierta onCerrar={onCerrar} titulo={c.nombre} sub={`${c.codigo}${c.medidas ? ` · ${c.medidas}` : ""}`}
      pie={puede && vista === "contenido" ? (c.fuera_desde ? <button className="btn" onClick={() => operar({ tipo: "caja-volver", cajaId: c.id })}>Ya volvió</button> : <button className="btn" onClick={() => operar({ tipo: "caja-llevar", cajaId: c.id })}><Icono n="prestamos" s={18} />Llevarme la caja</button>) : undefined}>
      <div className="caja-cab">
        {c.foto_url ? // eslint-disable-next-line @next/next/no-img-element
<img src={c.foto_url} alt="" width={84} height={84} className="caja-foto" /> : <CajaIso color={c.color} tipo={c.tipo} tam={84} fuera={!!c.fuera_desde} />}
        <div>
          {c.fuera_desde ? <Insignia tono="aviso" icono="reloj">Afuera con {c.fuera_con} · {hace(c.fuera_desde)}</Insignia> : <Insignia tono="ok" icono="check">En su lugar</Insignia>}
          <p className="sub" style={{ margin: "8px 0 0" }}>{api.lugarTexto(c.mueble_id, c.lado, c.nivel, c.posicion)}</p>
          {c.fuera_vuelve_el && <p className="sub" style={{ margin: 0 }}>Vuelve el {fechaCorta(c.fuera_vuelve_el)}</p>}
        </div>
      </div>
      {esStaff && <Segmentado etiqueta="Qué ver" valor={vista} onCambio={setVista} opciones={[{ v: "contenido", l: "Adentro" }, { v: "editar", l: "Datos" }, { v: "mover", l: "Mover" }]} />}

      {vista === "contenido" && (
        <>
          {filas.length === 0 ? <p className="sub">Esta caja está vacía en el sistema.</p> : (
            <div className="lista">{filas.map((s) => { const p = api.producto.get(s.producto); return p ? (
              <div key={s.id} className="fila-item" style={{ cursor: "default" }}><IconoProducto p={p} tam={38} /><div><span className="t">{p.nombre}</span><span className="s">{p.especificacion ?? p.codigo}</span></div>
                <div className="fila junto"><b className="cifra">{s.cantidad}</b>{puede && <button className="btn chico sec" onClick={() => operar({ tipo: p.tipo_bien === "reutilizable" ? "prestar" : "sacar", producto: p.codigo, stockId: s.id })}>Sacar</button>}</div></div>) : null; })}</div>
          )}
          {esStaff && <button className="btn sec" onClick={() => setNuevo(true)}><Icono n="mas" s={18} />Poner algo adentro</button>}
          {nuevo && m && <PonerAqui m={m} lado={c.lado} nivel={c.nivel} pos={c.posicion} caja={c.id} soloProducto onCerrar={() => setNuevo(false)} />}
        </>
      )}

      {vista === "editar" && (
        <div className="pila">
          <Campo etiqueta="Nombre" error={error("nombre")}><input type="text" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></Campo>
          <Campo etiqueta="Qué clase de caja es"><Chips etiqueta="Clase" valor={f.tipo} onCambio={(v) => setF({ ...f, tipo: v })} opciones={TIPOS_CAJA.map(([v, l]) => ({ v, l }))} /></Campo>
          <Campo etiqueta="Tamaño en la mesa"><Chips etiqueta="Tamaño" valor={f.tamano} onCambio={(v) => setF({ ...f, tamano: v })} opciones={TAMANOS} /></Campo>
          <Campo etiqueta="Color"><div className="colores">{COLORES.map((col) => <button key={col} type="button" aria-label={col} aria-pressed={f.color === col} className={f.color === col ? "on" : ""} style={{ background: col }} onClick={() => setF({ ...f, color: col })} />)}</div></Campo>
          <Campo etiqueta="Medidas (opcional)"><input type="text" value={f.medidas} placeholder="Ej.: 40 × 30 × 20 cm" onChange={(e) => setF({ ...f, medidas: e.target.value })} /></Campo>
          <div className="fila"><label className="btn sec chico"><Icono n="camara" s={16} />{f.foto_url ? "Cambiar foto" : "Poner foto"}<input type="file" accept="image/*" capture="environment" hidden onChange={(e) => void subir(e.target.files?.[0])} /></label>{f.foto_url && <button className="btn fantasma chico" onClick={() => setF({ ...f, foto_url: "" })}>Quitar</button>}</div>
          <button className="btn" onClick={() => { if (revisar()) void unaVez(guardar); }} disabled={ocupado} aria-busy={ocupado}>{ocupado ? "Guardando…" : "Guardar"}</button>
          <Mantener onConfirmar={() => void eliminar()}>Mantén apretado para borrar la caja</Mantener>
        </div>
      )}

      {vista === "mover" && (
        <div className="pila">
          <p className="sub" style={{ margin: 0 }}>Lo que tiene adentro se va con ella.</p>
          <Falta error={mov.error("destino")} />
          <SelectorLugar valor={dest} onCambio={setDest} />
          <button className="btn" disabled={ocupado} aria-busy={ocupado} onClick={() => { if (mov.revisar()) void unaVez(mover); }}>Mover aquí</button>
        </div>
      )}
    </Hoja>
  );
}

// ---------- poner algo (un producto o una caja) en un lugar ----------
export function PonerAqui({ m, lado, nivel, pos, caja, soloProducto, onCerrar }: { m: Mueble; lado: number; nivel: number; pos: number; caja?: string; soloProducto?: boolean; onCerrar: () => void }) {
  const { api, recargar } = useDatos();
  const aviso = useAviso();
  const [modo, setModo] = useState<"producto" | "caja">(soloProducto ? "producto" : "producto");
  const [q, setQ] = useState(""); const [sel, setSel] = useState(""); const [cant, setCant] = useState(1);
  const [nombre, setNombre] = useState(""); const [tipo, setTipo] = useState("caja"); const [color, setColor] = useState("#c8a06a"); const [tam, setTam] = useState("M");
  const [envia, setEnvia] = useState(false);
  const { error, intentar } = useRevisar({ producto: modo === "producto" && !sel && "Elige qué producto pones aquí.", nombre: modo === "caja" && nombre.trim().length < 2 && "Escribe el nombre de la caja." });
  const { lista: todos, parecido } = useMemo(() => buscar(api.productos.filter((p) => p.activo && p.tipo_bien !== "activo"), q, (p) => camposProducto(api, p)), [api, q]);
  const lista = todos.slice(0, 30);

  const guardar = async () => {
    setEnvia(true);
    let r;
    if (modo === "producto") r = await llamar("stock_colocar", { p_producto: sel, p_mueble: m.id, p_lado: lado, p_nivel: nivel, p_posicion: pos, p_caja: caja ?? null, p_cantidad: cant, p_motivo: "Puesto desde el plano" });
    else {
      const n = api.cajas.reduce((a, c) => Math.max(a, Number(c.codigo.replace(/\D/g, "")) || 0), 0) + 1;
      r = await insertar("cajas", { codigo: `CJ-${String(n).padStart(4, "0")}`, nombre: nombre.trim(), tipo, color, tamano: tam, mueble_id: m.id, lado, nivel, posicion: pos, pos_x: m.tipo === "mesa" ? 50 : null, pos_y: m.tipo === "mesa" ? 50 : null });
    }
    setEnvia(false);
    if (!r.ok) return aviso(r.error, { tono: "error" });
    aviso(modo === "producto" ? "Listo, ya está en su lugar." : "Caja creada. Arrástrala para acomodarla."); await recargar(); onCerrar();
  };
  return (
    <Hoja abierta onCerrar={onCerrar} titulo="Poner algo aquí" sub={api.lugarTexto(m.id, lado, nivel, pos, caja ?? null)}
      pie={<><button className="btn sec" onClick={onCerrar}>Cancelar</button><button className="btn" disabled={envia} aria-busy={envia} onClick={intentar(guardar)}>Poner</button></>}>
      {!soloProducto && <Segmentado etiqueta="Qué pones" valor={modo} onCambio={setModo} opciones={[{ v: "producto", l: "Un producto" }, { v: "caja", l: "Una caja nueva" }]} />}
      {modo === "producto" ? (
        <>
          <div className="campo-buscar"><Icono n="buscar" s={18} /><input aria-label="Buscar producto" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Busca el producto" autoFocus /></div>
          <Parecido q={q} hay={parecido} />
          <Falta error={error("producto")} />
          <div className="lugares" style={{ maxHeight: 260, overflowY: "auto" }}>{lista.map((p) => <button key={p.codigo} type="button" className={sel === p.codigo ? "on" : ""} onClick={() => setSel(p.codigo)}><span><IconoProducto p={p} tam={28} />{p.nombre}</span><small>{p.codigo}</small></button>)}</div>
          <Campo etiqueta="Cuántos hay"><Cantidad valor={cant} onCambio={setCant} grande /></Campo>
        </>
      ) : (
        <>
          <Campo etiqueta="Nombre de la caja" error={error("nombre")}><input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej.: Caja de herramientas" autoFocus /></Campo>
          <Campo etiqueta="Clase"><Chips etiqueta="Clase" valor={tipo} onCambio={setTipo} opciones={TIPOS_CAJA.map(([v, l]) => ({ v, l }))} /></Campo>
          <Campo etiqueta="Tamaño"><Chips etiqueta="Tamaño" valor={tam} onCambio={setTam} opciones={TAMANOS} /></Campo>
          <Campo etiqueta="Color"><div className="colores">{COLORES.map((col) => <button key={col} type="button" aria-label={col} className={color === col ? "on" : ""} style={{ background: col }} onClick={() => setColor(col)} />)}</div></Campo>
        </>
      )}
    </Hoja>
  );
}

export type { Activo };
