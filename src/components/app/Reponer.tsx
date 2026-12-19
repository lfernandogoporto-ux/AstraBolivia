"use client";

import { useMemo, useState } from "react";
import { useDatos } from "@/lib/datos";
import { bs, hoyISO, fechaDocumento, fechaLarga, plural, unidades } from "@/lib/util";
import { pdfCompras } from "@/lib/pdf";
import { Icono } from "./iconos";
import { IconoProducto } from "./iconos";
import { Cantidad, Insignia, Vacio, useAviso } from "./ui";
import { useOperar } from "./Operar";

export function Reponer() {
  const { api } = useDatos();
  const aviso = useAviso();
  const operar = useOperar();
  const costos = useMemo(() => new Map(api.costos.map((c) => [c.producto, c.costo_referencia])), [api.costos]);
  const verCosto = api.puede("admin", "directivo", "staff");
  const items = useMemo(() => api.productos.filter((p) => p.activo && api.estado(p) !== "ok").map((p) => {
    const falta = Math.max(1, (p.cantidad_reposicion ?? p.stock_minimo * 2) - api.enCasa(p) + (p.cantidad_reposicion ? 0 : 0));
    return { p, sugerida: p.cantidad_reposicion ?? Math.max(1, p.stock_minimo * 2 - api.enCasa(p)), falta };
  }).sort((a, b) => Number(api.estado(a.p) !== "agotado") - Number(api.estado(b.p) !== "agotado") || a.p.nombre.localeCompare(b.p.nombre, "es")), [api]);
  const [cant, setCant] = useState<Record<string, number>>({});
  const [fuera, setFuera] = useState<Set<string>>(new Set());
  const [armando, setArmando] = useState(false);
  const n = (c: string, sug: number) => cant[c] ?? sug;
  const elegidos = items.filter((i) => !fuera.has(i.p.codigo));
  const total = elegidos.reduce((s, i) => s + (Number(costos.get(i.p.codigo)) || 0) * n(i.p.codigo, i.sugerida), 0);

  const texto = () => [`*Lista de compras · ASTRA Bolivia*`, fechaLarga(hoyISO()), "", ...elegidos.map((i) => `• ${n(i.p.codigo, i.sugerida)} ${unidades(n(i.p.codigo, i.sugerida), i.p.unidad)} — ${i.p.nombre}${i.p.especificacion ? ` (${i.p.especificacion})` : ""}`), ...(verCosto && total ? ["", `Total estimado: ${bs(total)}`] : [])].join("\n");
  const copiar = async () => { await navigator.clipboard.writeText(texto()); aviso("Lista copiada. Pégala en WhatsApp."); };
  const wa = () => window.open(`https://wa.me/?text=${encodeURIComponent(texto())}`, "_blank", "noopener");
  const bajarPdf = async () => {
    setArmando(true);
    try {
      await pdfCompras({
        hoy: fechaDocumento(hoyISO()), conPrecios: verCosto, total: bs(total), sinPrecio: elegidos.filter((i) => !costos.get(i.p.codigo)).length,
        filas: elegidos.map((i) => { const q = n(i.p.codigo, i.sugerida), cu = Number(costos.get(i.p.codigo)) || 0; return {
          codigo: i.p.codigo, nombre: i.p.nombre, detalle: i.p.especificacion ?? "", cantidad: `${q} ${unidades(q, i.p.unidad)}`, hay: api.enCasa(i.p), minimo: i.p.stock_minimo,
          agotado: api.estado(i.p) === "agotado", precio: cu ? bs(cu) : "-", subtotal: cu ? bs(cu * q) : "-" }; }),
      }, `compras-astra-${hoyISO()}.pdf`);
    } catch { aviso("No se pudo armar el PDF. Prueba de nuevo.", { tono: "error" }); }
    setArmando(false);
  };

  if (!api.puede("admin", "directivo", "staff")) return <div className="pagina"><Vacio icono="candado" titulo="Esta pantalla es del staff" /></div>;
  return (
    <div className="pagina">
      <div className="barra-filtros">
        <div><h2 style={{ fontSize: 22 }}>Lista de compras</h2><p className="sub" style={{ margin: 0 }}>{items.length ? `${plural(items.length, "producto está", "productos están")} bajo el mínimo.` : "Nada por reponer."}</p></div>
        <div className="fila junto">
          <button className="btn sec" onClick={() => void copiar()} disabled={!elegidos.length}><Icono n="copiar" s={18} />Copiar</button>
          <button className="btn sec" onClick={() => void bajarPdf()} disabled={!elegidos.length || armando}><Icono n="descargar" s={18} />{armando ? "Armando…" : "PDF"}</button>
          <button className="btn" onClick={wa} disabled={!elegidos.length}><Icono n="compartir" s={18} />WhatsApp</button>
        </div>
      </div>
      {verCosto && items.length > 0 && (
        <div className="dinero-fila">
          <div className="dinero"><small>Reponer lo marcado costaría</small><b className="cifra">{bs(total)}</b><span className="sub">{plural(elegidos.length, "producto", "productos")}{elegidos.some((i) => !costos.get(i.p.codigo)) ? " · algunos sin precio" : ""}</span></div>
          <div className="dinero"><small>Gastado este mes</small><b className="cifra">{bs(api.gastoEntre(hoyISO().slice(0, 8) + "01", hoyISO()))}</b><span className="sub">en compras anotadas</span></div>
        </div>
      )}
      {items.length === 0 ? <section className="tarjeta"><Vacio icono="check" titulo="Todo en orden" texto="Cuando algo baje del mínimo aparece aquí con la cantidad sugerida." /></section> : (
        <section className="tarjeta sin-relleno">
          <div className="lista" style={{ padding: "6px 10px" }}>
            {items.map(({ p, sugerida }) => {
              const marcado = !fuera.has(p.codigo), est = api.estado(p), cu = Number(costos.get(p.codigo)) || 0;
              return (
                <div key={p.codigo} className={`fila-compra${marcado ? "" : " off"}`}>
                  <input type="checkbox" checked={marcado} onChange={() => setFuera((s) => { const x = new Set(s); if (marcado) x.add(p.codigo); else x.delete(p.codigo); return x; })} aria-label={`Incluir ${p.nombre}`} />
                  <IconoProducto p={p} tam={40} />
                  <div style={{ minWidth: 0 }}><div className="t-fuerte">{p.nombre}</div><div className="sub">{p.especificacion ?? p.codigo} · hay {api.enCasa(p)}, mínimo {p.stock_minimo}{verCosto && cu ? ` · ${bs(cu)} c/u` : ""}</div></div>
                  {est === "agotado" ? <Insignia tono="alerta">Agotado</Insignia> : <Insignia tono="aviso">Poco</Insignia>}
                  {verCosto && <b className="cifra compra-sub">{cu ? bs(cu * n(p.codigo, sugerida)) : "—"}</b>}
                  <div style={{ width: 170 }}><Cantidad valor={n(p.codigo, sugerida)} onCambio={(v) => setCant({ ...cant, [p.codigo]: v })} unidad={p.unidad} /></div>
                  <button className="btn chico sec no-imprimir" onClick={() => operar({ tipo: "reponer", producto: p.codigo })}>Ya llegó</button>
                </div>
              );
            })}
          </div>
          {verCosto && total > 0 && <div className="total-compra"><span>Reponer lo marcado costaría</span><b className="cifra">{bs(total)}</b></div>}
        </section>
      )}
    </div>
  );
}
