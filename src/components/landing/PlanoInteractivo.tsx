"use client";

import { useState } from "react";

type Cuarto = {
  letra: string;
  nombre: string;
  ambiente: string;
  x: number; y: number; w: number; h: number;
  poly?: number[][];
  hay?: string[];
  codigo?: string;
};

const CUARTOS: Cuarto[] = [
  { letra: "D", nombre: "Almacenes", ambiente: "Depósito", x: 4, y: 9, w: 25, h: 14, poly: [[4.2, 1.3], [98.6, 3], [99, 100], [59.7, 100], [59.2, 68.3], [4.2, 69.6]], hay: ["Hojas y cartulinas", "Cartones de decoración", "Tubos para cohetes"], codigo: "DNA-101" },
  { letra: "", nombre: "Baño", ambiente: "", x: 4, y: 23, w: 25, h: 15 },
  { letra: "R", nombre: "Sala de reuniones", ambiente: "Por confirmar", x: 4, y: 38, w: 25, h: 18, hay: ["Mesa ovalada", "8 sillas", "TV empotrado"], codigo: "RNA-101" },
  { letra: "G", nombre: "Oficina del director", ambiente: "Dirección General", x: 4, y: 57, w: 39, h: 15, hay: ["Escritorio en L", "Monitores", "Sillas"], codigo: "GOA-101" },
  { letra: "M", nombre: "Electrónica", ambiente: "Maker Space", x: 30, y: 6, w: 21, h: 29, hay: ["Impresoras 3D", "Telescopios", "Componentes y cables"], codigo: "MNA-101" },
  { letra: "K", nombre: "Cocina", ambiente: "Cocina", x: 51, y: 6, w: 20, h: 14, hay: ["Lo que es de ASTRA"], codigo: "KNA-101" },
  { letra: "O", nombre: "Escritorios", ambiente: "Oficina Administrativos", x: 51, y: 20, w: 20, h: 25, hay: ["Escritorios en L", "Impresora", "Monitores"], codigo: "OSA-101" },
  { letra: "A", nombre: "Curso", ambiente: "Aula Grande", x: 45, y: 45, w: 26, h: 46, hay: ["Mesas y sillas", "Pizarra", "Proyector"], codigo: "ANA-101" },
  { letra: "C", nombre: "Taller de corte", ambiente: "Carpintería y Cerrajería", x: 71, y: 3, w: 6, h: 17, hay: ["Herramientas manuales", "Herramientas eléctricas"], codigo: "CNA-101" },
  { letra: "", nombre: "Pasillo", ambiente: "", x: 71, y: 20, w: 6, h: 28 },
  { letra: "Q", nombre: "Química", ambiente: "Taller Química", x: 77, y: 9, w: 21, h: 39, poly: [[2, 2], [86, 0], [87, 28], [96, 30], [97, 98], [3, 100]], hay: ["Vidriería de laboratorio", "Jeringas", "Equipo de protección"], codigo: "QOA-101" },
  { letra: "", nombre: "Entrada", ambiente: "", x: 38, y: 73, w: 8, h: 22 },
];

const AX = 1.6;
const pts = (c: Cuarto) =>
  (c.poly ?? [[0, 0], [100, 0], [100, 100], [0, 100]])
    .map(([px, py]) => `${((c.x + (px * c.w) / 100) * AX).toFixed(2)},${(c.y + (py * c.h) / 100).toFixed(2)}`)
    .join(" ");

export function PlanoInteractivo() {
  const [sel, setSel] = useState("D");
  const c = CUARTOS.find((x) => x.letra === sel)!;

  return (
    <div className="plano-vivo">
      <svg viewBox={`0 0 ${100 * AX} 100`} role="group" aria-label="Planta de ASTRA: elige un cuarto">
        {CUARTOS.map((x) =>
          x.letra ? (
            <g
              key={x.nombre}
              className={x.letra === sel ? "cuarto on" : "cuarto"}
              role="button"
              tabIndex={0}
              aria-pressed={x.letra === sel}
              aria-label={`${x.nombre}, letra ${x.letra}`}
              onClick={() => setSel(x.letra)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setSel(x.letra);
                }
              }}
            >
              <polygon points={pts(x)} />
              <text x={(x.x + x.w / 2) * AX} y={x.y + x.h / 2 + 2.2} textAnchor="middle">{x.letra}</text>
            </g>
          ) : (
            <g key={x.nombre} className="cuarto apagado">
              <polygon points={pts(x)} />
              <text x={(x.x + x.w / 2) * AX} y={x.y + x.h / 2 + 1} textAnchor="middle" className="chico">{x.nombre}</text>
            </g>
          ),
        )}
      </svg>
      <aside className="ficha" aria-live="polite">
        <div key={c.letra} className="ficha-in">
        <span className="ficha-letra cifras">{c.letra}</span>
        <h3>{c.nombre}</h3>
        <p className="ficha-amb">En el Sheet: {c.ambiente}</p>
        <ul>{c.hay?.map((h) => <li key={h}>{h}</li>)}</ul>
        <p className="ficha-cod">
          Primer lugar <code className="cifras">{c.codigo}</code>
        </p>
        </div>
      </aside>
    </div>
  );
}
