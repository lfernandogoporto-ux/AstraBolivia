"use client";

// Reporte del mes: qué salió, para qué área, cuánto se gastó y cuánto vale lo que hay. Se imprime o se descarga como PDF.
import { useMemo, useState } from "react";
import { useDatos } from "@/lib/datos";
import type { Movimiento } from "@/lib/tipos";
import { bs, csv, descargar, fechaCorta, hoyISO, plural } from "@/lib/util";
import { Icono, IconoProducto } from "./iconos";
import { Vacio } from "./ui";
import { pdfReporte } from "@/lib/pdf";

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const TIPOS: Record<string, string> = { salida: "Salida", prestamo: "Préstamo", devolucion: "Devolución", entrada: "Entrada", baja: "Baja", ajuste: "Ajuste", traslado: "Traslado" };
const finDeMes = (mes: string) => { const [a, m] = mes.split("-").map(Number); return new Date(a!, m!, 0, 12).toISOString().slice(0, 10); };

export function Reporte() {
  const { api } = useDatos();
  const [mes, setMes] = useState(hoyISO().slice(0, 7));
  const [armando, setArmando] = useState(false);
  const [error, setError] = useState("");
  const desde = `${mes}-01`, hasta = finDeMes(mes);
  const nombreMes = `${MESES[Number(mes.slice(5)) - 1]} de ${mes.slice(0, 4)}`;

  const r = useMemo(() => {
    const prodDe = (m: Movimiento) => {
      const codigo = m.activo ? api.activo.get(m.activo)?.producto : m.stock_id ? api.stockPorId.get(m.stock_id)?.producto : undefined;
      return codigo ? api.producto.get(codigo) : undefined;
    };
    const movs = api.movimientos.filter((m) => { const d = m.creado_en.slice(0, 10); return d >= desde && d <= hasta; });
    const salen = movs.filter((m) => m.tipo === "salida" || m.tipo === "prestamo");
    const cuenta = (t: Movimiento["tipo"]) => movs.filter((m) => m.tipo === t).length;
    const consumido = movs.filter((m) => m.tipo === "salida").reduce((n, m) => { const p = prodDe(m); return n + (p ? api.costo(p) * m.cantidad : 0); }, 0);
    const bajas = movs.filter((m) => m.tipo === "baja");
    const perdido = bajas.reduce((n, m) => { const p = prodDe(m); return n + (p ? api.costo(p) * m.cantidad : 0); }, 0);

    const porArea = new Map<string, { n: number; bs: number }>();
    for (const m of salen) {
      const k = m.rama ?? "—"; const p = prodDe(m);
      const x = porArea.get(k) ?? { n: 0, bs: 0 };
      x.n += m.cantidad; x.bs += m.tipo === "salida" && p ? api.costo(p) * m.cantidad : 0;
      porArea.set(k, x);
    }
    const areas = [...porArea.entries()].map(([k, v]) => ({ nombre: k === "—" ? "Sin área" : api.rama.get(k)?.nombre ?? k, ...v })).sort((a, b) => b.n - a.n);

    const porProd = new Map<string, number>();
    for (const m of salen) { const p = prodDe(m); if (p) porProd.set(p.codigo, (porProd.get(p.codigo) ?? 0) + m.cantidad); }
    const top = [...porProd.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([c, n]) => ({ p: api.producto.get(c)!, n }));

    const porQuien = new Map<string, number>();
    for (const m of salen) { const k = m.para ?? api.persona.get(m.hizo)?.nombre ?? "—"; porQuien.set(k, (porQuien.get(k) ?? 0) + m.cantidad); }
    const quienes = [...porQuien.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);

    const compras = api.compras.filter((c) => { const d = c.creado_en.slice(0, 10); return d >= desde && d <= hasta; });
    const gastado = compras.reduce((n, c) => n + c.total, 0);
    const atrasos = api.prestamos.filter((p) => p.vuelve_el >= desde && p.vuelve_el <= hasta && ((p.devuelto_en && p.devuelto_en.slice(0, 10) > p.vuelve_el) || (!p.devuelto_en && p.vuelve_el < api.hoy))).length;
    const cursos = api.reservas.filter((x) => x.fecha >= desde && x.fecha <= hasta && x.estado !== "cancelada");
    return { movs, salen, cuenta, consumido, bajas, perdido, areas, top, quienes, compras, gastado, atrasos, cursos, prodDe };
  }, [api, desde, hasta]);

  const maxArea = Math.max(1, ...r.areas.map((a) => a.n));
  const excel = () => descargar(`reporte-astra-${mes}.csv`, csv([
    ["Fecha", "Tipo", "Producto", "Cantidad", "Para", "Área", "Para qué", "Costo unitario", "Total Bs"],
    ...r.movs.map((m) => { const p = r.prodDe(m); const cu = p ? api.costo(p) : 0; return [m.creado_en.slice(0, 10), m.tipo, p?.nombre ?? "", m.cantidad, m.para ?? "", m.rama ? api.rama.get(m.rama)?.nombre ?? m.rama : "", m.uso ?? "", cu || "", cu ? (cu * m.cantidad).toFixed(2) : ""]; }),
  ]));

  const bajarPdf = async () => {
    setArmando(true); setError("");
    try {
      await pdfReporte({
        titulo: `Reporte de ${nombreMes}`,
        hecho: `Hecho el ${fechaCorta(hoyISO())} de ${hoyISO().slice(0, 4)}`,
        dinero: [
          { etiqueta: "Gastado en compras", valor: bs(r.gastado), nota: plural(r.compras.length, "compra anotada", "compras anotadas") },
          { etiqueta: "Material gastado", valor: bs(r.consumido), nota: "lo que salió y no vuelve" },
          { etiqueta: "Vale lo que hay hoy", valor: bs(api.valorInventario), nota: "a precio de compra" },
          ...(r.perdido > 0 ? [{ etiqueta: "Dado de baja", valor: bs(r.perdido), nota: plural(r.bajas.length, "baja", "bajas") }] : []),
        ],
        numeros: [
          { etiqueta: "salidas", valor: r.cuenta("salida") },
          { etiqueta: "préstamos", valor: r.cuenta("prestamo") },
          { etiqueta: "devoluciones", valor: r.cuenta("devolucion") },
          { etiqueta: "entradas", valor: r.cuenta("entrada") },
          { etiqueta: "préstamos atrasados", valor: r.atrasos, mal: r.atrasos > 0 },
          { etiqueta: "cursos con reserva", valor: r.cursos.length },
        ],
        areas: r.areas.map((a) => ({ nombre: a.nombre, n: a.n, bs: a.bs > 0 ? bs(a.bs) : undefined })),
        top: r.top.map(({ p, n }) => ({ nombre: p.nombre, codigo: p.codigo, n })),
        quienes: r.quienes.map(([nombre, n]) => ({ nombre, n })),
        compras: r.compras.map((c) => ({ fecha: fechaCorta(c.creado_en), producto: api.producto.get(c.producto)?.nombre ?? c.producto, detalle: `${c.cantidad} × ${bs(c.costo_unitario)}`, total: bs(c.total) })),
        gastado: bs(r.gastado),
        movimientos: [...r.movs].sort((a, b) => a.creado_en.localeCompare(b.creado_en)).map((m) => ({
          fecha: fechaCorta(m.creado_en), tipo: TIPOS[m.tipo] ?? m.tipo, producto: r.prodDe(m)?.nombre ?? "—", cantidad: m.cantidad,
          para: m.para ?? api.persona.get(m.hizo)?.nombre ?? "", area: m.rama ? api.rama.get(m.rama)?.nombre ?? m.rama : "",
        })),
        vacio: r.movs.length === 0 && r.compras.length === 0,
      }, `reporte-astra-${mes}.pdf`);
    } catch { setError("No se pudo armar el PDF. Prueba de nuevo."); }
    setArmando(false);
  };

  if (!api.puede("admin", "directivo", "staff")) return <div className="pagina"><Vacio icono="candado" titulo="El reporte es para el staff y los directivos" /></div>;
  return (
    <div className="pagina reporte">
      <div className="barra-filtros no-imprimir">
        <label className="fila junto"><span className="rotulo">Mes</span><input type="month" value={mes} max={hoyISO().slice(0, 7)} onChange={(e) => e.target.value && setMes(e.target.value)} className="campo" style={{ width: 190 }} aria-label="Mes del reporte" /></label>
        <div className="fila junto">
          <button className="btn sec" onClick={excel}><Icono n="descargar" s={18} />Excel</button>
          <button className="btn sec" onClick={() => window.print()}><Icono n="imprimir" s={18} />Imprimir</button>
          <button className="btn" onClick={bajarPdf} disabled={armando}><Icono n="descargar" s={18} />{armando ? "Armando PDF…" : "Descargar PDF"}</button>
        </div>
      </div>
      {error && <p role="alert" className="sub no-imprimir" style={{ color: "#b00c4a", margin: "0 0 12px" }}>{error}</p>}

      <header className="rep-cab">
        <div><h2>Reporte de {nombreMes}</h2><p className="sub">ASTRA Bolivia · inventario · hecho el {fechaCorta(hoyISO())}</p></div>
      </header>

      <div className="dinero-fila">
        <div className="dinero"><small><Icono n="dinero" s={16} />Gastado en compras</small><b className="cifra">{bs(r.gastado)}</b><span className="sub">{plural(r.compras.length, "compra anotada", "compras anotadas")}</span></div>
        <div className="dinero"><small><Icono n="menos" s={16} />Material gastado</small><b className="cifra">{bs(r.consumido)}</b><span className="sub">lo que salió y no vuelve</span></div>
        <div className="dinero"><small><Icono n="inventario" s={16} />Vale lo que hay hoy</small><b className="cifra">{bs(api.valorInventario)}</b><span className="sub">a precio de compra</span></div>
        {r.perdido > 0 && <div className="dinero"><small><Icono n="basura" s={16} />Dado de baja</small><b className="cifra">{bs(r.perdido)}</b><span className="sub">{plural(r.bajas.length, "baja", "bajas")}</span></div>}
      </div>

      <div className="rep-numeros">
        <div><b className="cifra">{r.cuenta("salida")}</b><small>salidas</small></div>
        <div><b className="cifra">{r.cuenta("prestamo")}</b><small>préstamos</small></div>
        <div><b className="cifra">{r.cuenta("devolucion")}</b><small>devoluciones</small></div>
        <div><b className="cifra">{r.cuenta("entrada")}</b><small>entradas</small></div>
        <div className={r.atrasos ? "mal" : ""}><b className="cifra">{r.atrasos}</b><small>préstamos atrasados</small></div>
        <div><b className="cifra">{r.cursos.length}</b><small>cursos con reserva</small></div>
      </div>

      {r.movs.length === 0 && r.compras.length === 0 ? <section className="tarjeta"><Vacio icono="reporte" titulo={`No hubo movimientos en ${nombreMes}`} texto="Elige otro mes. Se guardan los últimos 4 meses en este aparato." /></section> : (
        <div className="rejilla-2">
          <section className="tarjeta">
            <header><h2>Por área</h2><small>cosas que salieron</small></header>
            {r.areas.length === 0 ? <p className="sub">Nada salió este mes.</p> : (
              <ul className="rep-barras">{r.areas.map((a) => (
                <li key={a.nombre}><span>{a.nombre}</span><i style={{ "--w": `${(a.n / maxArea) * 100}%` } as React.CSSProperties} /><b className="cifra">{a.n}</b>{a.bs > 0 && <small className="sub">{bs(a.bs)}</small>}</li>
              ))}</ul>
            )}
          </section>
          <section className="tarjeta">
            <header><h2>Lo más usado</h2><small>top 10</small></header>
            {r.top.length === 0 ? <p className="sub">Nada salió este mes.</p> : (
              <ol className="rep-top">{r.top.map(({ p, n }) => <li key={p.codigo}><IconoProducto p={p} tam={30} /><span>{p.nombre}</span><b className="cifra">{n}</b></li>)}</ol>
            )}
          </section>
          <section className="tarjeta">
            <header><h2>Quién usó más</h2><small>personas o actividades</small></header>
            {r.quienes.length === 0 ? <p className="sub">—</p> : <ol className="rep-top">{r.quienes.map(([q, n]) => <li key={q}><span className="rep-ini">{q.slice(0, 1).toUpperCase()}</span><span>{q}</span><b className="cifra">{n}</b></li>)}</ol>}
          </section>
          <section className="tarjeta">
            <header><h2>Compras del mes</h2><small>{bs(r.gastado)}</small></header>
            {r.compras.length === 0 ? <p className="sub">No se anotaron compras. Al reponer, anota el precio y aparece aquí.</p> : (
              <ul className="precios-lista">{r.compras.map((c) => { const p = api.producto.get(c.producto); return (
                <li key={c.id}><span className="sub">{fechaCorta(c.creado_en)}</span><span>{p?.nombre ?? c.producto} · {c.cantidad} × {bs(c.costo_unitario)}</span><span /><b className="cifra">{bs(c.total)}</b></li>); })}</ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
