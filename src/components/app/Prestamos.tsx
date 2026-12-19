"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useDatos, type PrestamoVista } from "@/lib/datos";
import { csv, descargar, fechaCorta, fechaLarga, plano, plural, hoyISO } from "@/lib/util";
import { Icono } from "./iconos";
import { IconoProducto } from "./iconos";
import { Avatar, Hoja, Insignia, Segmentado, Vacio } from "./ui";
import { useOperar } from "./Operar";

type Vista = "abiertos" | "atrasados" | "historial";

export function Prestamos() {
  const { api } = useDatos();
  const sp = useSearchParams();
  const operar = useOperar();
  const [vista, setVista] = useState<Vista>(api.atrasados.length ? "atrasados" : "abiertos");
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [acta, setActa] = useState<PrestamoVista | null>(null);
  const puede = api.puede("admin", "directivo", "staff", "mentor");

  const filtrar = (v: PrestamoVista) => {
    const t = plano(q.trim());
    return !t || plano(`${v.prestamo.quien} ${v.producto?.nombre ?? ""} ${v.institucion ?? ""} ${v.activo?.codigo ?? ""}`).includes(t);
  };
  const lista = useMemo(() => (vista === "atrasados" ? api.atrasados : api.abiertos).filter(filtrar), [api, vista, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const hist = useMemo(() => api.prestamos.filter((p) => p.devolucion != null).slice(0, 80).map((p) => {
    const s = api.movimiento.get(p.salida);
    const st = s?.stock_id ? api.stockPorId.get(s.stock_id) : undefined;
    const a = s?.activo ? api.activo.get(s.activo) : undefined;
    const prod = api.producto.get(a?.producto ?? st?.producto ?? "");
    return { p, s, prod, a };
  }).filter((h) => !q.trim() || plano(`${h.p.quien} ${h.prod?.nombre ?? ""}`).includes(plano(q.trim()))), [api, q]);

  // agrupa por persona para ver cuántas cosas tiene cada uno
  const porPersona = useMemo(() => {
    const m = new Map<string, PrestamoVista[]>();
    for (const v of lista) (m.get(v.prestamo.quien) ?? m.set(v.prestamo.quien, []).get(v.prestamo.quien)!).push(v);
    return [...m.entries()].sort((a, b) => Number(b[1].some((x) => x.atrasado)) - Number(a[1].some((x) => x.atrasado)) || b[1].length - a[1].length);
  }, [lista]);

  const exportar = () => descargar("prestamos-astra.csv", csv([
    ["Quién", "Qué", "Cantidad", "Institución", "Sale", "Vuelve", "Atraso (días)"],
    ...api.abiertos.map((v) => [v.prestamo.quien, v.producto?.nombre, v.cantidad, v.institucion, v.salida?.creado_en.slice(0, 10), v.prestamo.vuelve_el, v.diasAtraso]),
  ]));

  return (
    <div className="pagina">
      <div className="barra-filtros">
        <Segmentado etiqueta="Qué ver" valor={vista} onCambio={setVista} opciones={[{ v: "abiertos", l: `Afuera (${api.abiertos.length})` }, { v: "atrasados", l: "Atrasados", n: api.atrasados.length }, { v: "historial", l: "Historial" }]} />
        <div className="fila junto" style={{ flex: "1 1 320px", justifyContent: "flex-end" }}>
          <div className="campo-buscar"><Icono n="buscar" s={18} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Persona, material o institución" aria-label="Buscar préstamos" /></div>
          <button className="btn sec" onClick={exportar}><Icono n="descargar" s={18} />Excel</button>
        </div>
      </div>

      {vista !== "historial" ? (
        lista.length === 0 ? <section className="tarjeta"><Vacio icono="check" titulo={vista === "atrasados" ? "Nadie debe nada" : "No hay nada prestado"} texto={q ? "Prueba con otra búsqueda." : "Cuando alguien se lleve algo con fecha de vuelta, aparece aquí."} /></section> : (
          <div className="grupos-prestamo">
            {porPersona.map(([quien, items]) => (
              <section key={quien} className="tarjeta grupo-pres">
                <header>
                  <div className="fila junto" style={{ flexWrap: "nowrap" }}><Avatar nombre={quien} tam={42} /><div><h2>{quien}</h2><small>{plural(items.length, "cosa", "cosas")}{items[0]?.institucion ? ` · ${items[0].institucion}` : ""}</small></div></div>
                  {items.some((x) => x.atrasado) && <Insignia tono="alerta" icono="alerta">Atrasado</Insignia>}
                </header>
                <div className="lista">
                  {items.map((v) => (
                    <div key={v.prestamo.id} className="fila-item" style={{ cursor: "default" }}>
                      {v.producto ? <IconoProducto p={v.producto} tam={40} /> : <span />}
                      <div>
                        <span className="t">{v.producto?.nombre}{v.cantidad > 1 ? ` ×${v.cantidad}` : ""}{v.activo ? ` · ${v.activo.codigo}` : ""}</span>
                        <span className="s">{v.atrasado ? <b style={{ color: "var(--senal)" }}>{plural(v.diasAtraso, "día", "días")} de atraso</b> : `Vuelve el ${fechaCorta(v.prestamo.vuelve_el)}`}{v.salida?.uso ? ` · ${v.salida.uso}` : ""}</span>
                      </div>
                      <div className="fila junto">
                        {v.externo && <button className="btn chico fantasma" onClick={() => setActa(v)} aria-label="Ver acta"><Icono n="imprimir" s={16} />Acta</button>}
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
          {hist.length === 0 ? <Vacio icono="reloj" titulo="Sin historial" /> : (
            <div className="tabla-envoltura"><table className="tabla"><thead><tr><th>Quién</th><th>Qué</th><th>Salió</th><th>Volvió</th><th>Quedó</th></tr></thead><tbody>
              {hist.map(({ p, s, prod, a }) => {
                const dev = api.movimiento.get(p.devolucion!);
                const tarde = p.devuelto_en && p.devuelto_en.slice(0, 10) > p.vuelve_el;
                return <tr key={p.id}><td style={{ paddingLeft: 20 }}>{p.quien}</td><td>{prod?.nombre}{a ? ` · ${a.codigo}` : ""}{(s?.cantidad ?? 1) > 1 ? ` ×${s?.cantidad}` : ""}</td><td>{fechaCorta(s?.creado_en)}</td><td>{fechaCorta(p.devuelto_en)}{tarde && <Insignia tono="aviso">tarde</Insignia>}</td><td>{dev?.motivo?.startsWith("Volvió") ? <Insignia tono="alerta">{dev.motivo.replace("Volvió ", "")}</Insignia> : <Insignia tono="ok">Bien</Insignia>}</td></tr>;
              })}
            </tbody></table></div>
          )}
        </section>
      )}
      {acta && <Acta v={acta} onCerrar={() => setActa(null)} />}
    </div>
  );
}

function Acta({ v, onCerrar }: { v: PrestamoVista; onCerrar: () => void }) {
  const { api } = useDatos();
  const aut = v.salida?.autorizado_por ? api.persona.get(v.salida.autorizado_por) : undefined;
  return (
    <Hoja abierta onCerrar={onCerrar} titulo="Acta de préstamo" sub="Para imprimir o guardar como PDF" ancha
      pie={<><button className="btn sec" onClick={onCerrar}>Cerrar</button><button className="btn" onClick={() => window.print()}><Icono n="imprimir" s={18} />Imprimir o guardar PDF</button></>}>
      <article className="acta">
        <h3>ASTRA Bolivia · Acta de préstamo</h3>
        <p>Nº {String(v.prestamo.id).padStart(5, "0")} · {fechaLarga(v.salida?.creado_en ?? hoyISO())}</p>
        <dl>
          <dt>Institución</dt><dd>{v.institucion}</dd>
          <dt>Recibe</dt><dd>{v.prestamo.quien}</dd>
          <dt>Material</dt><dd>{v.producto?.nombre}{v.activo ? ` · ${v.activo.codigo}` : ""}{v.cantidad > 1 ? ` × ${v.cantidad}` : ""}</dd>
          {v.activo?.notas && <><dt>Detalle</dt><dd>{v.activo.notas}</dd></>}
          <dt>Para qué</dt><dd>{v.salida?.uso ?? "—"}</dd>
          <dt>Debe volver el</dt><dd>{fechaLarga(v.prestamo.vuelve_el)}</dd>
          <dt>Entrega</dt><dd>{v.hizo?.nombre}</dd>
          <dt>Autoriza</dt><dd>{aut?.nombre ?? "—"}</dd>
        </dl>
        <p className="acta-texto">La institución se compromete a cuidar el material y devolverlo en el mismo estado en la fecha indicada. Si algo se daña o se pierde, avisará a ASTRA Bolivia de inmediato.</p>
        <div className="firmas"><div><span /><small>Firma de quien recibe</small></div><div><span /><small>Firma de ASTRA</small></div></div>
      </article>
    </Hoja>
  );
}
