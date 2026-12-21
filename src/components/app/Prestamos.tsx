"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useDatos, type PrestamoVista } from "@/lib/datos";
import { fechaCorta, fechaDocumento, fechaLarga, plural, hoyISO, diaDe } from "@/lib/util";
import { pdfActa, pdfPrestamos } from "@/lib/pdf";
import { Icono } from "./iconos";
import { IconoProducto } from "./iconos";
import { Avatar, Hoja, Insignia, Segmentado, Vacio } from "./ui";
import { useOperar } from "./Operar";
import { buscar } from "@/lib/buscar";
import { Parecido } from "./Elegir";

type Vista = "abiertos" | "atrasados" | "historial";

export function Prestamos() {
  const { api } = useDatos();
  const sp = useSearchParams();
  const operar = useOperar();
  // Mientras nadie elija pestaña, se abre en lo atrasado si hay (los datos pueden llegar después de la pantalla).
  const [elegida, setVista] = useState<Vista | null>(null);
  const vista = elegida ?? (api.atrasados.length ? "atrasados" : "abiertos");
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [acta, setActa] = useState<PrestamoVista[] | null>(null);
  const [armando, setArmando] = useState(false);
  const [error, setError] = useState("");
  const puede = api.puede("admin", "directivo", "staff", "mentor");

  const { lista, parecido } = useMemo(() => buscar(vista === "atrasados" ? api.atrasados : api.abiertos, q,
    (v) => [v.prestamo.quien, v.producto?.nombre, `${v.institucion ?? ""} ${v.activo?.codigo ?? ""} ${v.producto?.codigo ?? ""}`, v.salida?.uso]), [api, vista, q]);
  const { lista: hist, parecido: histParecido } = useMemo(() => buscar(api.prestamos.filter((p) => p.devolucion != null).map((p) => {
    const s = api.movimiento.get(p.salida);
    const st = s?.stock_id ? api.stockPorId.get(s.stock_id) : undefined;
    const a = s?.activo ? api.activo.get(s.activo) : undefined;
    const prod = api.producto.get(a?.producto ?? st?.producto ?? "");
    return { p, s, prod, a };
  }), q, (h) => [h.p.quien, h.prod?.nombre, `${h.a?.codigo ?? ""} ${h.prod?.codigo ?? ""} ${h.s?.institucion ?? ""}`]), [api, q]);

  // agrupa por persona para ver cuántas cosas tiene cada uno
  const porPersona = useMemo(() => {
    const m = new Map<string, PrestamoVista[]>();
    for (const v of lista) (m.get(v.prestamo.quien) ?? m.set(v.prestamo.quien, []).get(v.prestamo.quien)!).push(v);
    return [...m.entries()].sort((a, b) => Number(b[1].some((x) => x.atrasado)) - Number(a[1].some((x) => x.atrasado)) || b[1].length - a[1].length);
  }, [lista]);

  // Lista en PDF: lo que está afuera (primero lo atrasado) y lo último que volvió.
  const bajarLista = async () => {
    setArmando(true); setError("");
    try {
      const semana = new Date(api.hoy + "T12:00:00"); semana.setDate(semana.getDate() + 7);
      const hasta = semana.toISOString().slice(0, 10);
      const afuera = [...api.abiertos].sort((a, b) => b.diasAtraso - a.diasAtraso || a.prestamo.vuelve_el.localeCompare(b.prestamo.vuelve_el));
      await pdfPrestamos({
        hoy: fechaDocumento(api.hoy),
        resumen: { afuera: api.abiertos.length, personas: new Set(api.abiertos.map((v) => v.prestamo.quien)).size, atrasados: api.atrasados.length, estaSemana: api.abiertos.filter((v) => !v.atrasado && v.prestamo.vuelve_el <= hasta).length },
        afuera: afuera.map((v) => ({ quien: v.prestamo.quien, institucion: v.institucion ?? "", que: `${v.producto?.nombre ?? ""}${v.activo ? ` · ${v.activo.codigo}` : ""}`, cantidad: v.cantidad, salio: fechaCorta(v.salida?.creado_en), vuelve: fechaCorta(v.prestamo.vuelve_el), atraso: v.diasAtraso })),
        devueltos: api.prestamos.filter((p) => p.devolucion != null).slice(0, 30).map((p) => {
          const sal = api.movimiento.get(p.salida), dev = api.movimiento.get(p.devolucion!);
          const st = sal?.stock_id ? api.stockPorId.get(sal.stock_id) : undefined, a = sal?.activo ? api.activo.get(sal.activo) : undefined;
          const prod = api.producto.get(a?.producto ?? st?.producto ?? "");
          return { quien: p.quien, que: `${prod?.nombre ?? ""}${a ? ` · ${a.codigo}` : ""}`, salio: fechaCorta(sal?.creado_en), volvio: fechaCorta(p.devuelto_en),
            quedo: dev?.motivo?.startsWith("Volvió") ? dev.motivo.replace("Volvió ", "") : "Bien", tarde: !!p.devuelto_en && diaDe(p.devuelto_en) > p.vuelve_el };
        }),
      }, `prestamos-astra-${api.hoy}.pdf`);
    } catch { setError("No se pudo armar el PDF. Prueba de nuevo."); }
    setArmando(false);
  };

  if (!puede) return <div className="pagina"><Vacio icono="candado" titulo="Los préstamos no se ven con esta cuenta" texto="Tu cuenta es para mirar el inventario. Quién tiene cada cosa lo ve el staff de ASTRA." /></div>;
  return (
    <div className="pagina">
      <div className="barra-filtros">
        <Segmentado etiqueta="Qué ver" valor={vista} onCambio={setVista} opciones={[{ v: "abiertos", l: `${api.rol === "mentor" ? "Lo mío" : "Afuera"} (${api.abiertos.length})` }, { v: "atrasados", l: "Atrasados", n: api.atrasados.length }, { v: "historial", l: "Historial" }]} />
        <div className="fila junto" style={{ flex: "1 1 320px", justifyContent: "flex-end" }}>
          <div className="campo-buscar"><Icono n="buscar" s={18} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Persona, material o institución" aria-label="Buscar préstamos" /></div>
          <button className="btn sec" onClick={bajarLista} disabled={armando}><Icono n="descargar" s={18} />{armando ? "Armando…" : "PDF"}</button>
        </div>
      </div>
      {error && <p role="alert" className="sub" style={{ color: "var(--senal-txt)", margin: "0 0 12px" }}>{error}</p>}

      <Parecido q={q} hay={vista === "historial" ? histParecido : parecido} />
      {vista !== "historial" ? (
        lista.length === 0 ? <section className="tarjeta"><Vacio icono="check" titulo={q.trim() ? `No encontré «${q.trim()}»` : vista === "atrasados" ? "Nadie debe nada" : "No hay nada prestado"} texto={q.trim() ? `Busqué en ${vista === "atrasados" ? "lo atrasado" : "lo que está afuera"}. Prueba con otra palabra o mira en Historial.` : "Cuando alguien se lleve algo con fecha de vuelta, aparece aquí."} /></section> : (
          <div className="grupos-prestamo">
            {porPersona.map(([quien, items]) => (
              <section key={quien} className="tarjeta grupo-pres">
                <header>
                  <div className="fila junto" style={{ flexWrap: "nowrap" }}><Avatar nombre={quien} tam={42} /><div><h2>{quien}</h2><small>{plural(items.length, "cosa", "cosas")}{items[0]?.institucion && items[0].institucion !== quien ? ` · ${items[0].institucion}` : ""}</small></div></div>
                  <div className="fila junto">
                    {items.some((x) => x.atrasado) && <Insignia tono="alerta" icono="alerta">Atrasado</Insignia>}
                    <button className="btn chico fantasma" onClick={() => setActa(items)} aria-label={`Acta de préstamo de ${quien}`}><Icono n="reporte" s={16} />Acta</button>
                  </div>
                </header>
                <div className="lista">
                  {items.map((v) => (
                    <div key={v.prestamo.id} className="fila-item" style={{ cursor: "default" }}>
                      {v.producto ? <IconoProducto p={v.producto} tam={40} /> : <span />}
                      <div>
                        <span className="t">{v.producto?.nombre}{v.cantidad > 1 ? ` ×${v.cantidad}` : ""}{v.activo ? ` · ${v.activo.codigo}` : ""}</span>
                        <span className="s">{v.atrasado ? <b style={{ color: "var(--senal-txt)" }}>{plural(v.diasAtraso, "día", "días")} de atraso</b> : `Vuelve el ${fechaCorta(v.prestamo.vuelve_el)}`}{v.salida?.uso ? ` · ${v.salida.uso}` : ""}</span>
                      </div>
                      <div className="fila junto">
                        {puede && <button className={`btn chico${v.atrasado ? "" : " sec"}`} onClick={() => operar({ tipo: "devolver", prestamo: v.prestamo.id })}>Devolver</button>}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )
      ) : (
        <section className="tarjeta sin-relleno">
          {hist.length === 0 ? <Vacio icono="reloj" titulo={q.trim() ? `No encontré «${q.trim()}» en el historial` : "Todavía no volvió nada"} /> : (
            <div className="tabla-envoltura"><table className="tabla tabla-hist"><thead><tr><th>Quién</th><th>Qué</th><th>Salió</th><th>Volvió</th><th>Quedó</th></tr></thead><tbody>
              {hist.slice(0, 80).map(({ p, s, prod, a }) => {
                const dev = api.movimiento.get(p.devolucion!);
                const tarde = p.devuelto_en && diaDe(p.devuelto_en) > p.vuelve_el;
                return <tr key={p.id}><td style={{ paddingLeft: 20 }}>{p.quien}</td><td>{prod?.nombre}{a ? ` · ${a.codigo}` : ""}{(s?.cantidad ?? 1) > 1 ? ` ×${s?.cantidad}` : ""}</td><td data-l="Salió">{fechaCorta(s?.creado_en)}</td><td data-l="Volvió">{fechaCorta(p.devuelto_en)}{tarde && <Insignia tono="aviso">tarde</Insignia>}</td><td>{dev?.motivo?.startsWith("Volvió") ? <Insignia tono="alerta">{dev.motivo.replace("Volvió ", "")}</Insignia> : <Insignia tono="ok">Bien</Insignia>}</td></tr>;
              })}
            </tbody></table></div>
          )}
        </section>
      )}
      {acta && <Acta items={acta} onCerrar={() => setActa(null)} />}
    </div>
  );
}

const CONDICIONES = [
  "El material se usa solo para lo indicado y no se presta a otras personas.",
  "Quien recibe lo cuida desde que lo recibe hasta que lo devuelve.",
  "Vuelve en la fecha indicada, limpio, en el mismo estado y con todas sus piezas.",
  "Si algo se daña, se pierde o no vuelve, se paga la reparación o la reposición al precio de hoy.",
  "Para pedir más días hay que avisar antes de la fecha de devolución.",
];

function Acta({ items, onCerrar }: { items: PrestamoVista[]; onCerrar: () => void }) {
  const { api } = useDatos();
  const [armando, setArmando] = useState(false);
  const [error, setError] = useState("");
  const v = items[0]!;
  const aut = v.salida?.autorizado_por ? api.persona.get(v.salida.autorizado_por) : undefined;
  const numero = String(Math.min(...items.map((x) => x.prestamo.id))).padStart(5, "0");
  const sale = items.map((x) => x.salida?.creado_en ?? hoyISO()).sort()[0]!;
  const vuelve = items.map((x) => x.prestamo.vuelve_el).sort().at(-1)!;
  const dias = Math.max(1, Math.round((new Date(vuelve + "T12:00:00").getTime() - new Date(diaDe(sale) + "T12:00:00").getTime()) / 864e5));
  const usos = [...new Set(items.map((x) => x.salida?.uso).filter(Boolean))].join(" · ");
  const institucion = items.find((x) => x.institucion)?.institucion ?? null;
  const filas = items.map((x) => ({ codigo: x.activo?.codigo ?? x.producto?.codigo ?? "", nombre: x.producto?.nombre ?? "", detalle: x.activo?.notas ?? x.producto?.especificacion ?? "", cantidad: x.cantidad, estado: x.activo?.estado ?? "Bueno" }));

  const bajar = async () => {
    setArmando(true); setError("");
    try {
      await pdfActa({
        numero, ciudad: "Cochabamba", hoy: fechaDocumento(hoyISO()), fechaSalida: fechaDocumento(sale, true), fechaVuelta: fechaDocumento(vuelve, true), dias,
        recibe: v.prestamo.quien, institucion, entrega: v.hizo?.nombre ?? "", autoriza: aut?.nombre ?? null, uso: usos || null, items: filas,
        url: `${window.location.origin}/prestamos?q=${encodeURIComponent(v.prestamo.quien)}`,
      }, `acta-prestamo-${numero}.pdf`);
    } catch { setError("No se pudo armar el PDF. Prueba de nuevo."); }
    setArmando(false);
  };

  return (
    <Hoja abierta onCerrar={onCerrar} titulo={`Acta de préstamo Nº ${numero}`} sub={`${plural(items.length, "cosa", "cosas")} · ${v.prestamo.quien}`} ancha
      pie={<><button className="btn sec" onClick={() => window.print()}><Icono n="imprimir" s={18} />Imprimir</button><button className="btn" onClick={bajar} disabled={armando}><Icono n="descargar" s={18} />{armando ? "Armando PDF…" : "Descargar PDF"}</button></>}>
      {error && <p role="alert" className="sub" style={{ color: "var(--senal-txt)" }}>{error}</p>}
      <article className="acta">
        <header className="acta-cab">
          <div><small>ASTRA BOLIVIA</small><h3>Acta de préstamo de material</h3></div>
          <div className="acta-num"><b>Nº {numero}</b><small>Cochabamba, {fechaCorta(hoyISO())}</small></div>
        </header>
        <p className="acta-texto">El {fechaLarga(sale)}, ASTRA Bolivia entrega en préstamo el material de abajo, bajo las condiciones de esta acta.</p>
        <div className="acta-partes">
          <div><small>PRESTA</small><dl><dt>Institución</dt><dd>ASTRA Bolivia</dd><dt>Entrega</dt><dd>{v.hizo?.nombre ?? "—"}</dd><dt>Autoriza</dt><dd>{aut?.nombre ?? "—"}</dd></dl></div>
          <div><small>RECIBE</small><dl><dt>Nombre</dt><dd>{v.prestamo.quien}</dd><dt>Institución</dt><dd>{institucion ?? "Particular"}</dd><dt>CI / Celular</dt><dd className="linea-llenar" /></dl></div>
        </div>
        <table className="acta-tabla"><thead><tr><th>Nº</th><th>Código</th><th>Descripción</th><th>Cant.</th><th>Estado</th></tr></thead><tbody>
          {filas.map((x, i) => <tr key={i}><td>{i + 1}</td><td>{x.codigo}</td><td>{x.nombre}{x.detalle ? <small> · {x.detalle}</small> : null}</td><td>{x.cantidad}</td><td>{x.estado}</td></tr>)}
        </tbody></table>
        <div className="acta-plazo"><div><small>Sale el</small><b>{fechaLarga(sale)}</b></div><div className="clave"><small>Debe volver el</small><b>{fechaLarga(vuelve)}</b></div><div><small>Plazo</small><b>{plural(dias, "día", "días")}</b></div></div>
        {usos && <p className="acta-texto"><span className="sub">Para qué:</span> {usos}</p>}
        <ol className="acta-cond">{CONDICIONES.map((c) => <li key={c}>{c}</li>)}</ol>
        <div className="firmas tres">
          <div><span /><small>ENTREGA</small><b>{v.hizo?.nombre ?? ""}</b></div>
          <div><span /><small>RECIBE</small><b>{v.prestamo.quien}</b></div>
          <div><span /><small>AUTORIZA</small><b>{aut?.nombre ?? ""}</b></div>
        </div>
      </article>
    </Hoja>
  );
}
