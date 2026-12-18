"use client";

import { useState } from "react";
import { useDatos } from "@/lib/datos";
import { actualizar, borrar, insertar } from "@/lib/acciones";
import { ESQUINAS, FORMAS } from "@/lib/plano";
import { GUARDA, TIPOS_MUEBLE, type Mueble, type TipoMueble } from "@/lib/tipos";
import { Campo, Cantidad, Chips, Hoja, Mantener, useAviso } from "./ui";
import { Icono } from "./iconos";

const PREFIJO: Record<TipoMueble, string> = { repisa_colgada: "RC", estante: "E", repisa: "R", mueble: "M", cajonera: "CA", zona_piso: "Z", mesa: "MS", silla: "S", tv: "TV", pizarra: "PZ", tablero: "TB" };
const TAMANOS: Record<TipoMueble, [number, number]> = { repisa_colgada: [16, 6], estante: [14, 8], repisa: [16, 7], mueble: [12, 12], cajonera: [10, 10], zona_piso: [14, 20], mesa: [22, 28], silla: [4, 6], tv: [2, 10], pizarra: [2, 14], tablero: [4, 40] };

export function FormMueble({ mueble, letra, onCerrar }: { mueble?: Mueble; letra: string; onCerrar: () => void }) {
  const { api, recargar } = useDatos();
  const aviso = useAviso();
  const [f, setF] = useState({
    tipo: (mueble?.tipo ?? "estante") as TipoMueble, nombre: mueble?.nombre ?? "", ancho: mueble?.ancho ?? 14, fondo: mueble?.fondo ?? 8,
    niveles: mueble?.niveles ?? [2, 2, 2], dos_lados: mueble?.dos_lados ?? false, forma: mueble?.forma ?? "rect", esquina: mueble?.esquina ?? "bl", angulo: mueble?.angulo ?? null as number | null,
  });
  const [guardando, setGuardando] = useState(false);
  const poner = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const cambiaTipo = (t: TipoMueble) => { const [a, b] = TAMANOS[t]; setF((x) => ({ ...x, tipo: t, ancho: mueble ? x.ancho : a, fondo: mueble ? x.fondo : b, niveles: GUARDA.has(t) && t !== "zona_piso" ? (x.niveles.length ? x.niveles : [2, 2, 2]) : [] })); };

  const guardar = async () => {
    setGuardando(true);
    const base = { tipo: f.tipo, nombre: f.nombre.trim() || null, ancho: f.ancho, fondo: f.fondo, niveles: GUARDA.has(f.tipo) && f.tipo !== "zona_piso" ? f.niveles : [], dos_lados: f.dos_lados && GUARDA.has(f.tipo), forma: f.tipo === "mesa" ? f.forma : f.tipo === "repisa_colgada" && f.forma !== "rect" ? f.forma : null, esquina: f.tipo === "mesa" && f.forma === "L" ? f.esquina : null, angulo: f.tipo === "silla" ? f.angulo : null };
    let r;
    if (mueble) r = await actualizar("muebles", base, { id: mueble.id });
    else {
      const n = api.muebles.filter((m) => m.ambiente === letra && m.tipo === f.tipo).reduce((a, m) => Math.max(a, Number((m.codigo ?? "").replace(/\D/g, "")) || 0), 0) + 1;
      r = await insertar("muebles", { ...base, ambiente: letra, codigo: `${letra}-${PREFIJO[f.tipo]}${n}`, x: 40, y: 40 });
    }
    setGuardando(false);
    if (!r.ok) return aviso(r.error, { tono: "error" });
    aviso(mueble ? "Mueble guardado." : "Mueble creado. Arrástralo a su lugar."); await recargar(); onCerrar();
  };
  const eliminar = async () => {
    const r = await borrar("muebles", { id: mueble!.id });
    if (!r.ok) return aviso((api.stockDeMueble.get(mueble!.id) ?? []).length ? "Primero mueve lo que hay adentro a otro lugar." : r.error, { tono: "error" });
    aviso("Mueble borrado."); await recargar(); onCerrar();
  };
  const guarda = GUARDA.has(f.tipo) && f.tipo !== "zona_piso";

  return (
    <Hoja abierta onCerrar={onCerrar} titulo={mueble ? `Editar ${mueble.codigo}` : "Mueble nuevo"} sub={api.ambiente.get(letra)?.nombre}
      pie={<><button className="btn sec" onClick={onCerrar}>Cancelar</button><button className="btn" disabled={guardando} onClick={() => void guardar()}>{guardando ? "Guardando…" : "Guardar"}</button></>}>
      <Campo etiqueta="Qué es">
        <select value={f.tipo} onChange={(e) => cambiaTipo(e.target.value as TipoMueble)} disabled={!!mueble}>
          {(Object.keys(TIPOS_MUEBLE) as TipoMueble[]).map((t) => <option key={t} value={t}>{TIPOS_MUEBLE[t]}</option>)}
        </select>
      </Campo>
      <Campo etiqueta="Nombre (opcional)"><input type="text" value={f.nombre} onChange={(e) => poner("nombre", e.target.value)} placeholder="Ej.: Estante de pinturas" /></Campo>
      <div className="dos">
        <Campo etiqueta="Ancho en el plano"><input type="number" min={1} max={100} step={0.5} value={f.ancho} onChange={(e) => poner("ancho", Number(e.target.value))} /></Campo>
        <Campo etiqueta="Largo en el plano"><input type="number" min={1} max={100} step={0.5} value={f.fondo} onChange={(e) => poner("fondo", Number(e.target.value))} /></Campo>
      </div>
      {f.tipo === "silla" && <Campo etiqueta="Hacia dónde mira" ayuda="Si lo dejas en automático, mira a la mesa más cercana."><Chips etiqueta="Dirección" valor={String(f.angulo ?? "auto")} onCambio={(v) => poner("angulo", v === "auto" ? null : Number(v))} opciones={[{ v: "auto", l: "Automático" }, { v: "0", l: "Arriba" }, { v: "90", l: "Derecha" }, { v: "180", l: "Abajo" }, { v: "270", l: "Izquierda" }]} /></Campo>}
      {f.tipo === "mesa" && (
        <>
          <Campo etiqueta="Forma"><Chips etiqueta="Forma" valor={f.forma} onCambio={(v) => poner("forma", v)} opciones={Object.entries(FORMAS).map(([v, l]) => ({ v, l }))} /></Campo>
          {f.forma === "L" && <Campo etiqueta="Dónde se corta la L"><Chips etiqueta="Esquina" valor={f.esquina} onCambio={(v) => poner("esquina", v)} opciones={Object.entries(ESQUINAS).map(([v, l]) => ({ v, l }))} /></Campo>}
        </>
      )}
      {f.tipo === "repisa_colgada" && <Campo etiqueta="Cómo es" ayuda="Recta: tablas una encima de otra. En V: tres columnas, la del medio más abajo. Gabinete: mueble cerrado con puertas de vidrio."><Chips etiqueta="Cómo es" valor={f.forma === "V" || f.forma === "gabinete" ? f.forma : "rect"} onCambio={(v) => poner("forma", v)} opciones={[{ v: "rect", l: "Recta" }, { v: "V", l: "En V (3 columnas)" }, { v: "gabinete", l: "Gabinete con vidrio" }]} /></Campo>}
      {guarda && (
        <>
          <Campo etiqueta={f.tipo === "repisa_colgada" ? "Tablas (filas)" : f.tipo === "tablero" ? "Filas de herramientas" : "Niveles y lugares"} ayuda="Cada fila es un nivel (de abajo hacia arriba) y el número es cuántos lugares tiene. Puedes agregar o quitar filas.">
            <div className="pila" style={{ gap: 8 }}>
              {f.niveles.map((n, i) => (
                <div key={i} className="fila junto" style={{ flexWrap: "nowrap" }}>
                  <b style={{ width: 70 }}>Nivel {i + 1}</b>
                  <Cantidad valor={n} min={1} max={8} onCambio={(v) => poner("niveles", f.niveles.map((x, j) => (j === i ? v : x)))} />
                  <button className="btn-icono" aria-label={`Quitar nivel ${i + 1}`} disabled={f.niveles.length <= 1} onClick={() => poner("niveles", f.niveles.filter((_, j) => j !== i))}><Icono n="cerrar" s={18} /></button>
                </div>
              ))}
              {f.niveles.length < 8 && <button className="btn sec chico" onClick={() => poner("niveles", [...f.niveles, 2])}><Icono n="mas" s={16} />Agregar un nivel</button>}
            </div>
          </Campo>
          <label className="interruptor"><input type="checkbox" checked={f.dos_lados} onChange={(e) => poner("dos_lados", e.target.checked)} /><span>Se usa por los dos lados</span></label>
        </>
      )}
      {mueble && <Mantener onConfirmar={() => void eliminar()}>Mantén apretado para borrar el mueble</Mantener>}
    </Hoja>
  );
}
