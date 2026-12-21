"use client";

import { useId, useRef, useState } from "react";
import { Icono } from "./iconos";

export interface OpcionFiltro<T extends string> { v: T; l: string; /** Cuántas cosas quedarían al elegirla. Con 0 se apaga. */ n?: number; /** Explicación corta debajo del nombre. */ ayuda?: string }

/** Filtro en una lista desplegable: se ve qué filtra y qué está elegido sin ocupar más que un botón. */
export function Filtro<T extends string>({ rotulo, todas, opciones, valor, onCambio }: {
  /** De qué trata: "Área", "Categoría"… */
  rotulo: string;
  /** Cómo se llama no filtrar ("Todas"). Sin esto siempre hay algo elegido, como al ordenar. */
  todas?: string;
  opciones: OpcionFiltro<T>[]; valor: T | ""; onCambio: (v: T | "") => void;
}) {
  const id = useId();
  const boton = useRef<HTMLButtonElement>(null);
  const lista = useRef<HTMLUListElement>(null);
  const [abierto, setAbierto] = useState(false);
  const [sel, setSel] = useState(0);
  const [derecha, setDerecha] = useState(false);
  // lo que daría cero va al final: primero lo que sirve
  const orden = [...opciones].sort((x, y) => Number(x.n === 0) - Number(y.n === 0));
  const todasLas: OpcionFiltro<T | "">[] = todas ? [{ v: "", l: todas }, ...orden] : opciones;
  const actual = todasLas.find((o) => o.v === valor) ?? todasLas[0];
  const puesto = !!todas && valor !== "";
  const apagada = (o: OpcionFiltro<T | "">) => o.n === 0 && o.v !== valor;

  const abrir = () => {
    setSel(Math.max(0, todasLas.findIndex((o) => o.v === valor)));
    setDerecha((boton.current?.getBoundingClientRect().left ?? 0) + Math.min(340, window.innerWidth - 32) > window.innerWidth); // que la lista no se salga de la pantalla
    setAbierto(true);
  };
  const tomar = (i: number) => { const o = todasLas[i]; if (!o || apagada(o)) return; onCambio(o.v); setAbierto(false); };
  /** Va a la siguiente opción que se pueda elegir. */
  const mover = (desde: number, paso: 1 | -1) => {
    for (let i = desde; i >= 0 && i < todasLas.length; i += paso) if (!apagada(todasLas[i]!)) { setSel(i); lista.current?.children[i]?.scrollIntoView({ block: "nearest" }); return; }
  };

  return (
    <div className={`filtro${puesto ? " puesto" : ""}${abierto ? " abierto" : ""}${derecha ? " derecha" : ""}`}>
      <button ref={boton} type="button" role="combobox" aria-haspopup="listbox" aria-expanded={abierto} aria-controls={`${id}-lista`} aria-label={`${rotulo}: ${actual?.l ?? ""}`}
        aria-activedescendant={abierto ? `${id}-${sel}` : undefined}
        onClick={() => (abierto ? setAbierto(false) : abrir())} onBlur={() => setAbierto(false)}
        onKeyDown={(e) => {
          if (!abierto) { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); abrir(); } return; }
          if (e.key === "ArrowDown") { e.preventDefault(); mover(sel + 1, 1); }
          else if (e.key === "ArrowUp") { e.preventDefault(); mover(sel - 1, -1); }
          else if (e.key === "Home") { e.preventDefault(); mover(0, 1); }
          else if (e.key === "End") { e.preventDefault(); mover(todasLas.length - 1, -1); }
          else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tomar(sel); }
          else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setAbierto(false); }
        }}>
        <span className="filtro-r">{rotulo}</span><span className="filtro-v">{actual?.l}</span><Icono n="der" s={16} className="filtro-flecha" />
      </button>
      {abierto && (
        <ul ref={lista} id={`${id}-lista`} role="listbox" aria-label={rotulo} onMouseDown={(e) => e.preventDefault() /* que tocar la lista no la cierre antes de elegir */}>
          {todasLas.map((o, i) => (
            <li key={o.v || "todas"} id={`${id}-${i}`} role="option" aria-selected={o.v === valor} aria-disabled={apagada(o) || undefined} className={`${i === sel ? "on" : ""}${o.v === valor ? " elegida" : ""}`}
              onMouseMove={() => { if (!apagada(o)) setSel(i); }} onClick={() => tomar(i)}>
              <span>{o.l}{o.ayuda && <small>{o.ayuda}</small>}</span>{o.n != null && <b>{o.n}</b>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
