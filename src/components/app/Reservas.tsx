"use client";

// Reservas: material apartado para un curso o taller en una fecha, para que nadie lo preste antes.
import { useMemo, useState } from "react";
import { useDatos, type Api } from "@/lib/datos";
import { actualizar, borrar, insertar, llamar } from "@/lib/acciones";
import type { Producto, Reserva } from "@/lib/tipos";
import { fechaLarga, hoyISO, plural, sumarDias } from "@/lib/util";
import { Icono, IconoProducto } from "./iconos";
import { AtajosFecha, Avatar, Campo, Cantidad, Chips, Falta, Hoja, Insignia, Segmentado, Vacio, useAviso, useRevisar } from "./ui";
import { buscar, camposProducto } from "@/lib/buscar";
import { ROLES } from "@/lib/tipos";
import { Elegir, Parecido } from "./Elegir";

const hhmm = (t: string | null) => (t ? t.slice(0, 5) : "");
export const horario = (r: Pick<Reserva, "hora_inicio" | "hora_fin">) =>
  r.hora_inicio ? `${hhmm(r.hora_inicio)}${r.hora_fin ? `–${hhmm(r.hora_fin)}` : ""}` : "Todo el día";

/** "Hoy", "Mañana" o "sábado 26 de diciembre". */
export function cuando(fecha: string, hoy: string) {
  if (fecha === hoy) return "Hoy";
  if (fecha === sumarDias(hoy, 1)) return "Mañana";
  const t = fechaLarga(fecha);
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Puede cambiar esta reserva: staff para arriba, o el mentor que es responsable o la creó. */
export const puedeCambiar = (api: Api, r: Reserva) =>
  api.puede("admin", "directivo", "staff") || (api.puede("mentor") && !!api.yo && (r.persona_id === api.yo.id || r.creado_por === api.yo.id));

/** Cuántos quedan libres de un producto ese día, sin contar esta reserva. */
const libresEl = (api: Api, p: Producto, fecha: string, sin?: string) => {
  // Lo prestado que vuelve antes del día del curso también cuenta.
  const vuelven = api.prestadoAhora.filter((v) => v.producto === p.codigo && v.vuelve_el < fecha && v.vuelve_el >= api.hoy).reduce((n, v) => n + v.cantidad, 0);
  return api.enCasa(p) + vuelven - api.reservadoEl(p.codigo, fecha, sin);
};

export function Reservas() {
  const { api } = useDatos();
  const [vista, setVista] = useState<"proximas" | "pasadas">("proximas");
  const [editar, setEditar] = useState<Reserva | "nueva" | null>(null);
  const [entregar, setEntregar] = useState<Reserva | null>(null);
  const puedeCrear = api.puede("admin", "directivo", "staff", "mentor");

  const pasadas = useMemo(() => api.reservas.filter((r) => r.estado !== "apartada" || r.fecha < api.hoy)
    .sort((a, b) => b.fecha.localeCompare(a.fecha)), [api.reservas, api.hoy]);
  const lista = vista === "proximas" ? api.reservasProximas : pasadas;
  const dias = useMemo(() => {
    const m = new Map<string, Reserva[]>();
    for (const r of lista) (m.get(r.fecha) ?? m.set(r.fecha, []).get(r.fecha)!).push(r);
    return [...m.entries()];
  }, [lista]);
  const conFalta = api.reservasProximas.filter((r) => faltantes(api, r).length > 0).length;

  return (
    <div className="pagina">
      <div className="barra-filtros">
        <div>
          <h2 style={{ fontSize: 22 }}>Reservas para cursos y talleres</h2>
          <p className="sub" style={{ margin: 0, maxWidth: 620 }}>Aparta el material para el día del curso. Mientras esté apartado, el sistema avisa si alguien lo quiere prestar, y el día del curso se entrega todo de un toque.</p>
        </div>
        {puedeCrear && <button className="btn" onClick={() => setEditar("nueva")}><Icono n="mas" s={18} />Nueva reserva</button>}
      </div>
      <div className="fila">
        <Segmentado etiqueta="Qué reservas ver" valor={vista} onCambio={setVista} opciones={[{ v: "proximas", l: "Próximas", n: api.reservasProximas.length }, { v: "pasadas", l: "Pasadas" }]} />
        {conFalta > 0 && vista === "proximas" && <Insignia tono="alerta" icono="alerta">{plural(conFalta, "reserva no tiene", "reservas no tienen")} todo el material</Insignia>}
      </div>

      {dias.length === 0
        ? <section className="tarjeta"><Vacio icono="calendario" titulo={vista === "proximas" ? "No hay cursos con material apartado" : "Todavía no hay reservas pasadas"} texto={vista === "proximas" ? "Crea una reserva para apartar lo que necesita un curso o taller." : undefined}>
          {puedeCrear && vista === "proximas" && <button className="btn" onClick={() => setEditar("nueva")}><Icono n="mas" s={18} />Nueva reserva</button>}
        </Vacio></section>
        : <div className="res-dias">{dias.map(([fecha, rs]) => (
          <section key={fecha} className="res-dia" aria-label={cuando(fecha, api.hoy)}>
            <h3 className={`res-dia-t${fecha === api.hoy ? " hoy" : ""}`}><Icono n="calendario" s={18} />{cuando(fecha, api.hoy)}{fecha === api.hoy || fecha === sumarDias(api.hoy, 1) ? <small>{fechaLarga(fecha)}</small> : null}</h3>
            <div className="res-rejilla">
              {rs.map((r) => <TarjetaReserva key={r.id} r={r} onEditar={() => setEditar(r)} onEntregar={() => setEntregar(r)} />)}
            </div>
          </section>
        ))}</div>}

      {editar && <FormReserva reserva={editar === "nueva" ? undefined : editar} onCerrar={() => setEditar(null)} />}
      {entregar && <EntregarReserva r={entregar} onCerrar={() => setEntregar(null)} />}
    </div>
  );
}

export function faltantes(api: Api, r: Reserva) {
  return (api.itemsDeReserva.get(r.id) ?? []).flatMap((i) => {
    const p = api.producto.get(i.producto);
    if (!p) return [];
    const libres = libresEl(api, p, r.fecha, r.id);
    return libres < i.cantidad ? [{ p, falta: i.cantidad - Math.max(0, libres) }] : [];
  });
}

function TarjetaReserva({ r, onEditar, onEntregar }: { r: Reserva; onEditar: () => void; onEntregar: () => void }) {
  const { api, recargar } = useDatos();
  const aviso = useAviso();
  const items = api.itemsDeReserva.get(r.id) ?? [];
  const resp = r.persona_id ? api.persona.get(r.persona_id) : undefined;
  const amb = r.ambiente ? api.ambiente.get(r.ambiente) : undefined;
  const apartada = r.estado === "apartada";
  const faltan = apartada ? faltantes(api, r) : [];
  const puede = puedeCambiar(api, r);
  const cancelar = async () => {
    if (!confirm(`¿Cancelar la reserva «${r.titulo}»? El material queda libre otra vez.`)) return;
    const x = await actualizar("reservas", { estado: "cancelada" }, { id: r.id });
    if (!x.ok) aviso(x.error, { tono: "error" }); else { aviso("Reserva cancelada."); await recargar(); }
  };
  return (
    <article className={`tarjeta res-tarjeta ${r.estado}${faltan.length ? " falta" : ""}`}>
      <header className="res-cab">
        <div style={{ minWidth: 0 }}>
          <h4>{r.titulo}</h4>
          <p className="sub"><Icono n="reloj" s={14} />{horario(r)}{amb ? ` · ${amb.nombre}` : ""}{r.rama ? ` · ${api.rama.get(r.rama)?.nombre ?? r.rama}` : ""}</p>
        </div>
        {r.estado === "entregada" ? <Insignia tono="ok" icono="check">Entregada</Insignia>
          : r.estado === "cancelada" ? <Insignia>Cancelada</Insignia>
          : faltan.length ? <Insignia tono="alerta" icono="alerta">Falta material</Insignia>
          : <Insignia tono="info">Apartada</Insignia>}
      </header>
      <div className="res-quien">
        {resp ? <><Avatar nombre={resp.nombre} tam={26} /><span>{resp.nombre}</span></> : <span className="sub">Sin responsable</span>}
        <span className="sub">· {r.presta ? "El material vuelve" : "Se gasta en el curso"}</span>
      </div>
      {r.notas && <p className="res-notas">{r.notas}</p>}
      <ul className="kit-items">
        {items.map((i) => {
          const p = api.producto.get(i.producto);
          if (!p) return null;
          const libres = libresEl(api, p, r.fecha, r.id);
          const corto = apartada && libres < i.cantidad;
          return (
            <li key={i.producto} className={corto ? "falta" : ""}>
              <IconoProducto p={p} tam={30} />
              <span>{p.nombre}{apartada && <small className="res-hay">{corto ? `${i.cantidad - Math.max(0, libres) === 1 ? "Falta" : "Faltan"} ${i.cantidad - Math.max(0, libres)}` : `Hay ${libres} ${libres === 1 ? "libre" : "libres"}`}</small>}</span>
              <b>×{i.cantidad}</b>
            </li>
          );
        })}
      </ul>
      {apartada && puede && (
        <div className="fila">
          <button className="btn" disabled={faltan.length > 0} onClick={onEntregar} title={faltan.length ? "Falta material para entregar todo" : undefined}><Icono n="check" s={18} />Entregar todo</button>
          <button className="btn sec" onClick={onEditar}><Icono n="editar" s={16} />Editar</button>
          <button className="btn fantasma" onClick={() => void cancelar()}>Cancelar</button>
        </div>
      )}
    </article>
  );
}

function EntregarReserva({ r, onCerrar }: { r: Reserva; onCerrar: () => void }) {
  const { api, recargar } = useDatos();
  const aviso = useAviso();
  const resp = r.persona_id ? api.persona.get(r.persona_id) : undefined;
  const [quien, setQuien] = useState(resp?.nombre ?? "");
  const entrega = useRevisar({ quien: quien.trim().length < 2 && "Escribe quién recibe el material." });
  const [vuelve, setVuelve] = useState(r.fecha < api.hoy ? api.hoy : r.fecha);
  const [enviando, setEnviando] = useState(false);
  const items = api.itemsDeReserva.get(r.id) ?? [];
  const guardar = async () => {
    setEnviando(true);
    const x = await llamar<number>("reserva_entregar", { p_reserva: r.id, p_para: quien.trim() || null, p_vuelve: r.presta ? vuelve : null });
    setEnviando(false);
    if (!x.ok) { aviso(x.error, { tono: "error" }); return; }
    aviso(`Listo: se entregó todo para «${r.titulo}».`);
    await recargar(); onCerrar();
  };
  return (
    <Hoja abierta onCerrar={onCerrar} titulo="Entregar la reserva" sub={`${r.titulo} · ${cuando(r.fecha, api.hoy)} ${horario(r)}`}
      pie={<><button className="btn sec" onClick={onCerrar}>Cancelar</button><button className="btn" disabled={enviando} aria-busy={enviando} onClick={entrega.intentar(guardar)}>{enviando ? "Entregando…" : `Entregar ${plural(items.length, "cosa", "cosas")}`}</button></>}>
      <ul className="kit-items">{items.map((i) => { const p = api.producto.get(i.producto); return p ? <li key={i.producto}><IconoProducto p={p} tam={30} /><span>{p.nombre}</span><b>×{i.cantidad}</b></li> : null; })}</ul>
      <Campo etiqueta="Quién lo recibe" error={entrega.error("quien")}><input type="text" value={quien} onChange={(e) => setQuien(e.target.value)} placeholder="Nombre de quien se lo lleva" autoComplete="off" /></Campo>
      {r.presta ? <Campo etiqueta="Cuándo vuelve"><AtajosFecha valor={vuelve} onCambio={setVuelve} /></Campo>
        : <p className="sub">Este material se gasta en el curso: sale del inventario y no vuelve.</p>}
    </Hoja>
  );
}

export function FormReserva({ reserva, inicial, onCerrar, onGuardada }: { reserva?: Reserva; inicial?: { producto: string; cantidad: number }[]; onCerrar: () => void; onGuardada?: () => void }) {
  const { api, recargar } = useDatos();
  const aviso = useAviso();
  const esMentor = api.rol === "mentor";
  const [titulo, setTitulo] = useState(reserva?.titulo ?? "");
  const [fecha, setFecha] = useState(reserva?.fecha ?? sumarDias(hoyISO(), 1));
  const [ini, setIni] = useState(hhmm(reserva?.hora_inicio ?? "09:00"));
  const [fin, setFin] = useState(hhmm(reserva?.hora_fin ?? "12:00"));
  const [persona, setPersona] = useState(reserva?.persona_id ?? (esMentor ? api.yo?.id ?? "" : ""));
  const [rama, setRama] = useState(reserva?.rama ?? api.yo?.rama ?? "");
  const [ambiente, setAmbiente] = useState(reserva?.ambiente ?? "");
  const [presta, setPresta] = useState(reserva?.presta ?? true);
  const [notas, setNotas] = useState(reserva?.notas ?? "");
  const [items, setItems] = useState<{ producto: string; cantidad: number }[]>(() => (reserva ? (api.itemsDeReserva.get(reserva.id) ?? []).map((i) => ({ producto: i.producto, cantidad: i.cantidad })) : inicial ?? []));
  const [q, setQ] = useState("");
  const [guardando, setGuardando] = useState(false);
  const gente = api.personas.filter((p) => p.activo && p.rol !== "consulta");

  const { lista: calzan, parecido } = useMemo(() => buscar(q.trim() ? api.productos.filter((p) => p.activo && !items.some((i) => i.producto === p.codigo)) : [], q, (p) => camposProducto(api, p)), [q, api, items]);
  const encontrados = calzan.slice(0, 6);

  const poner = (producto: string, cantidad: number) => setItems((xs) => xs.some((i) => i.producto === producto) ? xs.map((i) => (i.producto === producto ? { ...i, cantidad } : i)) : [...xs, { producto, cantidad }]);
  const desdeKit = (id: string) => {
    const ks = api.kitItems.filter((k) => k.kit_id === id);
    setItems((xs) => { const m = new Map(xs.map((i) => [i.producto, i.cantidad])); for (const k of ks) m.set(k.producto, (m.get(k.producto) ?? 0) + k.cantidad); return [...m.entries()].map(([producto, cantidad]) => ({ producto, cantidad })); });
    const kit = api.kits.find((k) => k.id === id);
    if (kit && !titulo.trim()) setTitulo(kit.nombre);
    if (kit?.rama && !rama) setRama(kit.rama);
  };
  const horasMal = !!ini && !!fin && fin <= ini;
  const { error, intentar } = useRevisar({
    titulo: titulo.trim().length < 2 && "Escribe el nombre del curso o taller.",
    fecha: !fecha && "Elige el día.",
    horas: horasMal && "Tiene que terminar después de empezar.",
    persona: esMentor && !persona && "Elige quién es responsable.",
    items: !items.length && "Agrega el material que vas a necesitar.",
  });

  const guardar = async () => {
    setGuardando(true);
    const fila = { titulo: titulo.trim(), fecha, hora_inicio: ini || null, hora_fin: fin || null, persona_id: persona || null, rama: rama || null, ambiente: ambiente || null, presta, notas: notas.trim() || null };
    let id = reserva?.id;
    if (reserva) {
      const r = await actualizar("reservas", fila, { id: reserva.id });
      if (!r.ok) { setGuardando(false); aviso(r.error, { tono: "error" }); return; }
      const viejos = api.itemsDeReserva.get(reserva.id) ?? [];
      if (viejos.length) { const b = await borrar("reserva_items", { reserva_id: reserva.id }); if (!b.ok) { setGuardando(false); aviso(b.error, { tono: "error" }); return; } }
    } else {
      const r = await insertar<Reserva>("reservas", fila);
      if (!r.ok) { setGuardando(false); aviso(r.error, { tono: "error" }); return; }
      id = r.datos?.[0]?.id;
    }
    if (!id) { setGuardando(false); aviso("No se pudo guardar la reserva.", { tono: "error" }); return; }
    const r2 = await insertar("reserva_items", items.map((i) => ({ reserva_id: id, producto: i.producto, cantidad: i.cantidad })));
    setGuardando(false);
    if (!r2.ok) {
      if (!reserva) await borrar("reservas", { id }); // no dejar una reserva vacía si el material no entró
      aviso(r2.error, { tono: "error" }); return;
    }
    aviso(reserva ? "Reserva actualizada." : `Material apartado para el ${fechaLarga(fecha)}.`);
    await recargar(); onGuardada?.(); onCerrar();
  };

  return (
    <Hoja abierta onCerrar={onCerrar} titulo={reserva ? "Editar reserva" : "Nueva reserva"} sub="Aparta material para un curso o taller" ancha
      pie={<><button className="btn sec" onClick={onCerrar}>Cancelar</button><button className="btn" disabled={guardando} aria-busy={guardando} onClick={intentar(guardar)}>{guardando ? "Guardando…" : reserva ? "Guardar cambios" : "Apartar material"}</button></>}>
      <Campo etiqueta="Nombre del curso o taller" error={error("titulo")}><input type="text" value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ej.: Curso de cohetes para niños" maxLength={120} autoComplete="off" /></Campo>
      <div className="res-form-fila">
        <Campo etiqueta="Día" error={error("fecha")}><input type="date" value={fecha} min={reserva ? undefined : hoyISO()} onChange={(e) => e.target.value && setFecha(e.target.value)} /></Campo>
        <Campo etiqueta="Desde"><input type="time" value={ini} onChange={(e) => setIni(e.target.value)} /></Campo>
        <Campo etiqueta="Hasta" error={horasMal ? "Tiene que terminar después de empezar." : undefined}><input type="time" value={fin} onChange={(e) => setFin(e.target.value)} /></Campo>
      </div>
      <Campo etiqueta="Responsable" error={error("persona")}>
        {esMentor ? <div className="fila junto"><Avatar nombre={api.yo!.nombre} tam={30} /><b>{api.yo!.nombre}</b></div>
          : <Elegir etiqueta="Responsable" vacia="Sin responsable" limpiar valor={persona} onCambio={setPersona} opciones={gente.map((p) => ({ v: p.id, l: p.nombre, s: ROLES[p.rol] }))} />}
      </Campo>
      <Campo etiqueta="Área"><Chips etiqueta="Área" valor={rama} onCambio={(v) => setRama(rama === v ? "" : v)} opciones={api.ramas.filter((r) => r.activa).map((r) => ({ v: r.codigo, l: r.nombre }))} /></Campo>
      <Campo etiqueta="Dónde es (opcional)"><select value={ambiente} onChange={(e) => setAmbiente(e.target.value)} aria-label="Cuarto"><option value="">Sin cuarto</option>{api.ambientes.filter((a) => a.activo).map((a) => <option key={a.letra} value={a.letra}>{a.letra} · {a.nombre}</option>)}</select></Campo>
      <label className="interruptor"><input type="checkbox" checked={presta} onChange={(e) => setPresta(e.target.checked)} /><span>El material vuelve después del curso</span></label>

      <section className="pila" style={{ gap: 10 }}>
        <h3 className="sec-t">Material que necesita</h3>
        <Falta error={error("items")} />
        {api.kits.some((k) => k.activo) && (
          <select value="" onChange={(e) => { if (e.target.value) desdeKit(e.target.value); }} aria-label="Cargar desde un kit">
            <option value="">Cargar todo un kit…</option>
            {api.kits.filter((k) => k.activo).map((k) => <option key={k.id} value={k.id}>{k.nombre}</option>)}
          </select>
        )}
        <div className="campo-buscar" style={{ maxWidth: "none" }}><Icono n="buscar" s={18} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar material para agregar…" aria-label="Buscar material para agregar" autoComplete="off" /></div>
        <Parecido q={q} hay={parecido} />
        {q.trim() && !encontrados.length && <p className="sub" style={{ margin: 0 }}>No encontré nada con «{q.trim()}».</p>}
        {encontrados.length > 0 && (
          <div className="lista res-encontrados">
            {encontrados.map((p) => { const libres = libresEl(api, p, fecha, reserva?.id); return (
              <button key={p.codigo} type="button" className="fila-item" onClick={() => { poner(p.codigo, 1); setQ(""); }}>
                <IconoProducto p={p} tam={34} /><div><span className="t">{p.nombre}</span><span className="s">{libres > 0 ? `${libres} ${libres === 1 ? "libre" : "libres"} ese día` : "No queda libre ese día"}</span></div><Icono n="mas" s={18} />
              </button>); })}
          </div>
        )}
        {items.length === 0 ? <p className="sub">Agrega lo que el curso necesita (o carga un kit).</p> : (
          <div className="lista">
            {items.map((i) => {
              const p = api.producto.get(i.producto);
              if (!p) return null;
              const libres = libresEl(api, p, fecha, reserva?.id);
              return (
                <div key={i.producto} className="fila-item res-item" style={{ cursor: "default" }}>
                  <IconoProducto p={p} tam={36} />
                  <div style={{ minWidth: 0 }}><span className="t">{p.nombre}</span><span className={`s${libres < i.cantidad ? " res-corto" : ""}`}>{libres < i.cantidad ? `Solo ${Math.max(0, libres) === 1 ? "queda 1 libre" : `quedan ${Math.max(0, libres)} libres`} ese día` : `Hay ${libres} ${libres === 1 ? "libre" : "libres"} ese día`}</span></div>
                  <div className="fila junto" style={{ flexWrap: "nowrap" }}>
                    <div style={{ width: 150 }}><Cantidad valor={i.cantidad} onCambio={(n) => poner(i.producto, n)} unidad={p.unidad} /></div>
                    <button type="button" className="btn-icono" onClick={() => setItems((xs) => xs.filter((x) => x.producto !== i.producto))} aria-label={`Quitar ${p.nombre}`}><Icono n="cerrar" s={18} /></button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
      <Campo etiqueta="Notas (opcional)"><textarea value={notas} onChange={(e) => setNotas(e.target.value)} maxLength={500} placeholder="Ej.: 15 niños de 8 a 12 años" /></Campo>
    </Hoja>
  );
}
