"use client";

import { useState } from "react";
import { useDatos } from "@/lib/datos";
import { actualizar, borrar, insertar } from "@/lib/acciones";
import type { Kit } from "@/lib/tipos";
import { plural } from "@/lib/util";
import { Icono } from "./iconos";
import { IconoProducto } from "./iconos";
import { Campo, Cantidad, Chips, Hoja, Insignia, Mantener, Vacio, useAviso, useRevisar } from "./ui";
import { useOperar } from "./Operar";
import { Elegir } from "./Elegir";

export function Kits() {
  const { api } = useDatos();
  const operar = useOperar();
  const esStaff = api.puede("admin", "directivo", "staff");
  const [editar, setEditar] = useState<Kit | "nuevo" | null>(null);
  const kits = api.kits.filter((k) => k.activo);
  return (
    <div className="pagina">
      <div className="barra-filtros">
        <p className="sub" style={{ margin: 0, maxWidth: 560 }}>Un kit es un paquete de cosas que siempre se sacan juntas (por ejemplo, todo lo de un taller). Con un toque se registra todo el paquete.</p>
        {esStaff && <button className="btn" onClick={() => setEditar("nuevo")}><Icono n="mas" s={18} />Kit nuevo</button>}
      </div>
      {kits.length === 0 ? <section className="tarjeta"><Vacio icono="kits" titulo="Todavía no hay kits" texto="Crea uno con las cosas que siempre salen juntas." /></section> : (
        <div className="rejilla-kits">
          {kits.map((k) => {
            const items = api.kitItems.filter((i) => i.kit_id === k.id);
            const faltan = items.filter((i) => { const p = api.producto.get(i.producto); return !p || api.enCasa(p) < i.cantidad; });
            return (
              <section key={k.id} className="tarjeta kit">
                <header><div><h2>{k.nombre}</h2>{k.descripcion && <small>{k.descripcion}</small>}</div>{faltan.length ? <Insignia tono="alerta" icono="alerta">{faltan.length === 1 ? "Falta" : "Faltan"} {faltan.length}</Insignia> : <Insignia tono="ok" icono="check">Completo</Insignia>}</header>
                <ul className="kit-items">{items.map((i) => { const p = api.producto.get(i.producto); const hay = p ? api.enCasa(p) : 0; return p ? <li key={i.producto} className={hay < i.cantidad ? "falta" : ""}><IconoProducto p={p} tam={30} /><span>{p.nombre}</span><b>×{i.cantidad}</b></li> : null; })}</ul>
                <div className="fila">{api.puede("admin", "directivo", "staff", "mentor") && <button className="btn" disabled={faltan.length > 0} onClick={() => operar({ tipo: "kit", kitId: k.id })}>Sacar el kit</button>}{esStaff && <button className="btn sec" onClick={() => setEditar(k)}><Icono n="editar" s={16} />Editar</button>}</div>
                <p className="sub" style={{ margin: 0 }}>{plural(items.length, "producto", "productos")}</p>
              </section>
            );
          })}
        </div>
      )}
      {editar && <FormKit kit={editar === "nuevo" ? undefined : editar} onCerrar={() => setEditar(null)} />}
    </div>
  );
}

function FormKit({ kit, onCerrar }: { kit?: Kit; onCerrar: () => void }) {
  const { api, recargar } = useDatos();
  const aviso = useAviso();
  const [nombre, setNombre] = useState(kit?.nombre ?? ""); const [desc, setDesc] = useState(kit?.descripcion ?? ""); const [rama, setRama] = useState(kit?.rama ?? "");
  const [items, setItems] = useState<{ producto: string; cantidad: number }[]>(kit ? api.kitItems.filter((i) => i.kit_id === kit.id).map((i) => ({ producto: i.producto, cantidad: i.cantidad })) : []);
  const [guardando, setGuardando] = useState(false);
  const { error, intentar } = useRevisar({ nombre: nombre.trim().length < 2 && "Escribe el nombre del kit.", items: !items.length && "Agrega al menos un producto al kit." });
  const guardar = async () => { setGuardando(true); try { await mandar(); } finally { setGuardando(false); } };
  const mandar = async () => {
    let id = kit?.id;
    if (kit) { const r = await actualizar("kits", { nombre: nombre.trim(), descripcion: desc.trim() || null, rama: rama || null }, { id: kit.id }); if (!r.ok) return aviso(r.error, { tono: "error" }); await borrar("kit_items", { kit_id: kit.id }).catch(() => null); }
    else { const r = await insertar<{ id: string }>("kits", { nombre: nombre.trim(), descripcion: desc.trim() || null, rama: rama || null }); if (!r.ok) return aviso(r.error, { tono: "error" }); id = r.datos?.[0]?.id; }
    if (items.length && id) { const r = await insertar("kit_items", items.map((i) => ({ kit_id: id, ...i }))); if (!r.ok) return aviso(r.error, { tono: "error" }); }
    aviso("Kit guardado."); await recargar(); onCerrar();
  };
  const quitar = async () => { if (!kit) return; await borrar("kit_items", { kit_id: kit.id }); const r = await borrar("kits", { id: kit.id }); if (!r.ok) return aviso(r.error, { tono: "error" }); aviso("Kit borrado."); await recargar(); onCerrar(); };
  return (
    <Hoja abierta onCerrar={onCerrar} titulo={kit ? "Editar kit" : "Kit nuevo"} pie={<><button className="btn sec" onClick={onCerrar}>Cancelar</button><button className="btn" disabled={guardando} aria-busy={guardando} onClick={intentar(guardar)}>{guardando ? "Guardando…" : "Guardar"}</button></>}>
      <Campo etiqueta="Nombre" error={error("nombre")}><input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej.: Taller de cohetes" autoFocus /></Campo>
      <Campo etiqueta="Para qué sirve"><input type="text" value={desc} onChange={(e) => setDesc(e.target.value)} /></Campo>
      <Campo etiqueta="Área"><Chips etiqueta="Área" valor={rama} onCambio={(v) => setRama(rama === v ? "" : v)} opciones={api.ramas.filter((r) => r.activa).map((r) => ({ v: r.codigo, l: r.nombre }))} /></Campo>
      <Campo etiqueta="Qué lleva" error={error("items")}>
        <div className="pila" style={{ gap: 8 }}>
          {items.map((i, n) => { const p = api.producto.get(i.producto); return (
            <div key={i.producto} className="fila junto" style={{ flexWrap: "nowrap" }}><span style={{ flex: 1, fontWeight: 600 }}>{p?.nombre}</span><div style={{ width: 150 }}><Cantidad valor={i.cantidad} onCambio={(v) => setItems(items.map((x, j) => (j === n ? { ...x, cantidad: v } : x)))} /></div><button className="btn-icono" aria-label="Quitar" onClick={() => setItems(items.filter((_, j) => j !== n))}><Icono n="cerrar" s={18} /></button></div>); })}
          <Elegir etiqueta="Agregar producto al kit" vacia="+ Agregar producto…" valor="" onCambio={(c) => c && setItems([...items, { producto: c, cantidad: 1 }])}
            opciones={api.productos.filter((p) => p.activo && p.tipo_bien !== "activo" && !items.some((i) => i.producto === p.codigo)).map((p) => ({ v: p.codigo, l: p.nombre, s: `hay ${api.enCasa(p)} · ${p.codigo}` }))} />
        </div>
      </Campo>
      {kit && <Mantener onConfirmar={() => void quitar()}>Mantén apretado para borrar el kit</Mantener>}
    </Hoja>
  );
}
