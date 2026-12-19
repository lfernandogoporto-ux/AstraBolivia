"use client";

import { useId, useMemo, useRef, useState } from "react";
import { buscar } from "@/lib/buscar";
import { Icono } from "./iconos";

export interface Opcion { v: string; l: string; /** Texto chico al lado: categoría, rol… También se busca por él. */ s?: string }

/** Aviso corto cuando lo que se ve no calza exacto con lo escrito. */
export function Parecido({ q, hay }: { q: string; hay: boolean }) {
  return hay ? <p className="parecido" role="status"><Icono n="info" s={16} /><span>No hay nada escrito «{q.trim()}». Esto es lo más parecido:</span></p> : null;
}

/** Lista desplegable donde se puede escribir para buscar, aunque se escriba mal. */
export function Elegir({ opciones, valor, onCambio, etiqueta, vacia, libre, flota, limpiar }: {
  opciones: Opcion[]; valor: string; onCambio: (v: string) => void; etiqueta: string;
  /** Qué dice cuando no hay nada elegido. */
  vacia: string;
  /** Deja usar lo escrito aunque no esté en la lista. */
  libre?: (texto: string) => void;
  /** La lista flota encima en vez de empujar lo de abajo. */
  flota?: boolean;
  /** Muestra una X para volver a dejarlo sin elegir. */
  limpiar?: boolean;
}) {
  const id = useId();
  const [abierta, setAbierta] = useState(false);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const campo = useRef<HTMLInputElement>(null);
  const lista = useRef<HTMLUListElement>(null);
  const actual = opciones.find((o) => o.v === valor);
  const { lista: vistas, parecido } = useMemo(() => buscar(opciones, q, (o) => [o.l, o.s]), [opciones, q]);
  const texto = q.trim();
  const total = vistas.length + (libre && texto.length > 1 ? 1 : 0);

  const cerrar = () => { setAbierta(false); setQ(""); setSel(0); };
  const tomar = (i: number) => {
    if (i < vistas.length) onCambio(vistas[i]!.v); else if (libre && texto) libre(texto); else return;
    cerrar();
  };
  const mover = (n: number) => { const i = Math.max(0, Math.min(total - 1, n)); setSel(i); lista.current?.children[i]?.scrollIntoView({ block: "nearest" }); };

  return (
    <div className={`elegir${abierta ? " abierta" : ""}${flota ? " flota" : ""}`}>
      <div className="elegir-campo">
        <input ref={campo} type="text" role="combobox" aria-label={etiqueta} aria-expanded={abierta} aria-controls={`${id}-lista`} aria-autocomplete="list" autoComplete="off" spellCheck={false}
          aria-activedescendant={abierta && total ? `${id}-${sel}` : undefined}
          value={abierta ? q : actual?.l ?? ""} placeholder={abierta ? `${actual?.l ?? "Escribe para buscar"}…` : vacia}
          onFocus={() => { setAbierta(true); setSel(0); }} onClick={() => setAbierta(true)} onBlur={cerrar}
          onChange={(e) => { setAbierta(true); setQ(e.target.value); setSel(0); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); if (!abierta) setAbierta(true); else mover(sel + 1); }
            else if (e.key === "ArrowUp") { e.preventDefault(); mover(sel - 1); }
            else if (e.key === "Enter" && abierta) { e.preventDefault(); tomar(sel); }
            else if (e.key === "Escape" && abierta) { e.preventDefault(); cerrar(); }
          }} />
        {limpiar && valor && !abierta
          ? <button type="button" className="elegir-x" aria-label={`Quitar ${etiqueta.toLowerCase()}`} onClick={() => onCambio("")}><Icono n="cerrar" s={16} /></button>
          : <Icono n={abierta ? "buscar" : "der"} s={16} className={abierta ? "" : "elegir-flecha"} />}
      </div>
      {abierta && (
        <div className="elegir-caja" onMouseDown={(e) => e.preventDefault() /* que tocar la lista no cierre el campo */}>
          <Parecido q={q} hay={parecido} />
          <ul ref={lista} id={`${id}-lista`} role="listbox" aria-label={etiqueta}>
            {vistas.map((o, i) => (
              <li key={o.v} id={`${id}-${i}`} role="option" aria-selected={o.v === valor} className={`${i === sel ? "on" : ""}${o.v === valor ? " elegida" : ""}`} onMouseMove={() => setSel(i)} onClick={() => tomar(i)}>
                <span>{o.l}</span>{o.s && <small>{o.s}</small>}
              </li>
            ))}
            {libre && texto.length > 1 && <li id={`${id}-${vistas.length}`} role="option" aria-selected={false} className={sel === vistas.length ? "on" : ""} onMouseMove={() => setSel(vistas.length)} onClick={() => tomar(vistas.length)}><span>Usar «{texto}»</span><small>no está en la lista</small></li>}
          </ul>
          {total === 0 && <p className="elegir-nada">No encontré nada con «{texto}».</p>}
        </div>
      )}
    </div>
  );
}
