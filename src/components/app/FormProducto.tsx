"use client";

import { useState } from "react";
import { useDatos } from "@/lib/datos";
import { actualizar, guardarCosto, insertar, subirFoto } from "@/lib/acciones";
import type { Producto, TipoBien } from "@/lib/tipos";
import { Campo, Chips, Hoja, useAviso, useRevisar, Numero } from "./ui";
import { IconoProducto, Icono } from "./iconos";
import { Elegir } from "./Elegir";

export function FormProducto({ producto, onCerrar }: { producto?: Producto; onCerrar: () => void }) {
  const { api, recargar } = useDatos();
  const aviso = useAviso();
  const [f, setF] = useState({
    nombre: producto?.nombre ?? "", especificacion: producto?.especificacion ?? "", subcategoria: producto?.subcategoria ?? api.subcategorias[0]?.codigo ?? "",
    tipo_bien: (producto?.tipo_bien ?? "consumible") as TipoBien, unidad: producto?.unidad ?? "unidad", stock_minimo: producto?.stock_minimo ?? 0,
    cantidad_reposicion: producto?.cantidad_reposicion ?? 0, rama: producto?.rama ?? "", foto_url: producto?.foto_url ?? "", activo: producto?.activo ?? true,
  });
  const verCosto = api.puede("admin", "directivo");
  const costoAntes = producto ? api.costos.find((c) => c.producto === producto.codigo)?.costo_referencia : null;
  const [costo, setCosto] = useState(costoAntes != null ? String(Number(costoAntes)) : "");
  const [guardando, setGuardando] = useState(false);
  const [subiendo, setSubiendo] = useState(false);
  const poner = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const { error, intentar } = useRevisar({ nombre: f.nombre.trim().length < 2 && "Escribe el nombre del producto.", categoria: !f.subcategoria && "Elige una categoría." });

  const codigoNuevo = () => {
    const n = api.productos.filter((p) => p.subcategoria === f.subcategoria).reduce((m, p) => Math.max(m, Number(p.codigo.split("-").pop()) || 0), 0) + 1;
    return `${f.subcategoria}-${String(n).padStart(3, "0")}`;
  };

  const guardar = async () => {
    setGuardando(true);
    const fila = { nombre: f.nombre.trim(), especificacion: f.especificacion.trim() || null, subcategoria: f.subcategoria, tipo_bien: f.tipo_bien, unidad: f.unidad.trim() || "unidad",
      stock_minimo: f.stock_minimo, cantidad_reposicion: f.cantidad_reposicion || null, rama: f.rama || null, foto_url: f.foto_url || null, activo: f.activo };
    const codigo = producto?.codigo ?? codigoNuevo();
    const r = producto ? await actualizar("productos", fila, { codigo }) : await insertar("productos", { ...fila, codigo });
    if (!r.ok) { setGuardando(false); return aviso(r.error, { tono: "error" }); }
    const nuevoCosto = costo.trim() === "" ? null : Math.max(0, Number(costo.replace(",", ".")) || 0);
    if (verCosto && nuevoCosto !== (costoAntes == null ? null : Number(costoAntes))) {
      const c = await guardarCosto(codigo, nuevoCosto);
      if (!c.ok) aviso(`La ficha se guardó, pero el costo no: ${c.error}`, { tono: "error" });
    }
    setGuardando(false);
    aviso(producto ? "Ficha guardada." : "Producto creado.");
    await recargar();
    onCerrar();
  };

  const subir = async (file: File | undefined) => {
    if (!file) return;
    setSubiendo(true);
    const r = await subirFoto(file, "productos");
    setSubiendo(false);
    if (!r.ok) return aviso(r.error, { tono: "error" });
    poner("foto_url", r.datos ?? "");
  };

  return (
    <Hoja abierta onCerrar={onCerrar} titulo={producto ? "Editar ficha" : "Producto nuevo"} sub={producto?.codigo}
      pie={<><button className="btn sec" onClick={onCerrar}>Cancelar</button><button className="btn" disabled={guardando || subiendo} aria-busy={guardando} onClick={intentar(guardar)}>{guardando ? "Guardando…" : "Guardar"}</button></>}>
      <div className="fila">
        <IconoProducto p={{ nombre: f.nombre, subcategoria: f.subcategoria, foto_url: f.foto_url || null }} tam={72} />
        <label className="btn sec chico"><Icono n="camara" s={16} />{subiendo ? "Subiendo…" : f.foto_url ? "Cambiar foto" : "Poner foto"}<input type="file" accept="image/*" capture="environment" hidden onChange={(e) => void subir(e.target.files?.[0])} /></label>
        {f.foto_url && <button className="btn fantasma chico" onClick={() => poner("foto_url", "")}>Quitar</button>}
      </div>
      <Campo etiqueta="Nombre" error={error("nombre")}><input type="text" value={f.nombre} onChange={(e) => poner("nombre", e.target.value)} autoFocus={!producto} /></Campo>
      <Campo etiqueta="Descripción (medidas, color, marca)"><input type="text" value={f.especificacion} onChange={(e) => poner("especificacion", e.target.value)} /></Campo>
      <Campo etiqueta="Categoría" error={error("categoria")}>
        {producto ? <p style={{ margin: 0, fontWeight: 600 }}>{api.subcategorias.find((s) => s.codigo === f.subcategoria)?.nombre ?? f.subcategoria}</p>
          : <Elegir etiqueta="Categoría" vacia="Elige una categoría…" valor={f.subcategoria} onCambio={(v) => poner("subcategoria", v)} opciones={api.subcategorias.slice().sort((a, b) => a.categoria.localeCompare(b.categoria, "es") || a.nombre.localeCompare(b.nombre, "es")).map((s) => ({ v: s.codigo, l: s.nombre, s: s.categoria }))} />}
      </Campo>
      <Campo etiqueta="Qué tipo de cosa es" ayuda="Se gasta: se acaba (hojas, pegamento). Se reutiliza: vuelve (tijeras). Equipo con código: cada unidad tiene su número (osciloscopio, torno).">
        <Chips etiqueta="Tipo" valor={f.tipo_bien} onCambio={(v) => poner("tipo_bien", v)} opciones={[{ v: "consumible", l: "Se gasta" }, { v: "reutilizable", l: "Se reutiliza" }, { v: "activo", l: "Equipo con código" }]} />
      </Campo>
      <div className="dos">
        <Campo etiqueta="Unidad"><input type="text" value={f.unidad} onChange={(e) => poner("unidad", e.target.value)} placeholder="unidad, caja, rollo…" /></Campo>
        <Campo etiqueta="Mínimo antes de avisar"><Numero entero valor={f.stock_minimo} onCambio={(v) => poner("stock_minimo", v)} /></Campo>
      </div>
      <Campo etiqueta="Cuánto se compra cada vez (opcional)"><Numero entero valor={f.cantidad_reposicion} onCambio={(v) => poner("cantidad_reposicion", v)} /></Campo>
      {verCosto && <Campo etiqueta="Costo de cada uno (Bs)" ayuda="Lo que cuesta comprar una unidad. Al reponer se actualiza solo con el precio nuevo."><input type="text" inputMode="decimal" value={costo} onChange={(e) => setCosto(e.target.value.replace(/[^0-9.,]/g, ""))} placeholder="Ej.: 12,50" /></Campo>}
      <Campo etiqueta="Área"><Chips etiqueta="Área" valor={f.rama} onCambio={(v) => poner("rama", f.rama === v ? "" : v)} opciones={api.ramas.filter((r) => r.activa).map((r) => ({ v: r.codigo, l: r.nombre }))} /></Campo>
      {producto && <label className="interruptor"><input type="checkbox" checked={!f.activo} onChange={(e) => poner("activo", !e.target.checked)} /><span>Ya no usamos este producto (se oculta, la historia queda)</span></label>}
    </Hoja>
  );
}
