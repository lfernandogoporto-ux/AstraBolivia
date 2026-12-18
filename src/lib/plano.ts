// Geometría de la planta de ASTRA (del croquis a mano sobre hoja cuadriculada, 18/12/2026). x, y, w, h están en % del edificio;
// "ar" es el ancho/alto real del cuarto; "poly" es la forma del cuarto en % de su caja.
import type { Mueble } from "./tipos";

/** Puerta en un lado del cuarto: n (arriba), s (abajo), o (izquierda), e (derecha); t = dónde, de 0 a 1 a lo largo de ese lado. */
export interface Puerta { lado: "n" | "s" | "o" | "e"; t: number; ancho?: number; abierta?: boolean; tipo?: "principal" | "porton" }

export interface CuartoGeo {
  letra: string; nombre: string; x: number; y: number; w: number; h: number; ar: number;
  poly?: number[][]; puerta?: number[][]; sinInventario?: boolean; patio?: boolean; puertas?: Puerta[];
}

export const CUARTOS_GEO: CuartoGeo[] = [
  { letra: "D", nombre: "Almacenes", x: 16.2, y: 1.3, w: 16.4, h: 14, ar: 1.59, puertas: [{ lado: "e", t: 0.5, ancho: 3.2, abierta: true }] },
  { letra: "", nombre: "Baño", x: 16.2, y: 15.3, w: 16.4, h: 11.4, ar: 1.96, sinInventario: true, puertas: [{ lado: "e", t: 0.6, ancho: 0.8 }] },
  { letra: "R", nombre: "Sala de reuniones", x: 15.6, y: 26.6, w: 17.1, h: 26.2, ar: 0.88, puertas: [{ lado: "e", t: 0.2 }] },
  { letra: "G", nombre: "Dirección", x: 32.3, y: 38.4, w: 16.8, h: 22.3, ar: 1.02, puertas: [{ lado: "n", t: 0.78 }] },
  { letra: "M", nombre: "Maker Space", x: 38.5, y: 1.3, w: 19, h: 22.3, ar: 1.16, puertas: [{ lado: "s", t: 0.3 }] },
  { letra: "K", nombre: "Cocina", x: 57.5, y: 1.3, w: 14.2, h: 11.8, ar: 1.63, puertas: [{ lado: "s", t: 0.62 }] },
  { letra: "O", nombre: "Oficina", x: 57.5, y: 13.1, w: 14.2, h: 22.3, ar: 0.86, puertas: [{ lado: "e", t: 0.62 }, { lado: "o", t: 0.62, ancho: 1.4, abierta: true }] },
  { letra: "C", nombre: "Carpintería", x: 71.6, y: 1.3, w: 10.3, h: 27.1, ar: 0.52, puertas: [{ lado: "s", t: 0.5, ancho: 2, abierta: true }] },
  { letra: "Q", nombre: "Química", x: 82, y: 1.3, w: 16.4, h: 26.6, ar: 0.84, puertas: [{ lado: "o", t: 0.78 }] },
  { letra: "", nombre: "Baño", x: 82, y: 27.9, w: 16.4, h: 11.4, ar: 1.96, sinInventario: true, puertas: [{ lado: "o", t: 0.35, ancho: 0.8 }] },
  { letra: "", nombre: "Almacén", x: 82, y: 39.3, w: 16.8, h: 10.9, ar: 2.08, sinInventario: true, puertas: [{ lado: "o", t: 0.5 }] },
  { letra: "", nombre: "Mangueras", x: 82, y: 50.2, w: 16.8, h: 18.8, ar: 1.21, sinInventario: true, puertas: [{ lado: "o", t: 0.5 }] },
  { letra: "", nombre: "Almacén", x: 82, y: 69, w: 16.8, h: 7.9, ar: 2.89, sinInventario: true, puertas: [{ lado: "o", t: 0.33 }] },
  { letra: "", nombre: "Garaje", x: 82, y: 76.9, w: 18, h: 23.1, ar: 1.06, sinInventario: true, puertas: [{ lado: "o", t: 0.25 }, { lado: "s", t: 0.5, ancho: 3, tipo: "porton" }] },
  { letra: "A", nombre: "Aula grande", x: 57.5, y: 35.4, w: 14.2, h: 33.6, ar: 0.57, puertas: [{ lado: "o", t: 0.25 }] },
  { letra: "", nombre: "Pasillo", x: 71.6, y: 28.4, w: 10.3, h: 40.6, ar: 0.34, sinInventario: true, puertas: [{ lado: "s", t: 0.5, ancho: 1.8, abierta: true }] },
  { letra: "", nombre: "Pasillo", x: 32.7, y: 23.6, w: 24.8, h: 14.8, ar: 2.26, sinInventario: true },
  { letra: "", nombre: "Pasillo", x: 49.1, y: 38.4, w: 8.4, h: 22.3, ar: 0.51, sinInventario: true },
  { letra: "", nombre: "Pasillo", x: 32.7, y: 1.3, w: 5.8, h: 22.3, ar: 0.35, sinInventario: true },
  { letra: "", nombre: "Entrada", x: 49.1, y: 60.7, w: 8.4, h: 8.3, ar: 1.37, sinInventario: true, puertas: [{ lado: "s", t: 0.42, ancho: 1.3, tipo: "principal" }] },
  { letra: "", nombre: "Patio con plantas", x: 0, y: 0, w: 15.6, h: 52.8, ar: 0.4, sinInventario: true, patio: true },
  { letra: "", nombre: "Patio", x: 0, y: 52.8, w: 32.3, h: 16.2, ar: 2.71, sinInventario: true, patio: true },
  { letra: "", nombre: "Patio", x: 32.3, y: 60.7, w: 16.8, h: 8.3, ar: 2.74, sinInventario: true, patio: true },
  { letra: "", nombre: "Lavandería", x: 1.1, y: 52.8, w: 5.5, h: 11.4, ar: 0.65, sinInventario: true, puertas: [{ lado: "e", t: 0.5, ancho: 1, abierta: true }] },
  { letra: "", nombre: "Patio grande", x: 0, y: 69, w: 82, h: 31, ar: 3.58, sinInventario: true, patio: true },
];

/** Portones del muro de la calle (abajo del croquis), en % del ancho del terreno. */
export const PORTONES = [
  { desde: 48.8, hasta: 57.4, nombre: "Entrada principal" },
  { desde: 34.4, hasta: 39.6, nombre: "Puerta peatonal" },
];

/** Cuartos que no están dibujados en el croquis se muestran como un rectángulo simple. */
export const geoDe = (letra: string): CuartoGeo => CUARTOS_GEO.find((c) => c.letra === letra) ?? { letra, nombre: letra, x: 0, y: 0, w: 30, h: 20, ar: 1.5 };
export const AX = 1.355; // el edificio es más ancho que alto (mismas proporciones que el croquis)

/** Puntos del polígono de un cuarto (en la caja del propio cuarto, 0–100) como texto SVG. */
export function puntosCuarto(c: CuartoGeo) {
  const p = c.poly ?? [[0, 0], [100, 0], [100, 100], [0, 100]];
  return p.map(([x, y]) => `${x},${y}`).join(" ");
}

export function puntosEdificio(c: CuartoGeo) {
  const p = c.poly ?? [[0, 0], [100, 0], [100, 100], [0, 100]];
  return p.map(([px, py]) => `${((c.x + (px! * c.w) / 100) * AX).toFixed(2)},${(c.y + (py! * c.h) / 100).toFixed(2)}`).join(" ");
}

/** Ángulo (grados) con que una silla mira a la mesa más cercana de su cuarto. */
export function anguloSilla(silla: Mueble, mesas: Mueble[], ar: number): number {
  const cx = silla.x + silla.ancho / 2, cy = silla.y + silla.fondo / 2;
  let mejor = Infinity, dx = 0, dy = -1;
  for (const m of mesas) {
    const nx = Math.max(m.x, Math.min(cx, m.x + m.ancho)), ny = Math.max(m.y, Math.min(cy, m.y + m.fondo));
    const ddx = (nx - cx) * ar, ddy = ny - cy, d = Math.hypot(ddx, ddy);
    if (d < mejor) { mejor = d; dx = d < 0.01 ? (m.x + m.ancho / 2 - cx) * ar : ddx; dy = d < 0.01 ? m.y + m.fondo / 2 - cy : ddy; }
  }
  return (Math.atan2(dx, -dy) * 180) / Math.PI;
}

export const ESQUINAS: Record<string, string> = {
  bl: "Abajo a la izquierda", br: "Abajo a la derecha", tl: "Arriba a la izquierda", tr: "Arriba a la derecha",
};
export const FORMAS: Record<string, string> = { rect: "Rectangular", oval: "Ovalada o redonda", L: "En L" };

/** Código de ubicación corto, como en el Sheet: D-R1 · nivel 2 · lugar 1 */
export function etiquetaCelda(m: Mueble | undefined, lado: number, nivel: number, pos: number) {
  if (!m) return "Sin lugar";
  const partes = [m.codigo ?? m.nombre ?? "Mueble"];
  if (m.dos_lados) partes.push(`lado ${lado}`);
  if (m.tipo === "mesa") partes.push(nivel === 2 ? "debajo" : "encima");
  else if (m.tipo !== "zona_piso") partes.push(`nivel ${nivel}`, `lugar ${pos}`);
  return partes.join(" · ");
}

// ---------- vista 3D (isométrica) del edificio ----------
export type Pt = [number, number];
const K3 = 0.8660254;
/** Pasa un punto del plano (X ancho, Y fondo, z alto) a la pantalla en isométrico. */
export const iso = (X: number, Y: number, z = 0): Pt => [(X - Y) * K3, (X + Y) * 0.5 - z];
export const isoTxt = (pts: Pt[]) => pts.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");

/** Esquinas del cuarto sobre el plano del edificio (ya con el ancho escalado). */
export function poligonoPlano(c: CuartoGeo): Pt[] {
  const p = c.poly ?? [[0, 0], [100, 0], [100, 100], [0, 100]];
  return p.map(([px, py]) => [(c.x + (px! * c.w) / 100) * AX, c.y + (py! * c.h) / 100] as Pt);
}

/** Cada lado del cuarto con la dirección en que mira hacia afuera. */
export function ladosCuarto(poly: Pt[]) {
  let area = 0;
  poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length]!; area += a[0] * b[1] - b[0] * a[1]; });
  return poly.map((a, i) => {
    const b = poly[(i + 1) % poly.length]!, dx = b[0] - a[0], dy = b[1] - a[1];
    const [nx, ny] = area > 0 ? [dy, -dx] : [-dy, dx];
    return { a, b, mira: nx + ny }; // > 0: da la cara al que mira; < 0: es una pared del fondo
  });
}
