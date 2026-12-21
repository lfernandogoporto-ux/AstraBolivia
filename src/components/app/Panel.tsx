"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useDatos } from "@/lib/datos";
import { TarjetaInstalar } from "./Instalar";
import { TarjetaAvisos } from "./ActivarAvisos";
import { bs, diasEntre, fechaLarga, hace, hoyISO, plural, sumarDias, diaDe, unidades, fechaCorta } from "@/lib/util";
import { Icono, type NombreIcono } from "./iconos";
import { Avatar, Insignia, Vacio } from "./ui";
import { Barras, Chispa, Dona } from "./Graficos";
import { useOperar } from "./Operar";

const VERBO: Record<string, string> = { entrada: "Entró", salida: "Salió", prestamo: "Prestó", devolucion: "Devolvió", ajuste: "Ajustó", baja: "Dio de baja", traslado: "Movió" };
const VERBOS: Record<string, string> = { ...VERBO, entrada: "Entraron", salida: "Salieron" };
const ICONO: Record<string, NombreIcono> = { entrada: "mas", salida: "menos", prestamo: "prestamos", devolucion: "check", ajuste: "editar", baja: "basura", traslado: "mover" };

export function Panel() {
  const { api } = useDatos();
  const operar = useOperar();
  const hoy = hoyISO();
  const puedeOperar = api.puede("admin", "directivo", "staff", "mentor");
  const esStaff = api.puede("admin", "directivo", "staff");

  const d = useMemo(() => {
    const activos = api.productos.filter((p) => p.activo);
    const bajos = activos.filter((p) => api.estado(p) === "bajo"), agotados = activos.filter((p) => api.estado(p) === "agotado");
    const dias = Array.from({ length: 14 }, (_, i) => sumarDias(hoy, i - 13));
    const porDia = (f: (t: string) => boolean) => dias.map((dia) => api.movimientos.filter((m) => f(m.tipo) && diaDe(m.creado_en) === dia).length);
    const salidas = porDia((t) => t === "salida" || t === "prestamo"), entradas = porDia((t) => t === "entrada" || t === "devolucion");
    const prestados = dias.map((dia) => api.prestamos.filter((p) => p.devuelto_en == null ? true : diaDe(p.devuelto_en) > dia).length);
    const semana = Array.from({ length: 7 }, (_, i) => sumarDias(hoy, i - 6));
    const porSemana = semana.map((dia) => api.movimientos.filter((m) => (m.tipo === "salida" || m.tipo === "prestamo") && diaDe(m.creado_en) === dia).length);
    const etiquetas = semana.map((dia) => new Intl.DateTimeFormat("es-BO", { weekday: "narrow" }).format(new Date(dia + "T12:00:00")));
    const unidades = activos.reduce((n, p) => n + api.total(p), 0);
    const venceCaja = api.cajasAfuera.filter((c) => c.fuera_vuelve_el && c.fuera_vuelve_el < hoy);
    const sinVerificar = api.stock.filter((s) => !s.verificado_en || diasEntre(diaDe(s.verificado_en), hoy) > 90).length;
    return { activos, bajos, agotados, salidas, entradas, prestados, porSemana, etiquetas, unidades, venceCaja, sinVerificar };
  }, [api, hoy]);

  const atender: { clave: string; urgente: boolean; icono: NombreIcono; titulo: string; sub: string; boton?: React.ReactNode }[] = [];
  for (const v of api.atrasados.slice(0, 4)) {
    atender.push({
      clave: "a" + v.prestamo.id, urgente: true, icono: "reloj", titulo: `${v.producto?.nombre ?? "Material"}${v.activo ? ` · ${v.activo.codigo}` : ""} sigue afuera`,
      sub: `${v.prestamo.quien}${v.institucion && v.institucion !== v.prestamo.quien ? ` (${v.institucion})` : ""} · ${plural(v.diasAtraso, "día", "días")} de atraso`,
      boton: puedeOperar && <button className="btn chico" onClick={() => operar({ tipo: "devolver", prestamo: v.prestamo.id })}>Devolver</button>,
    });
  }
  for (const c of d.venceCaja) atender.push({ clave: "c" + c.id, urgente: true, icono: "caja", titulo: `${c.nombre} debía volver`, sub: `La tiene ${c.fuera_con} desde ${hace(c.fuera_desde!)}`, boton: puedeOperar && <button className="btn chico" onClick={() => operar({ tipo: "caja-volver", cajaId: c.id })}>Ya volvió</button> });
  for (const p of d.agotados.slice(0, 4)) atender.push({ clave: "g" + p.codigo, urgente: true, icono: "alerta", titulo: `${p.nombre} se agotó`, sub: `Mínimo ${p.stock_minimo} ${unidades(p.stock_minimo, p.unidad)}`, boton: esStaff && <button className="btn chico" onClick={() => operar({ tipo: "reponer", producto: p.codigo })}>Reponer</button> });
  for (const p of d.bajos.slice(0, 4)) atender.push({ clave: "b" + p.codigo, urgente: false, icono: "reponer", titulo: `${p.nombre} está bajo`, sub: `${api.enCasa(p) === 1 ? "Queda" : "Quedan"} ${api.enCasa(p)}, el mínimo es ${p.stock_minimo} ${unidades(p.stock_minimo, p.unidad)}`, boton: esStaff && <button className="btn chico sec" onClick={() => operar({ tipo: "reponer", producto: p.codigo })}>Reponer</button> });
  for (const a of api.mantenimientoVencido.slice(0, 3)) {
    const p = api.producto.get(a.producto);
    atender.push({ clave: "m" + a.codigo, urgente: false, icono: "llave", titulo: `Mantenimiento de ${p?.nombre ?? a.codigo}`, sub: `${a.codigo} · cada ${a.mantenimiento_cada_dias} días · último ${fechaCorta(a.ultimo_mantenimiento)}` });
  }

  const sano = d.activos.length - d.bajos.length - d.agotados.length;
  const nombre = api.yo?.nombre.split(" ")[0] ?? "";
  const reciente = api.movimientos.slice(0, 8);

  return (
    <div className="pagina">
      <TarjetaInstalar />
      <TarjetaAvisos />
      <div className="saludo">
        <div><h2>Hola, {nombre}</h2><p>{fechaLarga(hoy)}</p></div>
        {puedeOperar && (
          <div className="atajos-op">
            <Link className="btn" href="/inventario?accion=sacar"><Icono n="menos" s={18} />Sacar o prestar</Link>
            <Link className="btn sec" href="/prestamos"><Icono n="check" s={18} />Devolver</Link>
            {esStaff && <Link className="btn sec" href="/reponer"><Icono n="reponer" s={18} />Reponer</Link>}
          </div>
        )}
      </div>

      <div className="kpis">
        <Link href="/inventario" className="kpi"><small>Cosas en ASTRA</small><span className="cifra">{d.unidades.toLocaleString("es-BO")}</span><Chispa datos={d.entradas} /></Link>
        {puedeOperar && <Link href="/prestamos" className="kpi"><small>{esStaff ? "Prestadas ahora" : "Tienes prestadas"}</small><span className="cifra">{api.abiertos.length}</span><Chispa datos={d.prestados} color="#7a4fe0" /></Link>}
        {puedeOperar && <Link href="/prestamos" className={`kpi${api.atrasados.length ? " alerta" : ""}`}><small>{esStaff ? "Atrasadas" : "Se te pasó la fecha"}</small><span className="cifra">{api.atrasados.length}</span><Chispa datos={d.salidas} color={api.atrasados.length ? "var(--senal)" : "var(--ok)"} /></Link>}
        <Link href={esStaff ? "/reponer" : "/inventario"} className={`kpi${d.agotados.length ? " alerta" : ""}`}><small>Por reponer</small><span className="cifra">{d.bajos.length + d.agotados.length}</span><Chispa datos={d.salidas} color="#d19012" /></Link>
      </div>

      {esStaff && api.valorInventario > 0 && (
        <section className="dinero-fila" aria-label="Dinero">
          <Link href="/inventario" className="dinero"><small><Icono n="dinero" s={16} />Vale lo que hay</small><b className="cifra">{bs(api.valorInventario)}</b><span className="sub">todo el inventario, a precio de compra</span></Link>
          <Link href="/reporte" className="dinero"><small><Icono n="reporte" s={16} />Gastado este mes</small><b className="cifra">{bs(api.gastoEntre(hoy.slice(0, 8) + "01", hoy))}</b><span className="sub">ver reporte del mes</span></Link>
          <Link href="/reponer" className="dinero"><small><Icono n="reponer" s={16} />Reponer costaría</small><b className="cifra">{bs(api.costoReponer)}</b><span className="sub">{plural(d.bajos.length + d.agotados.length, "producto", "productos")} por reponer</span></Link>
        </section>
      )}

      <div className="rejilla-2">
        <section className="tarjeta" aria-labelledby="h-atender">
          <header><h2 id="h-atender">Para atender hoy</h2><small>{atender.length ? plural(atender.length, "cosa", "cosas") : "todo en orden"}</small></header>
          {atender.length === 0 ? <Vacio icono="check" titulo="Todo en orden" texto="Nada atrasado, nada agotado. Buen trabajo." /> : (
            <div className="atender">
              {atender.map((a) => (
                <div key={a.clave} className={`atender-item${a.urgente ? " urgente" : ""}`}>
                  <span className="punto"><Icono n={a.icono} s={20} /></span>
                  <div><span className="t">{a.titulo}</span><span className="s">{a.sub}</span></div>
                  {a.boton}
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="pila" style={{ gap: 20 }}>
          <section className="tarjeta" aria-labelledby="h-estado">
            <header><h2 id="h-estado">Estado del material</h2></header>
            <Dona centro={d.activos.length} sub="productos" partes={[{ n: sano, color: "var(--ok)", etiqueta: "Bien" }, { n: d.bajos.length, color: "#e0a526", etiqueta: "Poco" }, { n: d.agotados.length, color: "var(--senal)", etiqueta: "Agotado" }]} />
          </section>
          {puedeOperar && <section className="tarjeta" aria-labelledby="h-sem">
            <header><h2 id="h-sem">{esStaff ? "Salidas esta semana" : "Lo que sacaste esta semana"}</h2><small>{plural(d.porSemana.reduce((a, b) => a + b, 0), "movimiento", "movimientos")}</small></header>
            <Barras datos={d.porSemana} etiquetas={d.etiquetas} />
          </section>}
        </div>
      </div>

      {puedeOperar && <div className="rejilla-2">
        <section className="tarjeta" aria-labelledby="h-act">
          <header><h2 id="h-act">{esStaff ? "Lo último que pasó" : "Lo último que hiciste"}</h2></header>
          <ul className="actividad" style={{ margin: 0, padding: 0 }}>
            {reciente.map((m) => {
              const st = m.stock_id ? api.stockPorId.get(m.stock_id) : undefined;
              const act = m.activo ? api.activo.get(m.activo) : undefined;
              const p = api.producto.get(act?.producto ?? st?.producto ?? "");
              const quien = api.persona.get(m.hizo);
              return (
                <li key={m.id}>
                  <span className={`mov-ico ${m.tipo}`}><Icono n={ICONO[m.tipo] ?? "info"} s={17} /></span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>{(m.cantidad > 1 ? VERBOS : VERBO)[m.tipo]} {m.cantidad > 1 ? `${m.cantidad} ` : ""}{p?.nombre ?? "material"}</div>
                    <div className="sub">{quien?.nombre ?? "—"}{m.para && m.para !== quien?.nombre ? ` → ${m.para}` : ""}{m.motivo ? ` · ${m.motivo}` : ""}</div>
                  </div>
                  <span className="sub" style={{ whiteSpace: "nowrap" }}>{hace(m.creado_en)}</span>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="tarjeta" aria-labelledby="h-pres">
          <header><h2 id="h-pres">{esStaff ? "Quién tiene qué" : "Lo que tienes prestado"}</h2><Link href="/prestamos" className="btn chico fantasma">Ver todo</Link></header>
          {api.abiertos.length === 0 ? <Vacio icono="prestamos" titulo={esStaff ? "Nada prestado" : "No tienes nada prestado"} /> : (
            <div className="lista">
              {api.abiertos.slice(0, 6).map((v) => (
                <div key={v.prestamo.id} className="fila-item" style={{ cursor: "default" }}>
                  <Avatar nombre={v.prestamo.quien} tam={38} />
                  <div><span className="t">{v.prestamo.quien}</span><span className="s">{v.producto?.nombre}{v.cantidad > 1 ? ` ×${v.cantidad}` : ""}</span></div>
                  <Insignia tono={v.atrasado ? "alerta" : "neutro"} icono={v.atrasado ? "alerta" : "reloj"}>{v.atrasado ? `${v.diasAtraso} d tarde` : `vuelve ${new Intl.DateTimeFormat("es-BO", { day: "numeric", month: "short" }).format(new Date(v.prestamo.vuelve_el + "T12:00:00")).replace(".", "")}`}</Insignia>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>}
      {esStaff && d.sinVerificar > 0 && (
        <p className="sub" style={{ textAlign: "center", margin: 0 }}>{plural(d.sinVerificar, "lugar lleva", "lugares llevan")} más de 3 meses sin contarse. Entra al plano, abre el mueble y toca “Todo está en su lugar”.</p>
      )}
    </div>
  );
}
