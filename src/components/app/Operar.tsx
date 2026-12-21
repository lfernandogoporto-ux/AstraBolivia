"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useDatos } from "@/lib/datos";
import { llamar } from "@/lib/acciones";
import { GUARDA, type Mueble, type Producto, type Stock, ROLES, TIPOS_MUEBLE } from "@/lib/tipos";
import { bs, fechaCorta, hoyISO, sumarDias } from "@/lib/util";
import { AtajosFecha, Avatar, Campo, Cantidad, Chips, Hoja, Insignia, Mantener, Segmentado, useAviso, useRevisar } from "./ui";
import { IconoProducto, CajaIso } from "./iconos";
import { Icono } from "./iconos";
import { Elegir } from "./Elegir";

export type Accion =
  | { tipo: "sacar"; producto: string; stockId?: string; activo?: string }
  | { tipo: "prestar"; producto: string; stockId?: string; activo?: string }
  | { tipo: "devolver"; prestamo: number }
  | { tipo: "reponer"; producto: string }
  | { tipo: "contar"; stockId: string }
  | { tipo: "baja"; producto: string; stockId?: string }
  | { tipo: "caja-llevar"; cajaId: string }
  | { tipo: "caja-volver"; cajaId: string }
  | { tipo: "kit"; kitId: string };

const Ctx = createContext<(a: Accion) => void>(() => {});
export const useOperar = () => useContext(Ctx);

export function ProveedorOperar({ children }: { children: ReactNode }) {
  const [accion, setAccion] = useState<Accion | null>(null);
  const abrir = useCallback((a: Accion) => setAccion(a), []);
  const cerrar = useCallback(() => setAccion(null), []);
  return (
    <Ctx.Provider value={abrir}>
      {children}
      {accion && <Hojas accion={accion} onCerrar={cerrar} />}
    </Ctx.Provider>
  );
}

function Hojas({ accion, onCerrar }: { accion: Accion; onCerrar: () => void }) {
  switch (accion.tipo) {
    case "sacar": case "prestar": return <SacarPrestar a={accion} onCerrar={onCerrar} />;
    case "devolver": return <Devolver id={accion.prestamo} onCerrar={onCerrar} />;
    case "reponer": return <Reponer producto={accion.producto} onCerrar={onCerrar} />;
    case "contar": return <Contar stockId={accion.stockId} onCerrar={onCerrar} />;
    case "baja": return <Baja a={accion} onCerrar={onCerrar} />;
    case "caja-llevar": return <CajaLlevar id={accion.cajaId} onCerrar={onCerrar} />;
    case "caja-volver": return <CajaVolver id={accion.cajaId} onCerrar={onCerrar} />;
    case "kit": return <KitSacar id={accion.kitId} onCerrar={onCerrar} />;
  }
}

// ---------- piezas ----------
function Cabecera({ p }: { p: Producto }) {
  return (
    <div className="fila" style={{ gap: 14 }}>
      <IconoProducto p={p} tam={52} />
      <div><b style={{ fontSize: 17 }}>{p.nombre}</b><div className="sub">{p.codigo}{p.especificacion ? ` · ${p.especificacion}` : ""}</div></div>
    </div>
  );
}

function ElegirLugar({ filas, valor, onCambio }: { filas: Stock[]; valor: string; onCambio: (id: string) => void }) {
  const { api } = useDatos();
  if (filas.length <= 1 && filas[0]) {
    const s = filas[0];
    return <div className="lugar-uno"><Icono n="pin" s={16} /><span>{api.lugarTexto(s.mueble_id, s.lado, s.nivel, s.posicion, s.caja_id)}</span><b>{s.cantidad}</b></div>;
  }
  return (
    <div className="lugares" role="radiogroup" aria-label="De dónde lo sacas">
      {filas.map((s) => (
        <button key={s.id} type="button" role="radio" aria-checked={s.id === valor} className={s.id === valor ? "on" : ""} onClick={() => onCambio(s.id)}>
          <span><Icono n="pin" s={15} />{api.lugarTexto(s.mueble_id, s.lado, s.nivel, s.posicion, s.caja_id)}</span><b>{s.cantidad}</b>
        </button>
      ))}
    </div>
  );
}

export function SelectorPersona({ valor, onCambio, texto, onTexto }: { valor: string; onCambio: (id: string) => void; texto: string; onTexto: (t: string) => void }) {
  const { api } = useDatos();
  const gente = api.personas.filter((p) => p.activo && p.rol !== "consulta");
  return (
    <div className="pila" style={{ gap: 8 }}>
      <Elegir etiqueta="Persona" vacia="Elige a una persona…" valor={valor} onCambio={(v) => { onCambio(v); const p = api.persona.get(v); onTexto(p ? p.nombre : ""); }}
        libre={(t) => { onCambio("__otra"); onTexto(t); }}
        opciones={[...gente.map((p) => ({ v: p.id, l: p.nombre, s: ROLES[p.rol] })), { v: "__otra", l: "Alguien que no está en la lista" }]} />
      {valor === "__otra" && <input aria-label="Nombre de quien lo lleva" autoComplete="off" type="text" placeholder="Nombre de quien lo lleva…" value={texto} onChange={(e) => onTexto(e.target.value)} autoFocus />}
    </div>
  );
}

function useEnvio(onCerrar: () => void) {
  const aviso = useAviso();
  const [enviando, setEnviando] = useState(false);
  const enviar = async (rpc: string, args: Record<string, unknown>, ok: string, cola?: string) => {
    setEnviando(true);
    const r = await llamar(rpc, args, { cola });
    setEnviando(false);
    if (!r.ok) { aviso(r.error, { tono: "error" }); return false; }
    aviso(r.enCola ? "Sin internet: queda guardado y se enviará solo." : ok, { tono: r.enCola ? "info" : "ok" });
    onCerrar();
    return true;
  };
  return { enviando, enviar };
}

// ---------- sacar o prestar ----------
function SacarPrestar({ a, onCerrar }: { a: Extract<Accion, { tipo: "sacar" | "prestar" }>; onCerrar: () => void }) {
  const { api } = useDatos();
  const prod = api.producto.get(a.producto)!;
  const esActivo = prod.tipo_bien === "activo";
  const filas = useMemo(() => (api.stockDeProducto.get(prod.codigo) ?? []).filter((s) => s.cantidad > 0).sort((x, y) => y.cantidad - x.cantidad), [api, prod.codigo]);
  const libres = useMemo(() => (api.activosDeProducto.get(prod.codigo) ?? []).filter((x) => !api.activosAfuera.has(x.codigo) && !/^(baja|da[nñ]ado|roto|perdido|en reparaci)/i.test(x.estado)), [api, prod.codigo]);
  const esMentor = api.rol === "mentor";
  const [modo, setModo] = useState<"sacar" | "prestar">(esActivo || a.tipo === "prestar" || prod.tipo_bien === "reutilizable" ? "prestar" : "sacar");
  const [stockId, setStockId] = useState(a.stockId ?? filas[0]?.id ?? "");
  const [activoSel, setActivoSel] = useState(a.activo ?? libres[0]?.codigo ?? "");
  const [cant, setCant] = useState(1);
  const [persona, setPersona] = useState(esMentor ? api.yo!.id : "");
  const [nombre, setNombre] = useState(esMentor ? api.yo!.nombre : "");
  const [externo, setExterno] = useState(false);
  const [institucion, setInstitucion] = useState("");
  const [autoriza, setAutoriza] = useState("");
  const [uso, setUso] = useState("");
  const [rama, setRama] = useState(prod.rama ?? api.yo?.rama ?? "");
  const [vuelve, setVuelve] = useState(sumarDias(hoyISO(), 1));
  const { enviando, enviar } = useEnvio(onCerrar);
  const fila = filas.find((s) => s.id === stockId);
  const max = esActivo ? 1 : fila?.cantidad ?? 0;
  const autorizadores = api.personas.filter((p) => p.activo && p.puede_autorizar && p.id !== api.yo?.id);
  const necesitaAut = externo && api.rol !== "admin" && api.rol !== "directivo";
  const sinUnidades = esActivo && libres.length === 0;
  const { error, intentar } = useRevisar({
    unidad: esActivo && !sinUnidades && !activoSel && "Elige cuál unidad se lleva.",
    lugar: !esActivo && !fila && "Elige de dónde sale.",
    quien: nombre.trim().length < 2 && (modo === "prestar" ? "Elige quién se lo lleva o escribe su nombre." : "Elige para quién es o escribe la actividad."),
    institucion: externo && institucion.trim().length < 2 && "Escribe qué institución se lo lleva.",
    autoriza: necesitaAut && !autoriza && "Elige quién autoriza el préstamo.",
  });

  const guardar = () => {
    const tipo = modo === "prestar" ? "prestamo" : "salida";
    return enviar("mov_registrar", {
      p_tipo: tipo, p_stock: esActivo ? null : stockId, p_activo: esActivo ? activoSel : null, p_cantidad: esActivo ? 1 : cant,
      p_para: nombre.trim(), p_persona: persona && persona !== "__otra" ? persona : null, p_externo: externo, p_institucion: externo ? institucion.trim() : null,
      p_uso: uso.trim() || null, p_rama: rama || null, p_autorizado: autoriza || null, p_vuelve: modo === "prestar" ? vuelve : null,
    }, modo === "prestar" ? `Préstamo anotado: ${prod.nombre} para ${nombre.trim()}.` : `${cant === 1 ? "Salió" : "Salieron"} ${cant} de ${prod.nombre}.`,
    `${modo === "prestar" ? "Préstamo" : "Salida"} de ${prod.nombre}`);
  };

  return (
    <Hoja abierta onCerrar={onCerrar} titulo={esActivo ? "Prestar equipo" : modo === "prestar" ? "Prestar" : "Sacar"} sub={prod.nombre}
      pie={<><button className="btn sec" onClick={onCerrar}>Cancelar</button><button className="btn" disabled={enviando || sinUnidades} aria-busy={enviando} onClick={intentar(guardar)}>{enviando ? "Guardando…" : modo === "prestar" ? "Registrar préstamo" : "Registrar salida"}</button></>}>
      <Cabecera p={prod} />
      {!esActivo && prod.tipo_bien !== "reutilizable" && (
        <Segmentado etiqueta="Qué pasa con esto" valor={modo} onCambio={setModo} opciones={[{ v: "sacar", l: "Se usa y no vuelve" }, { v: "prestar", l: "Se presta y vuelve" }]} />
      )}
      {esActivo ? (
        libres.length === 0 ? <p className="sub">No hay unidades disponibles de este equipo ahora mismo.</p> : (
          <Campo etiqueta="Cuál unidad" error={error("unidad")}>
            <div className="lugares">{libres.map((u) => (
              <button key={u.codigo} type="button" className={u.codigo === activoSel ? "on" : ""} onClick={() => setActivoSel(u.codigo)}>
                <span>{u.codigo}{u.notas ? ` · ${u.notas}` : ""}</span><small>{api.lugarTexto(u.mueble_id)}</small>
              </button>))}
            </div>
          </Campo>
        )
      ) : (
        <>
          <Campo etiqueta="De dónde" error={error("lugar")}><ElegirLugar filas={filas} valor={stockId} onCambio={(id) => { setStockId(id); setCant(1); }} /></Campo>
          <Campo etiqueta="Cuántos"><Cantidad valor={cant} onCambio={setCant} max={Math.max(1, max)} unidad={prod.unidad} grande /></Campo>
        </>
      )}
      <AvisoReservas producto={prod.codigo} cuantos={esActivo ? 1 : cant} />
      <Campo etiqueta={modo === "prestar" ? "Quién se lo lleva" : "Para quién o qué actividad"} error={error("quien")}>
        {esMentor ? <div className="fila junto"><Avatar nombre={api.yo!.nombre} tam={32} /><b>{api.yo!.nombre}</b></div>
          : <SelectorPersona valor={persona} onCambio={setPersona} texto={nombre} onTexto={setNombre} />}
      </Campo>
      <Campo etiqueta="Para qué"><input type="text" placeholder="Ej.: taller de cohetes, prototipo, clase" value={uso} onChange={(e) => setUso(e.target.value)} /></Campo>
      <Campo etiqueta="Área"><Chips etiqueta="Área" valor={rama} onCambio={(v) => setRama(rama === v ? "" : v)} opciones={api.ramas.filter((r) => r.activa).map((r) => ({ v: r.codigo, l: r.nombre }))} /></Campo>
      {modo === "prestar" && <Campo etiqueta="Cuándo vuelve"><AtajosFecha valor={vuelve} onCambio={setVuelve} /></Campo>}
      <label className="interruptor">
        <input type="checkbox" checked={externo} onChange={(e) => setExterno(e.target.checked)} />
        <span>Se lo lleva otra institución</span>
      </label>
      {externo && (
        <div className="pila">
          <Campo etiqueta="Institución" error={error("institucion")}><input type="text" value={institucion} onChange={(e) => setInstitucion(e.target.value)} placeholder="Ej.: Colegio San Agustín" /></Campo>
          {necesitaAut && (
            <Campo etiqueta="Quién lo autoriza" error={error("autoriza")} ayuda="Un préstamo fuera de ASTRA necesita la firma de un directivo o del administrador.">
              <Elegir etiqueta="Quién lo autoriza" vacia="Elige…" valor={autoriza} onCambio={setAutoriza} opciones={autorizadores.map((p) => ({ v: p.id, l: p.nombre, s: ROLES[p.rol] }))} />
            </Campo>
          )}
        </div>
      )}
    </Hoja>
  );
}

/** Si el producto está apartado para un curso en los próximos días, lo dice antes de que salga. */
function AvisoReservas({ producto, cuantos }: { producto: string; cuantos: number }) {
  const { api } = useDatos();
  const p = api.producto.get(producto);
  const rs = api.reservasDe(producto);
  if (!p || !rs.length) return null;
  const quedan = api.enCasa(p) - cuantos;
  const porDia = new Map<string, number>();
  for (const x of rs) porDia.set(x.r.fecha, (porDia.get(x.r.fecha) ?? 0) + x.cantidad);
  const pide = Math.max(...porDia.values());
  const choca = quedan < pide;
  return (
    <div className="aviso-reserva" role="status">
      <b><Icono n="calendario" s={16} />{choca ? "Ojo: esto está apartado para un curso" : "Está apartado para un curso"}</b>
      {rs.slice(0, 3).map(({ r, cantidad }) => <span key={r.id}>{cantidad} para «{r.titulo}» el {fechaCorta(r.fecha)}{r.persona_id ? ` (${api.persona.get(r.persona_id)?.nombre.split(" ")[0] ?? ""})` : ""}</span>)}
      {choca && <span>Si sale ahora{quedan < 0 ? "" : `, quedarían ${quedan}`} y no alcanzaría. Que vuelva antes del curso.</span>}
    </div>
  );
}

// ---------- devolver ----------
function Devolver({ id, onCerrar }: { id: number; onCerrar: () => void }) {
  const { api } = useDatos();
  const v = api.abiertos.find((x) => x.prestamo.id === id);
  const [estado, setEstado] = useState<"bueno" | "revisar" | "dañado">("bueno");
  const [nota, setNota] = useState("");
  const { enviando, enviar } = useEnvio(onCerrar);
  if (!v) return null;
  return (
    <Hoja abierta onCerrar={onCerrar} titulo="Devolver" sub={`${v.producto?.nombre ?? "Material"}${v.activo ? ` · ${v.activo.codigo}` : ` × ${v.cantidad}`}`}
      pie={<><button className="btn sec" onClick={onCerrar}>Cancelar</button><button className="btn" disabled={enviando} aria-busy={enviando} onClick={() => enviar("mov_devolver", { p_prestamo: id, p_estado: estado, p_nota: nota.trim() || null }, "Devolución registrada.", `Devolución de ${v.producto?.nombre}`)}>Registrar devolución</button></>}>
      {v.producto && <Cabecera p={v.producto} />}
      <div className="tarjeta-int"><span className="sub">Lo tenía</span><b>{v.prestamo.quien}</b>{v.institucion && <Insignia tono="info">{v.institucion}</Insignia>}{v.atrasado && <Insignia tono="alerta" icono="alerta">{v.diasAtraso} {v.diasAtraso === 1 ? "día" : "días"} de atraso</Insignia>}</div>
      <Campo etiqueta="Cómo volvió">
        <div className="estado-vuelta">
          {([["bueno", "Bien", "check"], ["revisar", "Para revisar", "info"], ["dañado", "Dañado", "alerta"]] as const).map(([k, l, i]) => (
            <button key={k} type="button" className={`${estado === k ? "on" : ""} ${k}`} onClick={() => setEstado(k)}><Icono n={i} s={20} />{l}</button>
          ))}
        </div>
      </Campo>
      {estado !== "bueno" && <Campo etiqueta="Qué pasó" ayuda="Queda un aviso para el staff."><textarea value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ej.: le falta un tornillo, la pantalla tiene una raya" /></Campo>}
    </Hoja>
  );
}

// ---------- reponer ----------
export function SelectorLugar({ valor, onCambio }: { valor: Lugar; onCambio: (l: Lugar) => void }) {
  const { api } = useDatos();
  const muebles = api.muebles.filter((m) => m.ambiente === valor.ambiente && (GUARDA.has(m.tipo) || m.tipo === "mesa")).sort((a, b) => (a.codigo ?? "").localeCompare(b.codigo ?? "", "es", { numeric: true }));
  const m = api.mueble.get(valor.mueble);
  const cajas = m ? (api.cajasDeMueble.get(m.id) ?? []) : [];
  const poner = (c: Partial<Lugar>) => onCambio({ ...valor, ...c });
  const elegirMueble = (id: string) => poner({ mueble: id, lado: 1, nivel: 1, pos: 1, caja: "" });
  return (
    <div className="pila" style={{ gap: 10 }}>
      <div className="dos">
        <select value={valor.ambiente} onChange={(e) => onCambio({ ambiente: e.target.value, mueble: "", lado: 1, nivel: 1, pos: 1, caja: "" })} aria-label="Cuarto">
          {api.ambientes.filter((x) => x.activo).map((x) => <option key={x.letra} value={x.letra}>{x.nombre}</option>)}
        </select>
        <Elegir etiqueta="Mueble" vacia="Mueble…" valor={valor.mueble} onCambio={elegirMueble} opciones={muebles.map((x) => ({ v: x.id, l: `${x.codigo ?? ""}${x.nombre ? ` · ${x.nombre}` : ""}`, s: TIPOS_MUEBLE[x.tipo] }))} />
      </div>
      {m && m.tipo === "mesa" && <Chips etiqueta="Dónde en la mesa" valor={String(valor.nivel)} onCambio={(v) => poner({ nivel: Number(v) })} opciones={[{ v: "1", l: "Encima" }, { v: "2", l: "Debajo" }]} />}
      {m && m.tipo !== "mesa" && m.tipo !== "zona_piso" && (
        <div className="dos" style={{ gridTemplateColumns: m.dos_lados ? "1fr 1fr 1fr" : "1fr 1fr" }}>
          {m.dos_lados && <select value={valor.lado} onChange={(e) => poner({ lado: Number(e.target.value) })} aria-label="Lado"><option value={1}>Lado 1</option><option value={2}>Lado 2</option></select>}
          <select value={valor.nivel} onChange={(e) => poner({ nivel: Number(e.target.value), pos: 1 })} aria-label="Nivel">{m.niveles.map((_, i) => <option key={i} value={i + 1}>Nivel {i + 1}</option>)}</select>
          <select value={valor.pos} onChange={(e) => poner({ pos: Number(e.target.value) })} aria-label="Lugar">{Array.from({ length: m.niveles[valor.nivel - 1] ?? 1 }, (_, i) => <option key={i} value={i + 1}>Lugar {i + 1}</option>)}</select>
        </div>
      )}
      {m && cajas.length > 0 && (
        <select value={valor.caja} onChange={(e) => poner({ caja: e.target.value })} aria-label="Caja"><option value="">Suelto, sin caja</option>{cajas.map((c) => <option key={c.id} value={c.id}>Dentro de {c.nombre}</option>)}</select>
      )}
    </div>
  );
}
export interface Lugar { ambiente: string; mueble: string; lado: number; nivel: number; pos: number; caja: string }
export const lugarVacio = (ambiente = "D"): Lugar => ({ ambiente, mueble: "", lado: 1, nivel: 1, pos: 1, caja: "" });

function Reponer({ producto, onCerrar }: { producto: string; onCerrar: () => void }) {
  const { api } = useDatos();
  const prod = api.producto.get(producto)!;
  const filas = (api.stockDeProducto.get(producto) ?? []).slice().sort((a, b) => b.cantidad - a.cantidad);
  const [dest, setDest] = useState<string>(filas[0]?.id ?? "otro");
  const [cant, setCant] = useState(Math.max(1, prod.cantidad_reposicion ?? 1));
  const [lugar, setLugar] = useState<Lugar>(lugarVacio());
  const [nota, setNota] = useState("");
  const aviso = useAviso();
  const anotaCosto = api.puede("admin", "directivo", "staff");
  const antes = api.costo(prod);
  const [precio, setPrecio] = useState(antes ? String(antes) : "");
  const pv = precio.trim() === "" ? null : Math.max(0, Number(precio.replace(",", ".")) || 0);
  const { enviando, enviar } = useEnvio(onCerrar);
  const otro = dest === "otro";
  const { error, intentar } = useRevisar({ lugar: (otro ? !lugar.mueble : !dest) && "Elige el mueble donde lo pones." });
  const anotar = async () => {
    if (!anotaCosto || pv == null) return;
    const r = await llamar("compra_registrar", { p_producto: producto, p_cantidad: cant, p_costo: pv, p_nota: nota.trim() || null }, { cola: `Compra de ${prod.nombre}` });
    if (!r.ok) { aviso(`La entrada quedó, pero el precio no se anotó: ${r.error}`, { tono: "error" }); return; }
    if (antes && pv !== antes) aviso(pv > antes ? `Ojo: ${prod.nombre} subió de ${bs(antes)} a ${bs(pv)}.` : `${prod.nombre} bajó de ${bs(antes)} a ${bs(pv)}.`, { tono: "info" });
  };
  const guardar = async () => { const ok = await entrar(); if (ok) await anotar(); };
  const entrar = () => otro
    ? enviar("stock_colocar", { p_producto: producto, p_mueble: lugar.mueble, p_lado: lugar.lado, p_nivel: lugar.nivel, p_posicion: lugar.pos, p_caja: lugar.caja || null, p_cantidad: cant, p_motivo: nota.trim() || "Compra o reposición" }, `${cant === 1 ? "Se puso" : "Se pusieron"} ${cant} de ${prod.nombre}.`, `Entrada de ${prod.nombre}`)
    : enviar("mov_registrar", { p_tipo: "entrada", p_stock: dest, p_cantidad: cant, p_motivo: nota.trim() || "Compra o reposición" }, `${cant === 1 ? "Entró" : "Entraron"} ${cant} de ${prod.nombre}.`, `Entrada de ${prod.nombre}`);
  return (
    <Hoja abierta onCerrar={onCerrar} titulo="Reponer" sub={prod.nombre}
      pie={<><button className="btn sec" onClick={onCerrar}>Cancelar</button><button className="btn" disabled={enviando} aria-busy={enviando} onClick={intentar(guardar)}>{enviando ? "Guardando…" : "Registrar entrada"}</button></>}>
      <Cabecera p={prod} />
      <Campo etiqueta="Dónde lo pones" error={error("lugar")}>
        <div className="lugares" role="radiogroup">
          {filas.map((s) => <button key={s.id} type="button" role="radio" aria-checked={dest === s.id} className={dest === s.id ? "on" : ""} onClick={() => setDest(s.id)}><span><Icono n="pin" s={15} />{api.lugarTexto(s.mueble_id, s.lado, s.nivel, s.posicion, s.caja_id)}</span><b>{s.cantidad}</b></button>)}
          <button type="button" role="radio" aria-checked={otro} className={otro ? "on" : ""} onClick={() => setDest("otro")}><span><Icono n="mas" s={15} />Otro lugar nuevo</span></button>
        </div>
      </Campo>
      {otro && <SelectorLugar valor={lugar} onCambio={setLugar} />}
      <Campo etiqueta="Cuántos entran"><Cantidad valor={cant} onCambio={setCant} unidad={prod.unidad} grande /></Campo>
      {anotaCosto && (
        <Campo etiqueta="Cuánto costó cada uno (Bs)" ayuda={antes ? `La última vez costó ${bs(antes)}.` : "Así se sabe cuánto se gasta y si el precio sube."}>
          <div className="precio-fila">
            <input type="text" inputMode="decimal" value={precio} onChange={(e) => setPrecio(e.target.value.replace(/[^0-9.,]/g, ""))} placeholder="Ej.: 12,50" aria-label="Precio por unidad en bolivianos" />
            {pv != null && <span className="precio-total">Total <b>{bs(pv * cant)}</b></span>}
          </div>
          {pv != null && antes > 0 && pv !== antes && <span className={`precio-cambio ${pv > antes ? "sube" : "baja"}`}>{pv > antes ? "▲ Subió" : "▼ Bajó"} {bs(Math.abs(pv - antes))} por unidad ({new Intl.NumberFormat("es-BO", { style: "percent", maximumFractionDigits: Math.abs(pv - antes) / antes < 0.1 ? 1 : 0 }).format(Math.abs(pv - antes) / antes)})</span>}
        </Campo>
      )}
      <Campo etiqueta="Nota (opcional)"><input type="text" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ej.: compra en la Ayacucho, factura 123" /></Campo>
    </Hoja>
  );
}

// ---------- contar ----------
function Contar({ stockId, onCerrar }: { stockId: string; onCerrar: () => void }) {
  const { api } = useDatos();
  const s = api.stockPorId.get(stockId);
  const prod = s ? api.producto.get(s.producto) : undefined;
  const [n, setN] = useState(s?.cantidad ?? 0);
  const { enviando, enviar } = useEnvio(onCerrar);
  if (!s || !prod) return null;
  const dif = n - s.cantidad;
  return (
    <Hoja abierta onCerrar={onCerrar} titulo="Contar" sub={api.lugarTexto(s.mueble_id, s.lado, s.nivel, s.posicion, s.caja_id)}
      pie={<><button className="btn sec" onClick={onCerrar}>Cancelar</button><button className="btn" disabled={enviando} aria-busy={enviando} onClick={() => enviar("stock_contar", { p_stock: stockId, p_contado: n }, dif === 0 ? "Verificado: coincide." : `Conteo guardado (${dif > 0 ? "+" : ""}${dif}).`)}>Guardar conteo</button></>}>
      <Cabecera p={prod} />
      <div className="tarjeta-int"><span className="sub">El sistema dice</span><b className="cifra">{s.cantidad}</b></div>
      <Campo etiqueta="Cuántos hay de verdad"><Cantidad valor={n} onCambio={setN} min={0} unidad={prod.unidad} grande /></Campo>
      {dif !== 0 && <Insignia tono={dif < 0 ? "alerta" : "aviso"} icono="alerta">{dif > 0 ? `${dif === 1 ? "Sobra" : "Sobran"} ${dif}` : `${dif === -1 ? "Falta" : "Faltan"} ${-dif}`} — queda anotado como ajuste</Insignia>}
    </Hoja>
  );
}

// ---------- baja ----------
function Baja({ a, onCerrar }: { a: Extract<Accion, { tipo: "baja" }>; onCerrar: () => void }) {
  const { api } = useDatos();
  const prod = api.producto.get(a.producto)!;
  const filas = (api.stockDeProducto.get(prod.codigo) ?? []).filter((s) => s.cantidad > 0);
  const [stockId, setStockId] = useState(a.stockId ?? filas[0]?.id ?? "");
  const [cant, setCant] = useState(1);
  const [motivo, setMotivo] = useState("");
  const [autoriza, setAutoriza] = useState("");
  const { enviando, enviar } = useEnvio(onCerrar);
  const fila = filas.find((s) => s.id === stockId);
  const esStaff = api.rol === "staff";
  const aut = api.personas.filter((p) => p.activo && p.puede_autorizar && p.id !== api.yo?.id);
  const { error, revisar } = useRevisar({
    lugar: !fila && "Elige de dónde sale.",
    motivo: motivo.trim().length < 3 && "Escribe por qué se da de baja.",
    autoriza: esStaff && !autoriza && "Elige quién autoriza la baja.",
  });
  return (
    <Hoja abierta onCerrar={onCerrar} titulo="Dar de baja" sub={prod.nombre}
      pie={<><button className="btn sec" onClick={onCerrar}>Cancelar</button></>}>
      <Cabecera p={prod} />
      <p className="sub" style={{ margin: 0 }}>Una baja saca el material del inventario para siempre (se rompió, se perdió, se venció). Queda anotada con tu nombre.</p>
      <Campo etiqueta="De dónde" error={error("lugar")}><ElegirLugar filas={filas} valor={stockId} onCambio={(id) => { setStockId(id); setCant(1); }} /></Campo>
      <Campo etiqueta="Cuántos"><Cantidad valor={cant} onCambio={setCant} max={Math.max(1, fila?.cantidad ?? 1)} unidad={prod.unidad} /></Campo>
      <Campo etiqueta="Motivo" error={error("motivo")}><input type="text" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: se rompió en el taller" /></Campo>
      {esStaff && <Campo etiqueta="Quién lo autoriza" error={error("autoriza")} ayuda="El staff necesita la autorización de un directivo o del administrador."><Elegir etiqueta="Quién lo autoriza" vacia="Elige…" valor={autoriza} onCambio={setAutoriza} opciones={aut.map((p) => ({ v: p.id, l: p.nombre, s: ROLES[p.rol] }))} /></Campo>}
      <Mantener deshabilitado={enviando} antes={revisar} onConfirmar={() => void enviar("mov_registrar", { p_tipo: "baja", p_stock: stockId, p_cantidad: cant, p_motivo: motivo.trim(), p_autorizado: autoriza || null }, "Baja registrada.")}>Mantén apretado para dar de baja</Mantener>
    </Hoja>
  );
}

// ---------- cajas ----------
function CajaLlevar({ id, onCerrar }: { id: string; onCerrar: () => void }) {
  const { api } = useDatos();
  const c = api.caja.get(id);
  const [quien, setQuien] = useState(""); const [nombre, setNombre] = useState("");
  const [vuelve, setVuelve] = useState(sumarDias(hoyISO(), 1));
  const { error, revisar } = useRevisar({ quien: nombre.trim().length < 2 && "Elige quién se la lleva o escribe su nombre." });
  const { enviando, enviar } = useEnvio(onCerrar);
  if (!c) return null;
  return (
    <Hoja abierta onCerrar={onCerrar} titulo="Llevarse la caja" sub={c.nombre}
      pie={<><button className="btn sec" onClick={onCerrar}>Cancelar</button><button className="btn" disabled={enviando} aria-busy={enviando} onClick={() => revisar() && enviar("caja_llevar", { p_caja: id, p_para: nombre.trim(), p_vuelve: vuelve }, `${c.nombre} salió con ${nombre.trim()}.`, `Salida de la caja ${c.nombre}`)}>Registrar salida</button></>}>
      <div className="fila"><CajaIso color={c.color} tipo={c.tipo} tam={64} /><div><b>{c.nombre}</b><div className="sub">{c.codigo}{c.medidas ? ` · ${c.medidas}` : ""}</div></div></div>
      <Campo etiqueta="Quién se la lleva" error={error("quien")}><SelectorPersona valor={quien} onCambio={setQuien} texto={nombre} onTexto={setNombre} /></Campo>
      <Campo etiqueta="Cuándo vuelve"><AtajosFecha valor={vuelve} onCambio={setVuelve} /></Campo>
      <p className="sub" style={{ margin: 0 }}>En el plano se verá un espacio vacío con su nombre, para que se sepa que sigue siendo suya.</p>
    </Hoja>
  );
}

function CajaVolver({ id, onCerrar }: { id: string; onCerrar: () => void }) {
  const { api } = useDatos();
  const c = api.caja.get(id);
  const { enviando, enviar } = useEnvio(onCerrar);
  if (!c) return null;
  return (
    <Hoja abierta onCerrar={onCerrar} titulo="La caja volvió" sub={c.nombre}
      pie={<><button className="btn sec" onClick={onCerrar}>Cancelar</button><button className="btn" disabled={enviando} aria-busy={enviando} onClick={() => enviar("caja_volver", { p_caja: id }, `${c.nombre} volvió a su lugar.`, `Vuelve la caja ${c.nombre}`)}>Sí, ya volvió</button></>}>
      <div className="fila"><CajaIso color={c.color} tipo={c.tipo} tam={64} /><div><b>{c.nombre}</b><div className="sub">La tenía {c.fuera_con}</div></div></div>
      <p className="sub" style={{ margin: 0 }}>Vuelve al mismo lugar donde estaba. Revisa que tenga todo adentro antes de confirmar.</p>
    </Hoja>
  );
}

// ---------- kits ----------
function KitSacar({ id, onCerrar }: { id: string; onCerrar: () => void }) {
  const { api } = useDatos();
  const kit = api.kits.find((k) => k.id === id);
  const items = api.kitItems.filter((i) => i.kit_id === id);
  const [quien, setQuien] = useState(api.rol === "mentor" ? api.yo?.id ?? "" : ""); const [nombre, setNombre] = useState(api.rol === "mentor" ? api.yo?.nombre ?? "" : "");
  const [uso, setUso] = useState(""); const [vuelve, setVuelve] = useState(sumarDias(hoyISO(), 1)); const [presta, setPresta] = useState(false);
  const { enviando, enviar } = useEnvio(onCerrar);
  const { error, revisar } = useRevisar({ quien: nombre.trim().length < 2 && "Elige quién lo lleva o escribe su nombre." });
  if (!kit) return null;
  const faltan = items.filter((i) => { const p = api.producto.get(i.producto); return p ? api.enCasa(p) < i.cantidad : true; });
  return (
    <Hoja abierta onCerrar={onCerrar} titulo={`Kit: ${kit.nombre}`} sub={kit.descripcion ?? undefined}
      pie={<><button className="btn sec" onClick={onCerrar}>Cancelar</button><button className="btn" disabled={faltan.length > 0 || enviando} aria-busy={enviando} onClick={() => revisar() && enviar("kit_sacar", { p_kit: id, p_para: nombre.trim(), p_uso: uso.trim() || null, p_vuelve: presta ? vuelve : null, p_rama: kit.rama }, "Kit registrado.", `Kit ${kit.nombre} para ${nombre.trim()}`)}>Sacar el kit</button></>}>
      <div className="lista">
        {items.map((i) => { const p = api.producto.get(i.producto); const hay = p ? api.enCasa(p) : 0; return (
          <div key={i.producto} className="fila-item" style={{ cursor: "default" }}>
            {p && <IconoProducto p={p} tam={36} />}<div><span className="t">{p?.nombre ?? i.producto}</span><span className="s">{hay < i.cantidad ? `${i.cantidad - hay === 1 ? "Falta" : "Faltan"} ${i.cantidad - hay}` : `Hay ${hay}`}</span></div>
            <b className="cifra">×{i.cantidad}</b>
          </div>); })}
      </div>
      {faltan.length > 0 && <Insignia tono="alerta" icono="alerta">No alcanza para armar el kit completo</Insignia>}
      <Campo etiqueta="Quién lo lleva" error={error("quien")}>{api.rol === "mentor" ? <b>{api.yo?.nombre}</b> : <SelectorPersona valor={quien} onCambio={setQuien} texto={nombre} onTexto={setNombre} />}</Campo>
      <Campo etiqueta="Para qué"><input type="text" value={uso} onChange={(e) => setUso(e.target.value)} placeholder="Ej.: taller del sábado" /></Campo>
      <label className="interruptor"><input type="checkbox" checked={presta} onChange={(e) => setPresta(e.target.checked)} /><span>Es un préstamo (vuelve)</span></label>
      {presta && <AtajosFecha valor={vuelve} onCambio={setVuelve} />}
    </Hoja>
  );
}

export type { Mueble };
