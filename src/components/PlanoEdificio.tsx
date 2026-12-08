// El croquis de la planta de ASTRA, trazado como plano. Coordenadas del prototipo "planos".
type Cuarto = { letra: string; nombre: string; x: number; y: number; w: number; h: number; poly?: number[][]; sinInventario?: boolean };

const CUARTOS: Cuarto[] = [
  { letra: "D", nombre: "Almacenes", x: 4, y: 9, w: 25, h: 14, poly: [[4.2, 1.3], [98.6, 3], [99, 100], [59.7, 100], [59.2, 68.3], [4.2, 69.6]] },
  { letra: "", nombre: "Baño", x: 4, y: 23, w: 25, h: 15, sinInventario: true },
  { letra: "R", nombre: "Reuniones", x: 4, y: 38, w: 25, h: 18 },
  { letra: "G", nombre: "Dirección", x: 4, y: 57, w: 39, h: 15 },
  { letra: "M", nombre: "Electrónica", x: 30, y: 6, w: 21, h: 29 },
  { letra: "K", nombre: "Cocina", x: 51, y: 6, w: 20, h: 14 },
  { letra: "O", nombre: "Escritorios", x: 51, y: 20, w: 20, h: 25 },
  { letra: "A", nombre: "Curso", x: 45, y: 45, w: 26, h: 46 },
  { letra: "C", nombre: "Corte", x: 71, y: 3, w: 6, h: 17 },
  { letra: "", nombre: "Pasillo", x: 71, y: 20, w: 6, h: 28, sinInventario: true },
  { letra: "Q", nombre: "Química", x: 77, y: 9, w: 21, h: 39, poly: [[2, 2], [86, 0], [87, 28], [96, 30], [97, 98], [3, 100]] },
  { letra: "", nombre: "Entrada", x: 38, y: 73, w: 8, h: 22, sinInventario: true },
];

const AX = 1.6; // el edificio es más ancho que alto

function puntos(c: Cuarto) {
  const p = c.poly ?? [[0, 0], [100, 0], [100, 100], [0, 100]];
  return p.map(([px, py]) => `${((c.x + (px * c.w) / 100) * AX).toFixed(2)},${(c.y + (py * c.h) / 100).toFixed(2)}`).join(" ");
}

export function PlanoEdificio() {
  return (
    <svg className="plano" viewBox={`0 0 ${100 * AX} 100`} role="img" aria-label="Planta del edificio de ASTRA con sus cuartos">
      <defs>
        <pattern id="cuadricula" width="4" height="4" patternUnits="userSpaceOnUse">
          <path d="M4 0H0V4" fill="none" stroke="rgba(255,255,255,.07)" strokeWidth=".2" />
        </pattern>
      </defs>
      <rect width={100 * AX} height="100" fill="url(#cuadricula)" />
      {CUARTOS.map((c, i) => (
        <g key={c.nombre} className={c.sinInventario ? "cuarto apagado" : "cuarto"} style={{ ["--i" as string]: i }}>
          <polygon points={puntos(c)} pathLength={1} />
          <text x={(c.x + c.w / 2) * AX} y={c.y + c.h / 2 - (c.letra ? 1.2 : -1)} textAnchor="middle">
            {c.letra && <tspan className="letra" x={(c.x + c.w / 2) * AX}>{c.letra}</tspan>}
            <tspan className="nombre" x={(c.x + c.w / 2) * AX} dy={c.letra ? 5.2 : 0}>{c.nombre}</tspan>
          </text>
        </g>
      ))}
    </svg>
  );
}
