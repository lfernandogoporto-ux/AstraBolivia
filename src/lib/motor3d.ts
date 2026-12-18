// Motor 3D (WebGL con three.js) del edificio de ASTRA y de cada cuarto.
// Se carga solo en el navegador, con import() dinámico, para no pesar en las otras pantallas.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CSS2DObject, CSS2DRenderer } from "three/addons/renderers/CSS2DRenderer.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { CUARTOS_GEO, PORTONES, anguloSilla, type CuartoGeo, type Puerta } from "./plano";
import type { Caja, Mueble } from "./tipos";

// ---------- datos que recibe ----------
export interface MuebleDatos { m: Mueble; unidades: number; porNivel: Record<number, number>; alerta: boolean; cajas: Caja[]; activos: { x: number; y: number }[] }
export interface Datos3D {
  modo: "edificio" | "cuarto";
  letra?: string;
  muebles: MuebleDatos[];
  resumen: Record<string, { nombre: string; unidades: number; alertas: number }>;
  selId?: string | null;
}
export interface Eventos { onCuarto?: (letra: string) => void; onMueble?: (id: string) => void }
export interface Escena { actualizar(d: Datos3D): void; vista(v: "arriba" | "normal"): void; girar(si: boolean): void; destruir(): void }

// ---------- medidas (metros) ----------
const S = 0.2;                    // tamaño de la grilla
const COLS = 140, ROWS = 103;
const W = COLS * S, D = ROWS * S; // terreno: 28 m × 20,6 m
const H = 1.5;                    // alto de las paredes cortadas (como maqueta)
const H_LOTE = 1.9;               // alto del muro de la calle
const PISO = 0.08;                // los cuartos están un poco más altos que el patio

type Rect = { x0: number; z0: number; x1: number; z1: number };
const wx = (x: number) => x - W / 2, wz = (z: number) => z - D / 2;

// ---------- utilidades ----------
function azar(semilla: string) {
  let h = 1779033703 ^ semilla.length;
  for (let i = 0; i < semilla.length; i++) { h = Math.imul(h ^ semilla.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}

const CAJA = new THREE.BoxGeometry(1, 1, 1);
const geos = new Map<string, THREE.BufferGeometry>();
function geo<T extends THREE.BufferGeometry>(clave: string, crear: () => T): T {
  let g = geos.get(clave); if (!g) { g = crear(); geos.set(clave, g); } return g as T;
}
const mats = new Map<string, THREE.Material>();
function mat(color: string, o: { r?: number; m?: number; op?: number; em?: string; map?: THREE.Texture; clave?: string } = {}) {
  const k = o.clave ?? `${color}|${o.r ?? 0.8}|${o.m ?? 0}|${o.op ?? 1}|${o.em ?? ""}`;
  let x = mats.get(k);
  if (!x) {
    x = new THREE.MeshStandardMaterial({ color, roughness: o.r ?? 0.8, metalness: o.m ?? 0, transparent: (o.op ?? 1) < 1, opacity: o.op ?? 1, emissive: o.em ? new THREE.Color(o.em) : undefined, emissiveIntensity: o.em ? 0.9 : 0, map: o.map ?? null });
    mats.set(k, x);
  }
  return x;
}

/** Caja de w×h×d apoyada en y (abajo), centrada en x,z. */
function bloque(p: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0) {
  const me = new THREE.Mesh(CAJA, m); me.scale.set(Math.max(w, 0.001), Math.max(h, 0.001), Math.max(d, 0.001)); me.position.set(x, y + h / 2, z); p.add(me); return me;
}
function cilindro(p: THREE.Object3D, rArr: number, rAb: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, lados = 16) {
  const me = new THREE.Mesh(geo(`c${rArr}|${rAb}|${h}|${lados}`, () => new THREE.CylinderGeometry(rArr, rAb, h, lados)), m); me.position.set(x, y + h / 2, z); p.add(me); return me;
}
function bola(p: THREE.Object3D, r: number, m: THREE.Material, x = 0, y = 0, z = 0, det = 1) {
  const me = new THREE.Mesh(geo(`i${det}`, () => new THREE.IcosahedronGeometry(1, det)), m); me.scale.setScalar(r); me.position.set(x, y, z); p.add(me); return me;
}

// ---------- texturas dibujadas a mano (canvas) ----------
const texs = new Map<string, THREE.CanvasTexture>();
function lienzo(clave: string, w: number, h: number, dibujar: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
  let t = texs.get(clave);
  if (!t) {
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    dibujar(cv.getContext("2d")!, w, h);
    t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    texs.set(clave, t);
  }
  return t;
}
const hsl = (h: number, s: number, l: number) => `hsl(${h},${s}%,${l}%)`;

const TEX = {
  parquet: () => lienzo("parquet", 512, 512, (c, w, h) => {
    const r = azar("parquet"); const fila = 32;
    for (let y = 0; y < h; y += fila) {
      let x = -Math.floor(r() * 120);
      while (x < w) {
        const largo = 110 + r() * 110; c.fillStyle = hsl(22 + r() * 8, 42 + r() * 12, 26 + r() * 12); c.fillRect(x, y, largo, fila);
        c.strokeStyle = "rgba(40,20,8,.18)"; c.lineWidth = 1;
        for (let k = 0; k < 4; k++) { const yy = y + 4 + r() * (fila - 8); c.beginPath(); c.moveTo(x, yy); c.bezierCurveTo(x + largo / 3, yy + r() * 4 - 2, x + (2 * largo) / 3, yy + r() * 4 - 2, x + largo, yy); c.stroke(); }
        c.strokeStyle = "rgba(30,14,4,.55)"; c.strokeRect(x + 0.5, y + 0.5, largo, fila); x += largo;
      }
    }
  }),
  maderaClara: () => lienzo("maderaClara", 512, 512, (c, w, h) => {
    const r = azar("clara"); const fila = 42;
    for (let y = 0; y < h; y += fila) { let x = -Math.floor(r() * 200); while (x < w) { const l = 180 + r() * 160; c.fillStyle = hsl(32 + r() * 6, 38 + r() * 10, 58 + r() * 9); c.fillRect(x, y, l, fila); c.strokeStyle = "rgba(90,60,30,.35)"; c.strokeRect(x + 0.5, y + 0.5, l, fila); x += l; } }
  }),
  baldosa: (clave: string, base: [number, number, number], n: number, junta = "rgba(120,110,100,.55)") => lienzo(`bal-${clave}`, 512, 512, (c, w) => {
    const r = azar(clave); const t = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { c.fillStyle = hsl(base[0], base[1], base[2] + (r() - 0.5) * 4); c.fillRect(i * t, j * t, t, t); }
    c.strokeStyle = junta; c.lineWidth = 3; for (let i = 0; i <= n; i++) { c.beginPath(); c.moveTo(i * t, 0); c.lineTo(i * t, w); c.stroke(); c.beginPath(); c.moveTo(0, i * t); c.lineTo(w, i * t); c.stroke(); }
  }),
  pasto: () => lienzo("pasto", 512, 512, (c, w, h) => {
    const r = azar("pasto"); c.fillStyle = "#6c9a45"; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { c.strokeStyle = hsl(84 + r() * 30, 38 + r() * 22, 26 + r() * 24); c.lineWidth = 1 + r(); const x = r() * w, y = r() * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + r() * 3 - 1.5, y - 3 - r() * 5); c.stroke(); }
  }),
  adoquin: () => lienzo("adoquin", 512, 512, (c, w, h) => {
    const r = azar("adoquin"); c.fillStyle = "#8f8a80"; c.fillRect(0, 0, w, h); const pw = 64, ph = 32;
    for (let y = 0, k = 0; y < h; y += ph, k++) for (let x = (k % 2) * -pw / 2; x < w; x += pw) { c.fillStyle = hsl(30 + r() * 12, 8 + r() * 10, 62 + r() * 12); c.fillRect(x + 2, y + 2, pw - 4, ph - 4); }
  }),
  cemento: () => lienzo("cemento", 256, 256, (c, w, h) => {
    const r = azar("cemento"); c.fillStyle = "#b8b4ab"; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${r() < 0.5 ? "70,66,60" : "235,232,225"},${0.05 + r() * 0.12})`; c.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); }
  }),
  asfalto: () => lienzo("asfalto", 256, 256, (c, w, h) => {
    const r = azar("asfalto"); c.fillStyle = "#4d5057"; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) { c.fillStyle = `rgba(${r() < 0.5 ? "20,20,24" : "150,150,155"},${0.1 + r() * 0.2})`; c.fillRect(r() * w, r() * h, 1.5, 1.5); }
  }),
  tierra: () => lienzo("tierra", 128, 128, (c, w, h) => {
    const r = azar("tierra"); c.fillStyle = "#6b4a2f"; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { c.fillStyle = hsl(25, 35, 16 + r() * 22); c.fillRect(r() * w, r() * h, 2, 2); }
  }),
  pantalla: () => lienzo("pantalla", 256, 160, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, "#0b1f4b"); g.addColorStop(1, "#2f6bff"); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = "rgba(255,255,255,.85)"; c.fillRect(18, 18, 120, 76); c.fillStyle = "#cfd9f5"; c.fillRect(150, 18, 88, 34); c.fillRect(150, 60, 88, 34);
    c.fillStyle = "#2f6bff"; c.fillRect(28, 30, 70, 8); c.fillStyle = "#e0115f"; c.fillRect(28, 46, 46, 8);
    c.fillStyle = "rgba(255,255,255,.5)"; c.fillRect(0, h - 16, w, 16);
  }),
  pizarra: () => lienzo("pizarra", 512, 256, (c, w, h) => {
    c.fillStyle = "#fbfcfe"; c.fillRect(0, 0, w, h);
    c.font = "bold 46px sans-serif"; c.fillStyle = "#1d3fb8"; c.fillText("ASTRA", 36, 74);
    c.strokeStyle = "#e0115f"; c.lineWidth = 5; c.beginPath(); c.moveTo(36, 96); c.bezierCurveTo(140, 86, 220, 110, 300, 92); c.stroke();
    c.strokeStyle = "#1f8f4e"; c.lineWidth = 4; c.beginPath(); c.arc(390, 120, 52, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(390, 68); c.lineTo(420, 160); c.lineTo(360, 160); c.closePath(); c.stroke();
    c.fillStyle = "#333"; c.font = "26px sans-serif"; c.fillText("F = m · a", 40, 170); c.fillText("v = √(2gh)", 40, 210);
  }),
  logo: () => lienzo("logo", 512, 512, (c, w) => {
    const m = w / 2;
    c.fillStyle = "#0b1f4b"; c.beginPath(); c.arc(m, m, 210, 0, Math.PI * 2); c.fill();
    const r = azar("estrellas"); c.fillStyle = "#fff"; for (let i = 0; i < 40; i++) { const a = r() * 6.28, d = r() * 190; c.fillRect(m + Math.cos(a) * d, m + Math.sin(a) * d, 2.5, 2.5); }
    ["#d52b1e", "#f9e300", "#007934"].forEach((col, i) => { c.strokeStyle = col; c.lineWidth = 22; c.beginPath(); c.ellipse(m, m + 20 + i * 4, 230 - i * 22, 92 - i * 10, -0.35, Math.PI * 1.05, Math.PI * 2.02); c.stroke(); });
    c.fillStyle = "#dfe6f5"; c.beginPath(); c.moveTo(m, 70); c.lineTo(m + 120, 360); c.lineTo(m + 70, 360); c.lineTo(m, 190); c.lineTo(m - 70, 360); c.lineTo(m - 120, 360); c.closePath(); c.fill();
    c.fillStyle = "#fff"; c.font = "bold 92px sans-serif"; c.textAlign = "center"; c.fillText("ASTRA", m, 340); c.font = "bold 34px sans-serif"; c.fillText("BOLIVIA", m + 40, 380);
  }),
  mural: () => lienzo("mural", 512, 256, (c, w, h) => {
    c.fillStyle = "#0d1530"; c.fillRect(0, 0, w, h); const r = azar("mural");
    for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`; c.fillRect(r() * w, r() * h, 2, 2); }
    c.fillStyle = "#2f6bff"; c.beginPath(); c.arc(430, 70, 34, 0, 7); c.fill();
    c.fillStyle = "#fff"; c.font = "italic bold 40px sans-serif"; c.fillText("TU VIAJE", 30, 120); c.fillText("COMIENZA AQUÍ", 30, 170);
  }),
};

function texPiso(t: THREE.CanvasTexture, metros: number, w: number, d: number) {
  const c = t.clone(); c.needsUpdate = true; c.repeat.set(w / metros, d / metros); return c;
}
const matPiso = (clave: string, t: THREE.CanvasTexture, metros: number, w: number, d: number, r = 0.85) => mat("#ffffff", { clave: `piso-${clave}-${w.toFixed(1)}-${d.toFixed(1)}`, map: texPiso(t, metros, w, d), r });

function pisoDe(g: CuartoGeo): [string, THREE.CanvasTexture, number] {
  const n = g.nombre;
  if (/Baño/.test(n)) return ["baño", TEX.baldosa("baño", [210, 20, 92], 8), 2.4];
  if (/Pasillo|Entrada/.test(n)) return ["pasillo", TEX.baldosa("pasillo", [36, 30, 82], 4), 2.4];
  if (g.letra === "K") return ["cocina", TEX.baldosa("cocina", [20, 26, 86], 6), 2.4];
  if (g.letra === "Q") return ["quimica", TEX.baldosa("quimica", [190, 10, 90], 6), 2.4];
  if (g.letra === "M") return ["maker", TEX.baldosa("maker", [220, 10, 80], 4, "rgba(80,90,110,.4)"), 2.4];
  if (["G", "R", "O"].includes(g.letra)) return ["parquet", TEX.parquet(), 1.8];
  if (g.letra === "A") return ["clara", TEX.maderaClara(), 2.4];
  return ["cemento", TEX.cemento(), 2.5];
}

// ---------- grilla del terreno, paredes y puertas ----------
const rectDe = (g: CuartoGeo): Rect => ({ x0: Math.round((g.x / 100) * COLS) * S, x1: Math.round(((g.x + g.w) / 100) * COLS) * S, z0: Math.round((g.y / 100) * ROWS) * S, z1: Math.round(((g.y + g.h) / 100) * ROWS) * S });
type Clase = "fuera" | "abierto" | "pasillo" | "cuarto";
const clase = (i: number): Clase => (i === -2 ? "fuera" : i === -1 || CUARTOS_GEO[i]!.patio ? "abierto" : /^(Pasillo|Entrada)/.test(CUARTOS_GEO[i]!.nombre) ? "pasillo" : "cuarto");
type TipoMuro = "lote" | "exterior" | "interior";
function tipoMuro(a: number, b: number): TipoMuro | null {
  if (a === b) return null;
  const ka = clase(a), kb = clase(b);
  if (ka === "fuera" || kb === "fuera") return (ka === "fuera" ? kb : ka) === "abierto" ? "lote" : "exterior";
  if (ka === "abierto" && kb === "abierto") return null;
  if (ka === "pasillo" && kb === "pasillo") return null;
  if (ka === "abierto" || kb === "abierto") return "exterior";
  return "interior";
}
interface Tramo { dir: "h" | "v"; fijo: number; a: number; b: number; tipo: TipoMuro; ids: [number, number] }
interface Hueco { dir: "h" | "v"; fijo: number; a: number; b: number; p: Puerta | { tipo: "reja"; nombre: string }; sala: number }

let planta: { rects: Rect[]; tramos: Tramo[]; huecos: Hueco[] } | null = null;
function calcularPlanta() {
  if (planta) return planta;
  const rects = CUARTOS_GEO.map(rectDe);
  const grid = new Int16Array(ROWS * COLS).fill(-1);
  rects.forEach((r, i) => { for (let f = Math.round(r.z0 / S); f < Math.round(r.z1 / S); f++) for (let c = Math.round(r.x0 / S); c < Math.round(r.x1 / S); c++) if (f >= 0 && c >= 0 && f < ROWS && c < COLS) grid[f * COLS + c] = i; });
  const en = (f: number, c: number) => (f < 0 || c < 0 || f >= ROWS || c >= COLS ? -2 : grid[f * COLS + c]!);
  const tramos: Tramo[] = [];
  const barrer = (dir: "h" | "v") => {
    const lineas = dir === "v" ? COLS : ROWS, largo = dir === "v" ? ROWS : COLS;
    for (let l = 0; l <= lineas; l++) {
      let cur: (Tramo & { k: string }) | null = null;
      for (let p = 0; p < largo; p++) {
        const a = dir === "v" ? en(p, l - 1) : en(l - 1, p), b = dir === "v" ? en(p, l) : en(l, p);
        const t = tipoMuro(a, b); const k = t ? `${t}|${Math.min(a, b)}|${Math.max(a, b)}` : "";
        if (cur && cur.k === k) { cur.b = (p + 1) * S; continue; }
        if (cur) tramos.push(cur);
        cur = t ? { dir, fijo: l * S, a: p * S, b: (p + 1) * S, tipo: t, ids: [a, b], k } : null;
      }
      if (cur) tramos.push(cur);
    }
  };
  barrer("v"); barrer("h");
  const huecos: Hueco[] = [];
  CUARTOS_GEO.forEach((g, i) => g.puertas?.forEach((p) => {
    const r = rects[i]!, an = p.ancho ?? 0.9;
    if (p.lado === "n" || p.lado === "s") { const c = r.x0 + p.t * (r.x1 - r.x0); huecos.push({ dir: "h", fijo: p.lado === "n" ? r.z0 : r.z1, a: c - an / 2, b: c + an / 2, p, sala: i }); }
    else { const c = r.z0 + p.t * (r.z1 - r.z0); huecos.push({ dir: "v", fijo: p.lado === "o" ? r.x0 : r.x1, a: c - an / 2, b: c + an / 2, p, sala: i }); }
  }));
  for (const pt of PORTONES) huecos.push({ dir: "h", fijo: D, a: (pt.desde / 100) * W, b: (pt.hasta / 100) * W, p: { tipo: "reja", nombre: pt.nombre }, sala: -1 });
  planta = { rects, tramos, huecos };
  return planta;
}

function cortar(a: number, b: number, quitar: [number, number][]) {
  let piezas: [number, number][] = [[a, b]];
  for (const [qa, qb] of quitar) piezas = piezas.flatMap(([x, y]): [number, number][] => (qb <= x || qa >= y ? [[x, y]] : ([[x, Math.max(x, qa)], [Math.min(y, qb), y]] as [number, number][]).filter(([u, v]) => v - u > 0.06)));
  return piezas;
}

// ---------- materiales de la casa ----------
const M = {
  pared: () => mat("#f6f3ec", { r: 0.92 }),
  paredExt: () => mat("#f1ebe0", { r: 0.95 }),
  corte: () => mat("#2c3650", { r: 0.7 }),
  lote: () => mat("#fbfbf8", { r: 0.9 }),
  azul: () => mat("#1d3a8a", { r: 0.6 }),
  vidrio: () => mat("#9fd0f5", { r: 0.05, m: 0.2, op: 0.38 }),
  marco: () => mat("#3b4254", { r: 0.5, m: 0.4 }),
  puerta: () => mat("#8a5a34", { r: 0.6 }),
  metal: () => mat("#9aa3b5", { r: 0.35, m: 0.7 }),
  negro: () => mat("#23262e", { r: 0.5, m: 0.2 }),
  blanco: () => mat("#f4f5f7", { r: 0.35 }),
  madera: () => mat("#c8a06a", { r: 0.6 }),
  maderaOsc: () => mat("#7b5233", { r: 0.65 }),
  carton: (i: number) => mat(["#c79a63", "#b98a55", "#d3a874"][i % 3]!, { r: 0.95 }),
  hoja: (i: number) => mat(["#3f7d3a", "#4f9142", "#2f6b34", "#5c9b3d"][i % 4]!, { r: 0.85 }),
  tronco: () => mat("#6b4a30", { r: 0.9 }),
};
const COLORES_CAJA = ["#2f6bff", "#e0115f", "#f2b632", "#1f9d6b", "#7a5af8", "#ff7a2f", "#14a3c7"];

function muro(p: THREE.Object3D, t: { dir: "h" | "v"; fijo: number }, a: number, b: number, y0: number, y1: number, grosor: number, m: THREE.Material, tapa = true) {
  const largo = b - a + grosor, c = (a + b) / 2;
  const me = new THREE.Mesh(CAJA, tapa ? [m, m, M.corte(), m, m, m] : m);
  if (t.dir === "h") { me.scale.set(largo, y1 - y0, grosor); me.position.set(wx(c), y0 + (y1 - y0) / 2, wz(t.fijo)); }
  else { me.scale.set(grosor, y1 - y0, largo); me.position.set(wx(t.fijo), y0 + (y1 - y0) / 2, wz(c)); }
  p.add(me); return me;
}
/** Pone un objeto en la línea de un muro: u = posición a lo largo, n = desplazamiento hacia afuera del muro. */
function enMuro(t: { dir: "h" | "v"; fijo: number }, u: number, n = 0): [number, number] { return t.dir === "h" ? [wx(u), wz(t.fijo + n)] : [wx(t.fijo + n), wz(u)]; }

function ventana(p: THREE.Object3D, t: Tramo, a: number, b: number, grosor: number, m: THREE.Material) {
  const alf = 0.85;
  muro(p, t, a, b, 0, alf, grosor, m, false);
  const lar = b - a, c = (a + b) / 2;
  const add = (w: number, h: number, d: number, mm: THREE.Material, u: number, y: number) => { const [x, z] = enMuro(t, u); const me = bloque(p, t.dir === "h" ? w : d, h, t.dir === "h" ? d : w, mm, x, y, z); return me; };
  add(lar + 0.08, 0.04, grosor + 0.08, mat("#e6e2da", { r: 0.6 }), c, alf);       // alféizar
  add(lar, H - alf - 0.06, 0.025, M.vidrio(), c, alf + 0.04);                      // vidrio
  for (const u of [a + 0.025, c, b - 0.025]) add(0.05, H - alf - 0.04, grosor * 0.6, M.marco(), u, alf + 0.04);
  add(lar, 0.04, grosor * 0.6, M.marco(), c, H - 0.04);
  add(lar, 0.04, grosor * 0.6, M.marco(), c, alf + 0.04);
}

function puertaHoja(p: THREE.Object3D, h: Hueco, rect: Rect | undefined) {
  const pu = h.p as Puerta; const an = h.b - h.a;
  if (pu.tipo === "porton") { // portón de garaje (enrollable, cerrado)
    const [x, z] = enMuro(h, (h.a + h.b) / 2);
    for (let k = 0; k < 9; k++) bloque(p, h.dir === "h" ? an : 0.06, 0.15, h.dir === "h" ? 0.06 : an, k % 2 ? M.metal() : mat("#b7bfcd", { r: 0.4, m: 0.6 }), x, 0.02 + k * 0.16, z);
    return;
  }
  // hacia dónde abre: hacia adentro del cuarto
  const dentro = pu.lado === "n" ? 1 : pu.lado === "s" ? -1 : pu.lado === "o" ? 1 : -1;
  const piv = new THREE.Group(); const [x, z] = enMuro(h, h.a);
  piv.position.set(x, PISO, z);
  const base = h.dir === "h" ? 0 : -Math.PI / 2;
  const doble = pu.tipo === "principal";
  const hoja = doble ? an / 2 : an;
  const giro = (70 * Math.PI) / 180 * (h.dir === "h" ? -dentro : dentro);
  piv.rotation.y = base + giro;
  bloque(piv, hoja, H - PISO - 0.02, 0.04, doble ? mat("#1d3a8a", { r: 0.5 }) : M.puerta(), hoja / 2, 0, 0);
  bloque(piv, 0.03, 0.03, 0.1, M.metal(), hoja - 0.08, 0.95, 0);
  p.add(piv);
  if (doble) { const p2 = piv.clone(); const [x2, z2] = enMuro(h, h.b); p2.position.set(x2, PISO, z2); p2.rotation.y = base + Math.PI - giro; p.add(p2); }
  // umbral
  const [cx, cz] = enMuro(h, (h.a + h.b) / 2);
  bloque(p, h.dir === "h" ? an : 0.2, 0.012, h.dir === "h" ? 0.2 : an, mat("#d8d2c6", { r: 0.5 }), cx, PISO, cz);
  if (doble && rect) { // gradas de la entrada, hacia el patio
    for (let k = 0; k < 2; k++) { const [sx, sz] = enMuro(h, (h.a + h.b) / 2, 0.25 + k * 0.28); bloque(p, h.dir === "h" ? an + 0.5 - k * 0.2 : 0.3, PISO - k * 0.04, h.dir === "h" ? 0.3 : an + 0.5, mat("#cfc8bb", { r: 0.7 }), sx, 0, sz); }
  }
}

function reja(p: THREE.Object3D, h: Hueco) {
  const an = h.b - h.a, alto = H_LOTE - 0.05;
  for (let u = h.a + 0.05; u < h.b; u += 0.12) { const [x, z] = enMuro(h, u); bloque(p, 0.03, alto, 0.03, M.azul(), x, 0, z); }
  for (const y of [0.1, alto / 2, alto - 0.05]) { const [x, z] = enMuro(h, (h.a + h.b) / 2); bloque(p, an, 0.05, 0.05, M.azul(), x, y, z); }
}

// ---------- vegetación y detalles del patio ----------
function arbol(p: THREE.Object3D, x: number, z: number, s: number, r: () => number) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = r() * 6;
  cilindro(g, 0.07 * s, 0.11 * s, 1.4 * s, M.tronco(), 0, 0, 0, 7);
  for (let k = 0; k < 4; k++) { const b = bola(g, (0.55 + r() * 0.35) * s, M.hoja(k), (r() - 0.5) * 0.7 * s, (1.6 + r() * 0.6) * s, (r() - 0.5) * 0.7 * s, 1); b.scale.y *= 0.85; }
  p.add(g);
}
function pino(p: THREE.Object3D, x: number, z: number, s: number) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  cilindro(g, 0.08 * s, 0.12 * s, 0.8 * s, M.tronco(), 0, 0, 0, 7);
  for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(geo("cono", () => new THREE.ConeGeometry(1, 1, 9)), mat(k % 2 ? "#2d5e33" : "#356b38", { r: 0.85 })); const rr = (1.0 - k * 0.2) * s; m.scale.set(rr, 1.3 * s, rr); m.position.y = (0.9 + k * 0.75) * s + 0.65 * s; g.add(m); }
  p.add(g);
}
function arbusto(p: THREE.Object3D, x: number, z: number, s: number, r: () => number) {
  for (let k = 0; k < 3; k++) { const b = bola(p, (0.22 + r() * 0.14) * s, M.hoja(k + 1), x + (r() - 0.5) * 0.35 * s, 0.18 * s, z + (r() - 0.5) * 0.35 * s, 1); b.scale.y *= 0.75; }
}
const FLOR = ["#e0115f", "#f7c548", "#ff7a59", "#b46cf0", "#ffffff", "#ff4f81"];
function cantero(p: THREE.Object3D, x: number, z: number, w: number, d: number, r: () => number) {
  bloque(p, w + 0.1, 0.16, d + 0.1, mat("#9c8f7d", { r: 0.8 }), x, 0, z);
  bloque(p, w, 0.18, d, mat("#ffffff", { clave: "tierra", map: TEX.tierra(), r: 1 }), x, 0, z);
  const n = Math.round(w * d * 26);
  for (let k = 0; k < n; k++) {
    const fx = x + (r() - 0.5) * (w - 0.1), fz = z + (r() - 0.5) * (d - 0.1);
    const b = bola(p, 0.07 + r() * 0.05, M.hoja(k), fx, 0.24, fz, 0); b.scale.y *= 0.8;
    if (r() < 0.75) bola(p, 0.035 + r() * 0.02, mat(FLOR[k % FLOR.length]!, { r: 0.6 }), fx + (r() - 0.5) * 0.05, 0.31 + r() * 0.04, fz + (r() - 0.5) * 0.05, 0);
  }
}
function maceta(p: THREE.Object3D, x: number, y: number, z: number, s: number, r: () => number, tipo: "lengua" | "redonda" = "redonda") {
  cilindro(p, 0.13 * s, 0.09 * s, 0.26 * s, mat(r() < 0.5 ? "#c46a3c" : "#f2efe8", { r: 0.7 }), x, y, z, 12);
  if (tipo === "lengua") {
    for (let k = 0; k < 7; k++) { const h = new THREE.Mesh(geo("cono4", () => new THREE.ConeGeometry(0.035, 1, 4)), M.hoja(k)); h.scale.y = (0.45 + r() * 0.35) * s; h.position.set(x + (r() - 0.5) * 0.12 * s, y + 0.26 * s + h.scale.y / 2, z + (r() - 0.5) * 0.12 * s); h.rotation.set((r() - 0.5) * 0.4, 0, (r() - 0.5) * 0.4); p.add(h); }
  } else for (let k = 0; k < 3; k++) bola(p, (0.12 + r() * 0.06) * s, M.hoja(k), x + (r() - 0.5) * 0.12 * s, y + 0.36 * s + k * 0.05, z + (r() - 0.5) * 0.12 * s, 1);
}
function banca(p: THREE.Object3D, x: number, z: number, rot: number) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
  for (const dx of [-0.6, 0.6]) bloque(g, 0.06, 0.42, 0.4, M.negro(), dx, 0, 0);
  for (let k = 0; k < 4; k++) bloque(g, 1.4, 0.04, 0.09, M.maderaOsc(), 0, 0.42, -0.15 + k * 0.1);
  for (let k = 0; k < 2; k++) bloque(g, 1.4, 0.09, 0.03, M.maderaOsc(), 0, 0.55 + k * 0.13, -0.22);
  p.add(g);
}
function cohete(p: THREE.Object3D, x: number, z: number) { // maqueta de cohete del Rocket Lab
  const g = new THREE.Group(); g.position.set(x, 0, z);
  cilindro(g, 0.7, 0.8, 0.12, mat("#8b93a6", { r: 0.6 }), 0, 0, 0, 20);
  for (const a of [0, 2.1, 4.2]) bloque(g, 0.05, 1.1, 0.05, M.metal(), Math.cos(a) * 0.5, 0.12, Math.sin(a) * 0.5);
  cilindro(g, 0.16, 0.16, 1.7, M.blanco(), 0, 0.35, 0, 20);
  cilindro(g, 0.165, 0.165, 0.1, mat("#1d3a8a", { r: 0.5 }), 0, 1.15, 0, 20);
  const punta = new THREE.Mesh(geo("punta", () => new THREE.ConeGeometry(0.16, 0.5, 20)), mat("#e0115f", { r: 0.4 })); punta.position.y = 2.3; g.add(punta);
  for (const a of [0, 2.1, 4.2]) { const al = bloque(g, 0.02, 0.4, 0.28, mat("#e0115f", { r: 0.4 }), Math.cos(a) * 0.2, 0.35, Math.sin(a) * 0.2); al.rotation.y = -a; }
  p.add(g);
}
function auto(p: THREE.Object3D, x: number, z: number, rot: number) {
  const g = new THREE.Group(); g.position.set(x, PISO, z); g.rotation.y = rot;
  const pint = mat("#e9edf4", { r: 0.25, m: 0.5 });
  bloque(g, 1.75, 0.55, 4.1, pint, 0, 0.28, 0);
  bloque(g, 1.55, 0.45, 2.1, pint, 0, 0.83, -0.2);
  bloque(g, 1.5, 0.38, 2.0, mat("#1b2433", { r: 0.1, m: 0.3, op: 0.85 }), 0, 0.86, -0.2);
  for (const [dx, dz] of [[-0.8, 1.3], [0.8, 1.3], [-0.8, -1.3], [0.8, -1.3]]) { const r = new THREE.Mesh(geo("rueda", () => new THREE.CylinderGeometry(0.33, 0.33, 0.24, 18)), M.negro()); r.rotation.z = Math.PI / 2; r.position.set(dx!, 0.33, dz!); g.add(r); }
  for (const dx of [-0.6, 0.6]) bloque(g, 0.3, 0.1, 0.02, mat("#fff6c9", { em: "#fff3b0" }), dx, 0.55, 2.06);
  p.add(g);
}

// ---------- muebles ----------
interface Lugar { rect: Rect; alto0: number; letra: string; mesas: Mueble[]; ar: number }

/** Hacia dónde mira un mueble pegado a la pared (su frente da al cuarto). */
function frente(m: Mueble): number {
  const izq = m.x, der = 100 - m.x - m.ancho, arr = m.y, aba = 100 - m.y - m.fondo;
  if (m.ancho >= m.fondo) return arr <= aba ? 0 : Math.PI;          // de espaldas a la pared de arriba → mira abajo (+z)
  return izq <= der ? Math.PI / 2 : -Math.PI / 2;
}

function itemsEstante(g: THREE.Object3D, w: number, d: number, y: number, hNivel: number, cajas: Caja[], unidades: number, r: () => number) {
  let x = -w / 2 + 0.06;
  for (const c of cajas.filter((c) => !c.fuera_desde).sort((a, b) => a.posicion - b.posicion)) {
    const t = c.tamano === "grande" ? 0.42 : c.tamano === "chica" ? 0.2 : 0.3, h = Math.min(hNivel * 0.85, t * 0.7);
    if (x + t > w / 2 - 0.03) break;
    const cm = mat(c.color ?? "#c8a06a", { r: 0.55 });
    bloque(g, t, h, Math.min(d * 0.85, t * 0.9), cm, x + t / 2, y, 0);
    bloque(g, t + 0.01, 0.015, Math.min(d * 0.85, t * 0.9) + 0.01, mat("#ffffff", { op: 0.35, r: 0.3 }), x + t / 2, y + h, 0);
    x += t + 0.04;
  }
  if (unidades <= 0) return;
  const n = Math.min(14, 2 + Math.ceil(Math.log2(unidades + 1) * 2.2));
  for (let k = 0; k < n; k++) {
    const tipo = r(); let iw: number;
    if (tipo < 0.4) { iw = 0.14 + r() * 0.14; const ih = Math.min(hNivel * 0.8, 0.1 + r() * 0.2); if (x + iw > w / 2 - 0.03) break; bloque(g, iw, ih, Math.min(d * 0.8, 0.14 + r() * 0.16), M.carton(k), x + iw / 2, y, (r() - 0.5) * 0.06); }
    else if (tipo < 0.75) { iw = 0.22; const ih = Math.min(hNivel * 0.7, 0.14); if (x + iw > w / 2 - 0.03) break; const cm = mat(COLORES_CAJA[Math.floor(r() * COLORES_CAJA.length)]!, { r: 0.45, op: 0.92 }); bloque(g, iw, ih, Math.min(d * 0.8, 0.3), cm, x + iw / 2, y, 0); }
    else { iw = 0.08; if (x + iw > w / 2 - 0.03) break; for (let j = 0; j < 2; j++) cilindro(g, 0.035, 0.035, Math.min(hNivel * 0.75, 0.16 + r() * 0.08), mat(["#f1f3f8", "#ffd166", "#9ad1ff"][k % 3]!, { r: 0.3, op: 0.9 }), x + iw / 2, y, -0.06 + j * 0.1, 10); }
    x += iw + 0.03;
  }
}

function construirMueble(md: MuebleDatos, L: Lugar, detalle: boolean): THREE.Group {
  const { m } = md; const r = azar(m.id);
  const rw = L.rect.x1 - L.rect.x0, rd = L.rect.z1 - L.rect.z0;
  const w = (m.ancho / 100) * rw, d = (m.fondo / 100) * rd;
  const cx = wx(L.rect.x0 + ((m.x + m.ancho / 2) / 100) * rw), cz = wz(L.rect.z0 + ((m.y + m.fondo / 2) / 100) * rd);
  const g = new THREE.Group(); g.position.set(cx, L.alto0, cz);
  const rotar = (rot: number) => { g.rotation.y = rot; return Math.abs(Math.sin(rot)) > 0.5 ? [d, w] : [w, d]; };

  switch (m.tipo) {
    case "estante": case "repisa": case "mueble": {
      const [lw, ld] = rotar(frente(m)) as [number, number];
      const madera = m.tipo !== "estante";
      const alto = m.tipo === "repisa" ? 0.95 : 1.42;
      const n = Math.max(1, m.niveles.length || 3);
      const poste = madera ? M.maderaOsc() : mat("#3d4558", { r: 0.4, m: 0.6 }), tabla = madera ? M.madera() : mat("#8c97ae", { r: 0.4, m: 0.5 });
      if (m.tipo === "mueble") { // armario cerrado con puertas
        bloque(g, lw, alto, ld, M.maderaOsc(), 0, 0, 0);
        const pw = lw / Math.max(2, Math.round(lw / 0.5));
        for (let u = -lw / 2 + pw / 2; u < lw / 2; u += pw) { bloque(g, pw - 0.02, alto - 0.1, 0.02, mat("#a47548", { r: 0.55 }), u, 0.06, ld / 2 + 0.005); bloque(g, 0.02, 0.14, 0.025, M.metal(), u + pw / 2 - 0.06, alto / 2, ld / 2 + 0.02); }
        break;
      }
      if (madera) { for (const s of [-1, 1]) bloque(g, 0.03, alto, ld, tabla, s * (lw / 2 - 0.015), 0, 0); bloque(g, lw, alto, 0.015, tabla, 0, 0, -ld / 2 + 0.008); }
      else {
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) bloque(g, 0.035, alto, 0.035, poste, sx * (lw / 2 - 0.02), 0, sz * (ld / 2 - 0.02));
        // cruces de refuerzo atrás y a los lados, como los estantes metálicos de verdad
        const cruz = (largo: number, alto2: number, x: number, z: number, rotY: number) => { const diag = Math.hypot(largo, alto2), a = Math.atan2(alto2, largo); for (const sg of [-1, 1]) { const b = bloque(g, diag, 0.012, 0.012, poste, 0, 0, 0); b.position.set(x, alto2 / 2 + 0.04, z); b.rotation.set(0, rotY, sg * a, "YXZ"); } };
        cruz(lw - 0.04, alto - 0.1, 0, -ld / 2 + 0.02, 0);
        for (const sx of [-1, 1]) cruz(ld - 0.04, alto - 0.1, sx * (lw / 2 - 0.02), 0, Math.PI / 2);
      }
      const paso = (alto - 0.06) / n;
      for (let k = 0; k <= n; k++) bloque(g, lw, 0.025, ld, tabla, 0, 0.04 + k * paso - (k === n ? 0.02 : 0), 0);
      if (detalle) for (let k = 0; k < n; k++) itemsEstante(g, lw, ld, 0.065 + k * paso, paso - 0.04, md.cajas.filter((c) => c.nivel === k + 1), md.porNivel[k + 1] ?? (k === 0 ? md.unidades : 0), r);
      break;
    }
    case "repisa_colgada": {
      const [lw, ld] = rotar(frente(m)) as [number, number];
      const fondo = Math.min(ld, 0.32), zz = -ld / 2 + fondo / 2, n = Math.max(1, m.niveles.length);
      if (/logo/i.test(m.nombre ?? "")) { const s = Math.min(0.9, lw * 0.5); const pl = new THREE.Mesh(geo("plano", () => new THREE.PlaneGeometry(1, 1)), new THREE.MeshStandardMaterial({ map: TEX.logo(), transparent: true, roughness: 0.4, metalness: 0.3 })); pl.scale.set(s, s, 1); pl.position.set(0, 0.55 + s / 2, -ld / 2 + 0.01); g.add(pl); }
      for (let k = 0; k < n + 1; k++) {
        const y = 1.02 + k * 0.28; if (y > H + 0.2) break;
        bloque(g, lw, 0.03, fondo, mat("#3a3f4a", { r: 0.5 }), 0, y, zz);
        for (const s of [-1, 1]) bloque(g, 0.02, 0.1, fondo * 0.8, M.negro(), s * (lw / 2 - 0.1), y - 0.1, zz);
        if (!detalle) continue;
        let x = -lw / 2 + 0.1;
        while (x < lw / 2 - 0.15) {
          const q = r();
          if (/planta/i.test(m.nombre ?? "") || q < 0.28) { maceta(g, x + 0.08, y + 0.03, zz, 0.7, r, r() < 0.5 ? "lengua" : "redonda"); x += 0.24; }
          else if (q < 0.5) { cilindro(g, 0.03, 0.045, 0.16, mat("#d9b44a", { r: 0.25, m: 0.8 }), x + 0.05, y + 0.03, zz); x += 0.14; }
          else if (q < 0.75) { const f = bloque(g, 0.2, 0.15, 0.02, mat("#1c1f26"), x + 0.1, y + 0.03, zz - fondo / 4); f.rotation.x = -0.15; x += 0.26; }
          else { for (let j = 0; j < 4; j++) bloque(g, 0.035, 0.18 + r() * 0.05, 0.14, mat(COLORES_CAJA[j % 7]!, { r: 0.6 }), x + j * 0.04, y + 0.03, zz); x += 0.22; }
          x += 0.06;
        }
      }
      break;
    }
    case "cajonera": {
      const [lw, ld] = rotar(frente(m)) as [number, number];
      const n = Math.max(1, m.niveles.length || 3);
      if (/carrito|archiv/i.test(m.nombre ?? "")) { // carrito metálico con papeles
        const alto = 0.85;
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) { bloque(g, 0.025, alto, 0.025, M.negro(), sx * (lw / 2 - 0.02), 0.05, sz * (ld / 2 - 0.02)); bola(g, 0.035, M.negro(), sx * (lw / 2 - 0.02), 0.035, sz * (ld / 2 - 0.02), 0); }
        for (let k = 0; k < n; k++) { const y = 0.12 + k * ((alto - 0.1) / n); bloque(g, lw, 0.015, ld, mat("#2b2f38", { r: 0.4, m: 0.5 }), 0, y, 0); if (detalle) for (let j = 0; j < 3; j++) bloque(g, lw * 0.75, 0.02, ld * 0.7, mat(j % 2 ? "#f5f5f0" : "#ecece4", { r: 0.9 }), (r() - 0.5) * 0.04, y + 0.015 + j * 0.02, 0); }
        break;
      }
      const alto = 0.74;
      bloque(g, lw, alto, ld, mat("#e3e7ef", { r: 0.4, m: 0.2 }), 0, 0, 0);
      const ph = (alto - 0.06) / n;
      for (let k = 0; k < n; k++) { bloque(g, lw - 0.04, ph - 0.025, 0.02, mat("#cfd6e4", { r: 0.35, m: 0.2 }), 0, 0.03 + k * ph, ld / 2 + 0.005); bloque(g, Math.min(0.3, lw * 0.4), 0.02, 0.03, M.metal(), 0, 0.03 + k * ph + ph / 2, ld / 2 + 0.02); }
      break;
    }
    case "zona_piso": {
      const amarillo = mat("#f2c230", { r: 0.5 });
      bloque(g, w, 0.006, 0.05, amarillo, 0, 0.001, -d / 2 + 0.025); bloque(g, w, 0.006, 0.05, amarillo, 0, 0.001, d / 2 - 0.025);
      bloque(g, 0.05, 0.006, d, amarillo, -w / 2 + 0.025, 0.001, 0); bloque(g, 0.05, 0.006, d, amarillo, w / 2 - 0.025, 0.001, 0);
      if (!detalle) break;
      const n = Math.min(10, md.cajas.length + Math.ceil(Math.log2(md.unidades + 1)));
      for (let k = 0; k < n; k++) { const s = 0.3 + r() * 0.2; const col = Math.floor(k / 3); bloque(g, s, s * 0.7, s * 0.8, md.cajas[k]?.color ? mat(md.cajas[k]!.color!, { r: 0.6 }) : M.carton(k), -w / 2 + 0.25 + (col * 0.45) % Math.max(0.5, w - 0.4), (k % 3) * s * 0.7, -d / 2 + 0.3 + Math.floor((col * 0.45) / Math.max(0.5, w - 0.4)) * 0.5).rotation.y = (r() - 0.5) * 0.3; }
      break;
    }
    case "mesa": {
      const alto = 0.75, gris = /director|oficina/i.test(m.nombre ?? "");
      const tapa = gris ? mat("#8f9298", { r: 0.5 }) : mat("#c8a06a", { r: 0.55 }), pata = mat("#2f3442", { r: 0.4, m: 0.6 });
      const piezas: [number, number, number, number][] = []; // centro x, centro z, ancho, fondo
      if (m.forma === "L") {
        const e = m.esquina ?? "bl"; const sx = e.includes("l") ? 1 : -1, sz = e.includes("b") ? -1 : 1;
        piezas.push([0, sz * (d / 4), w, d / 2], [sx * (w / 4), -sz * (d / 4), w / 2, d / 2]);
      } else piezas.push([0, 0, w, d]);
      if (m.forma === "oval") {
        const t = new THREE.Mesh(geo("oval", () => new THREE.CylinderGeometry(0.5, 0.5, 0.04, 40)), tapa); t.scale.set(w, 1, d); t.position.y = alto; g.add(t);
        cilindro(g, 0.05, 0.05, alto, pata, 0, 0, 0, 12); cilindro(g, 0.3, 0.32, 0.03, pata, 0, 0, 0, 20);
      } else for (const [px, pz, pw, pd] of piezas) {
        bloque(g, pw, 0.04, pd, tapa, px, alto - 0.04, pz);
        for (const ax of [-1, 1]) for (const az of [-1, 1]) bloque(g, 0.045, alto - 0.04, 0.045, pata, px + ax * (pw / 2 - 0.05), 0, pz + az * (pd / 2 - 0.05));
      }
      if (!detalle) break;
      for (const c of md.cajas.filter((c) => !c.fuera_desde)) {
        const t = c.tamano === "grande" ? 0.45 : c.tamano === "chica" ? 0.22 : 0.32, h = t * 0.55;
        const px = ((c.pos_x ?? 50) / 100 - 0.5) * w, pz = ((c.pos_y ?? 50) / 100 - 0.5) * d;
        const y = c.nivel === 2 ? 0 : alto; const cm = mat(c.color ?? "#c8a06a", { r: 0.5 });
        bloque(g, t, h, t * 0.7, cm, px, y, pz).rotation.y = (r() - 0.5) * 0.3;
        bloque(g, t * 0.4, 0.03, 0.03, M.negro(), px, y + h, pz);
      }
      for (const a of md.activos) { const px = (a.x / 100 - 0.5) * w, pz = (a.y / 100 - 0.5) * d; bloque(g, 0.26, 0.12, 0.2, mat("#3b4050", { r: 0.4, m: 0.3 }), px, alto, pz); bloque(g, 0.1, 0.05, 0.01, mat("#59d68f", { em: "#2bd16f" }), px, alto + 0.05, pz + 0.101); }
      break;
    }
    case "silla": {
      const ang = ((m.angulo ?? anguloSilla(m, L.mesas, L.ar)) * Math.PI) / 180;
      g.rotation.y = -ang;
      const oficina = L.letra === "G" || L.letra === "O";
      if (oficina) {
        const tela = mat("#1f2738", { r: 0.8 });
        for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; const b = bloque(g, 0.3, 0.03, 0.04, M.negro(), Math.cos(a) * 0.14, 0.05, Math.sin(a) * 0.14); b.rotation.y = -a; bola(g, 0.03, M.negro(), Math.cos(a) * 0.28, 0.03, Math.sin(a) * 0.28, 0); }
        cilindro(g, 0.025, 0.025, 0.38, M.metal(), 0, 0.06, 0, 8);
        bloque(g, 0.5, 0.08, 0.48, tela, 0, 0.44, 0);
        const resp = bloque(g, 0.46, 0.62, 0.07, tela, 0, 0.52, 0.24); resp.rotation.x = 0.12;
        for (const s of [-1, 1]) bloque(g, 0.04, 0.03, 0.3, M.negro(), s * 0.26, 0.64, 0.02);
      } else {
        const madera = mat("#3a2b22", { r: 0.6 });
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) bloque(g, 0.03, sz > 0 ? 0.9 : 0.45, 0.03, madera, sx * 0.19, 0, sz * 0.19);
        bloque(g, 0.42, 0.04, 0.42, mat("#7a5a3a", { r: 0.7 }), 0, 0.44, 0);
        for (let k = 0; k < 3; k++) bloque(g, 0.38, 0.035, 0.02, madera, 0, 0.58 + k * 0.1, 0.19);
      }
      break;
    }
    case "tv": {
      const largo = Math.max(w, d), rotBase = w >= d ? 0 : Math.PI / 2;
      const sobreMesa = L.mesas.find((x) => m.x + m.ancho / 2 >= x.x && m.x + m.ancho / 2 <= x.x + x.ancho && m.y + m.fondo / 2 >= x.y && m.y + m.fondo / 2 <= x.y + x.fondo);
      g.rotation.y = rotBase - ((m.angulo ?? 0) * Math.PI) / 180;
      const pant = new THREE.MeshStandardMaterial({ map: TEX.pantalla(), emissive: new THREE.Color("#ffffff"), emissiveMap: TEX.pantalla(), emissiveIntensity: 0.55, roughness: 0.2 });
      if (sobreMesa) {
        const ancho = Math.min(0.75, Math.max(0.5, largo)), alto = ancho * 0.48;
        bloque(g, 0.2, 0.012, 0.16, M.negro(), 0, 0.75, 0); bloque(g, 0.04, 0.16, 0.03, M.negro(), 0, 0.76, -0.04);
        bloque(g, ancho, alto, 0.03, [M.negro(), M.negro(), M.negro(), M.negro(), pant, M.negro()], 0, 0.88, 0);
        bloque(g, 0.45, 0.02, 0.15, mat("#2a2d38", { r: 0.5 }), 0, 0.75, 0.25);
      } else {
        const ancho = Math.min(1.6, Math.max(0.7, largo)), alto = ancho * 0.56;
        bloque(g, ancho, alto, 0.05, [M.negro(), M.negro(), M.negro(), M.negro(), pant, M.negro()], 0, Math.min(0.85, H - alto - 0.02), 0);
      }
      break;
    }
    case "pizarra": {
      const largo = Math.max(w, d); rotar(frente(m));
      const pz = new THREE.MeshStandardMaterial({ map: TEX.pizarra(), roughness: 0.25 });
      bloque(g, largo, 0.8, 0.03, [M.metal(), M.metal(), M.metal(), M.metal(), pz, M.metal()], 0, 0.55, -d / 2 + 0.03);
      bloque(g, largo * 0.9, 0.03, 0.07, M.metal(), 0, 0.55, -d / 2 + 0.06);
      break;
    }
  }
  return g;
}

/** Muebles fijos de muestra para cuartos que no tienen muebles cargados (baños, cocina, garaje…). */
function decorar(p: THREE.Object3D, g: CuartoGeo, rect: Rect, r: () => number) {
  const x0 = wx(rect.x0), z0 = wz(rect.z0), x1 = wx(rect.x1), z1 = wz(rect.z1), rw = x1 - x0, rd = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const y = PISO, porc = mat("#fdfdfd", { r: 0.2 });
  if (/Baño/.test(g.nombre)) {
    const lado = g.puertas?.[0]?.lado === "e" ? -1 : 1; const bx = lado > 0 ? x1 - 0.45 : x0 + 0.45;
    bloque(p, 0.38, 0.4, 0.5, porc, bx, y, z0 + 0.45); bloque(p, 0.4, 0.35, 0.18, porc, bx, y + 0.25, z0 + 0.2);
    bloque(p, 0.55, 0.12, 0.42, porc, bx, y + 0.72, z1 - 0.4); cilindro(p, 0.07, 0.09, 0.72, porc, bx, y, z1 - 0.4);
    bloque(p, 0.02, 0.5, 0.45, mat("#cfe6f7", { r: 0.05, m: 0.6 }), lado > 0 ? x1 - 0.1 : x0 + 0.1, y + 0.95, z1 - 0.4);
    if (rw > 2.6) bloque(p, 0.9, 0.04, rd * 0.9, mat("#e9eef3", { r: 0.3 }), lado > 0 ? x0 + 0.6 : x1 - 0.6, y, cz);
  } else if (g.letra === "K") {
    const top = mat("#3a3f4a", { r: 0.3 }), mueb = mat("#e9e4d8", { r: 0.6 });
    bloque(p, rw - 0.3, 0.86, 0.6, mueb, cx, y, z0 + 0.4); bloque(p, rw - 0.28, 0.04, 0.62, top, cx, y + 0.86, z0 + 0.4);
    bloque(p, 0.5, 0.02, 0.4, M.metal(), cx - rw * 0.15, y + 0.9, z0 + 0.4);
    bloque(p, 0.6, 0.03, 0.5, M.negro(), cx + rw * 0.2, y + 0.9, z0 + 0.4);
    for (const dx of [-0.13, 0.13]) for (const dz of [-0.1, 0.12]) cilindro(p, 0.07, 0.07, 0.01, mat("#61656f"), cx + rw * 0.2 + dx, y + 0.93, z0 + 0.4 + dz);
    bloque(p, 0.7, 1.45, 0.65, mat("#f4f6f9", { r: 0.25, m: 0.2 }), x1 - 0.5, y, z1 - 0.5);
    cilindro(p, 0.4, 0.4, 0.04, M.madera(), cx - 0.3, y + 0.72, cz + 0.2, 24); cilindro(p, 0.04, 0.04, 0.72, M.negro(), cx - 0.3, y, cz + 0.2);
  } else if (g.nombre === "Garaje") {
    auto(p, cx, cz + 0.2, 0);
    bloque(p, rw * 0.3, 1.2, 0.4, mat("#7d8596", { r: 0.5, m: 0.5 }), x0 + rw * 0.25, y, z0 + 0.3);
  } else if (g.nombre === "Mangueras") {
    for (let k = 0; k < 4; k++) { const t = new THREE.Mesh(geo("toro", () => new THREE.TorusGeometry(0.32, 0.035, 8, 28)), mat(k % 2 ? "#2f9e52" : "#ffb000", { r: 0.5 })); t.rotation.x = Math.PI / 2; t.position.set(x0 + 0.6 + (k % 2) * 0.9, y + 0.04 + Math.floor(k / 2) * 0.08, z0 + 0.6 + Math.floor(k / 2) * 0.2); p.add(t); }
    for (let k = 0; k < 5; k++) bloque(p, 0.4, 0.3, 0.35, M.carton(k), x1 - 0.4, y + (k % 3) * 0.3, z0 + 0.4 + Math.floor(k / 3) * 0.45);
  } else if (g.nombre === "Almacén") {
    for (let k = 0; k < 7; k++) bloque(p, 0.45, 0.32, 0.38, M.carton(k), x0 + 0.5 + (k % 4) * 0.55, y + Math.floor(k / 4) * 0.32, z0 + 0.35).rotation.y = (r() - 0.5) * 0.2;
  } else if (g.nombre === "Lavandería") {
    bloque(p, 0.9, 0.85, 0.65, mat("#b9b5ac", { r: 0.9 }), cx, y, z0 + 0.5);
    bloque(p, 0.8, 0.06, 0.55, mat("#8f8b83"), cx, y + 0.82, z0 + 0.5);
    cilindro(p, 0.42, 0.42, 1.0, mat("#2a2d33", { r: 0.6 }), cx, y, z1 - 0.6, 20);
  } else if (g.letra === "A") { // aula: pupitres de muestra
    for (let f = 0; f < Math.floor((rd - 1.6) / 1.1); f++) for (let c = 0; c < Math.floor((rw - 0.6) / 0.9); c++) {
      const px = x0 + 0.65 + c * 0.9, pz = z0 + 1.5 + f * 1.1;
      bloque(p, 0.6, 0.03, 0.42, M.madera(), px, y + 0.7, pz); for (const sx of [-1, 1]) bloque(p, 0.03, 0.7, 0.36, M.negro(), px + sx * 0.27, y, pz);
      bloque(p, 0.38, 0.04, 0.36, mat("#1d3a8a", { r: 0.6 }), px, y + 0.42, pz + 0.38); bloque(p, 0.36, 0.3, 0.03, mat("#1d3a8a", { r: 0.6 }), px, y + 0.5, pz + 0.56);
      for (const sx of [-1, 1]) bloque(p, 0.02, 0.42, 0.3, M.negro(), px + sx * 0.17, y, pz + 0.38);
    }
    const pz = new THREE.MeshStandardMaterial({ map: TEX.pizarra(), roughness: 0.25 });
    bloque(p, Math.min(2.4, rw - 0.6), 0.8, 0.03, [M.metal(), M.metal(), M.metal(), M.metal(), pz, M.metal()], cx, y + 0.55, z0 + 0.12);
  } else if (g.letra === "C") {
    bloque(p, rw * 0.7, 0.06, 0.8, mat("#b88a55", { r: 0.7 }), cx, y + 0.84, z0 + 1.2);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) bloque(p, 0.08, 0.84, 0.08, M.maderaOsc(), cx + sx * (rw * 0.35 - 0.06), y, z0 + 1.2 + sz * 0.34);
    bloque(p, 0.2, 0.12, 0.15, mat("#2f6bff", { r: 0.4, m: 0.5 }), cx - rw * 0.25, y + 0.9, z0 + 1.2);
  }
}

// ---------- escena ----------
export function crearEscena(cont: HTMLElement, inicial: Datos3D, ev: Eventos): Escena {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  cont.appendChild(renderer.domElement); renderer.domElement.className = "v3d-lienzo";
  const etiquetas = new CSS2DRenderer(); etiquetas.domElement.className = "v3d-etiquetas"; cont.appendChild(etiquetas.domElement);

  const scene = new THREE.Scene();
  const cielo = new THREE.Color("#e7edf6"); scene.background = cielo; scene.fog = new THREE.Fog(cielo, 45, 110);
  const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.45;
  scene.add(new THREE.HemisphereLight("#eef4ff", "#b9a98a", 1.25));
  const sol = new THREE.DirectionalLight("#fff1dc", 2.6); sol.position.set(-14, 26, 18); sol.castShadow = true;
  const movil = cont.clientWidth < 700;
  sol.shadow.mapSize.set(movil ? 1024 : 2048, movil ? 1024 : 2048); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.02;
  Object.assign(sol.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 80 });
  scene.add(sol, sol.target);

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 300);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.maxPolarAngle = 1.38; controls.minPolarAngle = 0.05; controls.screenSpacePanning = true;
  controls.autoRotate = true; controls.autoRotateSpeed = 0.55;
  controls.addEventListener("start", () => { controls.autoRotate = false; });

  let contenido = new THREE.Group(); scene.add(contenido);
  let datos = inicial; let clave = "";
  let clicables: THREE.Object3D[] = [];
  const resaltes = new Map<string, THREE.Mesh>();
  let marco: THREE.Box3Helper | null = null, marcoSel: THREE.Box3Helper | null = null;
  const etqs = new Map<string, HTMLElement>();
  let radio = 15, centro = new THREE.Vector3();

  function etiqueta(html: string, cls: string, pos: THREE.Vector3, al?: () => void, id?: string) {
    const div = document.createElement("div"); div.className = cls; div.innerHTML = html;
    if (al) { div.addEventListener("click", (e) => { e.stopPropagation(); al(); }); div.style.pointerEvents = "auto"; div.setAttribute("role", "button"); }
    const o = new CSS2DObject(div); o.position.copy(pos); contenido.add(o); if (id) etqs.set(id, div); return o;
  }
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

  function construir() {
    // limpiar
    contenido.traverse((o) => { if (o instanceof CSS2DObject) o.element.remove(); });
    scene.remove(contenido); contenido = new THREE.Group(); scene.add(contenido);
    clicables = []; resaltes.clear(); etqs.clear(); marco = null; marcoSel = null;
    const { rects, tramos, huecos } = calcularPlanta();
    const edificio = datos.modo === "edificio";
    const idx = edificio ? -1 : CUARTOS_GEO.findIndex((g) => g.letra === datos.letra);
    const r = azar("astra");

    if (edificio) {
      // suelo alrededor, calle, vereda y vecinos
      const suelo = new THREE.Mesh(geo("suelo", () => new THREE.PlaneGeometry(1, 1)), mat("#dfe6d2", { r: 1 })); suelo.scale.set(220, 220, 1); suelo.rotation.x = -Math.PI / 2; suelo.position.y = -0.06; contenido.add(suelo);
      bloque(contenido, W + 40, 0.02, 7, matPiso("asfalto", TEX.asfalto(), 4, W + 40, 7, 0.95), 0, -0.06, D / 2 + 1.8 + 3.5);
      for (let x = -W / 2 - 18; x < W / 2 + 18; x += 3) bloque(contenido, 1.4, 0.005, 0.14, mat("#f2f2ee", { r: 0.6 }), x, -0.04, D / 2 + 5.3);
      bloque(contenido, W + 40, 0.12, 1.6, matPiso("vereda", TEX.baldosa("vereda", [30, 8, 78], 4), 1.6, W + 40, 1.6), 0, -0.06, D / 2 + 1.0);
      bloque(contenido, W + 40, 0.14, 1.6, matPiso("vereda2", TEX.baldosa("vereda", [30, 8, 78], 4), 1.6, W + 40, 1.6), 0, -0.06, D / 2 + 9.6);
      for (const x of [-11, -3, 8, 15]) arbol(contenido, x, D / 2 + 1.2, 1.1, r);
      const vecino = (x: number, z: number, w: number, d: number, h: number) => { bloque(contenido, w, h, d, mat("#ebe7df", { r: 0.95 }), x, -0.05, z); bloque(contenido, w + 0.3, 0.12, d + 0.3, mat("#cdbfb2", { r: 0.9 }), x, h - 0.05, z); };
      vecino(-W / 2 - 7, -2, 9, 14, 2.6); vecino(W / 2 + 7, -1, 9, 16, 2.4); vecino(-6, D / 2 + 16, 12, 8, 2.6); vecino(9, D / 2 + 16, 10, 8, 3.2); vecino(2, -D / 2 - 8, 22, 9, 2.8);
      etiqueta("Calle Damascos", "v3d-calle", new THREE.Vector3(-W / 2 + 4, 0.2, D / 2 + 5.3));
      // base del terreno (adoquín)
      bloque(contenido, W, 0.1, D, matPiso("lote", TEX.adoquin(), 2, W, D), 0, -0.08, 0);
    }

    // pisos y patios
    CUARTOS_GEO.forEach((g, i) => {
      if (!edificio && i !== idx) return;
      const rc = rects[i]!, w = rc.x1 - rc.x0, d = rc.z1 - rc.z0, cx = wx((rc.x0 + rc.x1) / 2), cz = wz((rc.z0 + rc.z1) / 2);
      if (g.patio) {
        if (/plantas|grande/.test(g.nombre)) bloque(contenido, w, 0.02, d, matPiso(`pasto${i}`, TEX.pasto(), 3, w, d, 1), cx, 0, cz);
        return;
      }
      const [k, t, met] = pisoDe(g);
      const piso = bloque(contenido, w, PISO + 0.02, d, matPiso(`${k}${i}`, t, met, w, d), cx, -0.02, cz);
      if (g.letra && !g.sinInventario) {
        piso.userData.letra = g.letra; clicables.push(piso);
        const hl = bloque(contenido, w - 0.1, 0.01, d - 0.1, new THREE.MeshBasicMaterial({ color: "#2f6bff", transparent: true, opacity: 0, depthWrite: false }), cx, PISO + 0.005, cz);
        resaltes.set(g.letra, hl);
      }
    });

    // paredes, ventanas y puertas
    const delCuarto = (t: { ids: [number, number] }) => edificio || t.ids.includes(idx);
    for (const t of tramos) {
      if (!delCuarto(t)) continue;
      const hs = huecos.filter((h) => h.dir === t.dir && Math.abs(h.fijo - t.fijo) < 0.15).map((h): [number, number] => [h.a, h.b]);
      const grosor = t.tipo === "interior" ? 0.12 : t.tipo === "exterior" ? 0.2 : 0.18;
      const mm = t.tipo === "lote" ? M.lote() : t.tipo === "exterior" ? M.paredExt() : M.pared();
      const alto = t.tipo === "lote" ? H_LOTE : H;
      const cuarto = t.ids.find((i) => i >= 0 && clase(i) === "cuarto");
      const conVentana = t.tipo === "exterior" && cuarto != null && !/Baño|Almacén|Mangueras|Garaje|Lavandería/.test(CUARTOS_GEO[cuarto]!.nombre);
      for (const [a, b] of cortar(t.a, t.b, hs)) {
        const lar = b - a;
        if (conVentana && lar >= 1.7) { const vw = Math.min(2.2, lar - 0.9), c = (a + b) / 2; muro(contenido, t, a, c - vw / 2, 0, alto, grosor, mm); ventana(contenido, t, c - vw / 2, c + vw / 2, grosor, mm); muro(contenido, t, c + vw / 2, b, 0, alto, grosor, mm); }
        else muro(contenido, t, a, b, 0, alto, grosor, mm);
        if (t.tipo === "lote") { // pilares azules y alambre arriba, como el muro de verdad
          for (let u = a + 0.15; u <= b - 0.1; u += 2.4) { const [x, z] = enMuro(t, u); bloque(contenido, 0.3, alto + 0.08, 0.3, M.azul(), x, 0, z); bloque(contenido, 0.02, 0.45, 0.02, M.negro(), x, alto + 0.08, z); }
          for (const y of [alto + 0.25, alto + 0.42]) { const [x, z] = enMuro(t, (a + b) / 2); bloque(contenido, t.dir === "h" ? lar : 0.01, 0.008, t.dir === "h" ? 0.01 : lar, M.negro(), x, y, z); }
        }
      }
    }
    for (const h of huecos) {
      if (!edificio && h.sala !== idx) continue;
      if (h.sala < 0) { reja(contenido, h); continue; }
      const p = h.p as Puerta; if (!p.abierta) puertaHoja(contenido, h, rects[h.sala]);
    }

    if (edificio) {
      // fachada a la calle: logo de ASTRA y mural, como en la foto
      const pared = new THREE.Mesh(geo("plano", () => new THREE.PlaneGeometry(1, 1)), new THREE.MeshStandardMaterial({ map: TEX.logo(), transparent: true, roughness: 0.5 }));
      pared.scale.set(1.6, 1.6, 1); pared.position.set(wx((60 / 100) * W) + 0.2, 0.95, D / 2 + 0.11); contenido.add(pared);
      const mural = new THREE.Mesh(geo("plano", () => new THREE.PlaneGeometry(1, 1)), new THREE.MeshStandardMaterial({ map: TEX.mural(), roughness: 0.6 }));
      mural.scale.set(2.4, 1.2, 1); mural.position.set(wx((43 / 100) * W), 1.0, D / 2 + 0.11); contenido.add(mural);
      // jardín
      const geoDe = (n: string) => rects[CUARTOS_GEO.findIndex((g) => g.nombre === n)]!;
      const pl = geoDe("Patio con plantas");
      for (let z = pl.z0 + 0.8; z < pl.z1 - 0.6; z += 1.6) { cantero(contenido, wx(pl.x0 + 0.6), wz(z), 0.8, 1.2, r); arbusto(contenido, wx(pl.x1 - 0.5), wz(z + 0.4), 1.1, r); }
      for (let z = pl.z0 + 0.5; z < pl.z1; z += 0.7) { const pd = bloque(contenido, 0.55, 0.03, 0.4, mat("#cfc7b6", { r: 0.8 }), wx((pl.x0 + pl.x1) / 2 + Math.sin(z) * 0.3), 0.01, wz(z)); pd.rotation.y = r() * 0.4; }
      arbol(contenido, wx(pl.x0 + 1.4), wz(pl.z0 + 2.2), 1.2, r); arbol(contenido, wx(pl.x0 + 1.2), wz(pl.z1 - 2.5), 1.0, r);
      const gr = geoDe("Patio grande");
      // camino de piedra desde el portón a la entrada
      const ent = rects[CUARTOS_GEO.findIndex((g) => g.nombre === "Entrada")]!;
      const ex = (ent.x0 + ent.x1) / 2 - 0.2;
      bloque(contenido, 1.8, 0.03, gr.z1 - gr.z0, matPiso("camino", TEX.adoquin(), 1.4, 1.8, gr.z1 - gr.z0), wx(ex), 0, wz((gr.z0 + gr.z1) / 2));
      bloque(contenido, 1.4, 0.03, gr.z1 - gr.z0 - 1, matPiso("camino2", TEX.adoquin(), 1.4, 1.4, gr.z1 - gr.z0 - 1), wx(((PORTONES[1]!.desde + PORTONES[1]!.hasta) / 200) * W), 0, wz((gr.z0 + gr.z1) / 2 + 0.5));
      pino(contenido, wx(gr.x0 + 2.2), wz(gr.z1 - 2.2), 1.5); pino(contenido, wx(gr.x0 + 5), wz(gr.z1 - 1.6), 1.15);
      arbol(contenido, wx(gr.x0 + 9.5), wz(gr.z0 + 2.4), 1.35, r); arbol(contenido, wx(gr.x1 - 2.2), wz(gr.z1 - 2), 1.2, r);
      for (let x = gr.x0 + 1; x < gr.x1 - 1; x += 1.4) if (Math.abs(x - ex) > 1.6 && Math.abs(x - ((PORTONES[1]!.desde + PORTONES[1]!.hasta) / 200) * W) > 1.4) arbusto(contenido, wx(x), wz(gr.z1 - 0.5), 0.9, r);
      cantero(contenido, wx(ex - 2), wz(gr.z0 + 1.1), 1.6, 0.7, r); cantero(contenido, wx(ex + 2.1), wz(gr.z0 + 1.1), 1.6, 0.7, r);
      cohete(contenido, wx(gr.x0 + 13.5), wz(gr.z0 + 3.6));
      banca(contenido, wx(gr.x0 + 9.5), wz(gr.z0 + 4.4), Math.PI); banca(contenido, wx(ex + 3.2), wz(gr.z0 + 4.2), -Math.PI / 2);
      const pc = rects[CUARTOS_GEO.findIndex((g, i) => g.nombre === "Patio" && i > 0 && rects[i]!.x0 > 5)]!;
      for (let k = 0; k < 4; k++) maceta(contenido, wx(pc.x0 + 0.5 + k * 0.9), 0.0, wz(pc.z1 - 0.4), 1.2, r);
      // etiquetas de espacios sin inventario
      CUARTOS_GEO.forEach((g, i) => {
        if (g.letra || /Pasillo|Baño|Entrada|Almacén|Lavandería/.test(g.nombre) || (g.nombre === "Patio" && rects[i]!.x1 - rects[i]!.x0 < 8)) return;
        const rc = rects[i]!; etiqueta(esc(g.nombre), "v3d-zona", new THREE.Vector3(wx((rc.x0 + rc.x1) / 2), 0.3, wz((rc.z0 + rc.z1) / 2)));
      });
      etiqueta("Entrada principal", "v3d-zona", new THREE.Vector3(wx((PORTONES[0]!.desde + PORTONES[0]!.hasta) / 200 * W), 2.3, D / 2 + 0.3));
    }

    // muebles
    const porCuarto = new Map<string, MuebleDatos[]>();
    for (const md of datos.muebles) (porCuarto.get(md.m.ambiente) ?? porCuarto.set(md.m.ambiente, []).get(md.m.ambiente)!).push(md);
    CUARTOS_GEO.forEach((g, i) => {
      if (!edificio && i !== idx) return;
      const rc = rects[i]!; const lista = g.letra ? porCuarto.get(g.letra) ?? [] : [];
      if (!lista.length && (g.sinInventario || g.letra)) { if (!g.patio) decorar(contenido, g, rc, azar(g.nombre + i)); }
      const L: Lugar = { rect: rc, alto0: PISO, letra: g.letra, mesas: lista.filter((x) => x.m.tipo === "mesa").map((x) => x.m), ar: g.ar };
      if (g.letra && lista.length) { // una planta en una esquina que no tenga muebles
        const ocupado = lista.map((x) => x.m);
        const esquinas: [number, number][] = [[4, 4], [96, 4], [4, 96], [96, 96]];
        const libre = esquinas.find(([ex, ey]) => !ocupado.some((m) => ex >= m.x - 6 && ex <= m.x + m.ancho + 6 && ey >= m.y - 6 && ey <= m.y + m.fondo + 6) && !(g.puertas ?? []).some((pu) => (pu.lado === "n" && ey < 20 && Math.abs(pu.t * 100 - ex) < 20) || (pu.lado === "s" && ey > 80 && Math.abs(pu.t * 100 - ex) < 20) || (pu.lado === "o" && ex < 20 && Math.abs(pu.t * 100 - ey) < 20) || (pu.lado === "e" && ex > 80 && Math.abs(pu.t * 100 - ey) < 20)));
        if (libre) { const off = 0.35; const px = libre[0] < 50 ? rc.x0 + off : rc.x1 - off, pz = libre[1] < 50 ? rc.z0 + off : rc.z1 - off; maceta(contenido, wx(px), PISO, wz(pz), 1.7, azar(g.letra + "planta"), g.letra === "G" ? "lengua" : "redonda"); }
      }
      for (const md of lista) {
        const obj = construirMueble(md, L, true);
        if (edificio) { obj.userData.letra = g.letra; clicables.push(obj); }
        else if (md.m.tipo !== "silla") { obj.userData.mueble = md.m.id; clicables.push(obj); }
        contenido.add(obj);
        if (!edificio && md.m.tipo !== "silla") {
          const caja = new THREE.Box3().setFromObject(obj); const top = new THREE.Vector3((caja.min.x + caja.max.x) / 2, caja.max.y + 0.25, (caja.min.z + caja.max.z) / 2);
          const n = md.m.tipo === "mesa" ? md.cajas.length : md.unidades;
          const txt = md.m.codigo ?? md.m.nombre ?? "";
          if (txt && md.m.tipo !== "tv") etiqueta(`<b>${esc(txt)}</b>${n ? `<i>${n}</i>` : ""}`, `v3d-mueble${md.alerta ? " alerta" : ""}`, top, () => ev.onMueble?.(md.m.id), md.m.id);
          if (md.alerta) { const ani = new THREE.Mesh(geo("aro", () => new THREE.RingGeometry(0.45, 0.55, 40)), new THREE.MeshBasicMaterial({ color: "#e0115f", transparent: true, opacity: 0.7, side: THREE.DoubleSide })); ani.rotation.x = -Math.PI / 2; const s = Math.max(caja.max.x - caja.min.x, caja.max.z - caja.min.z); ani.scale.set(s, s, 1); ani.position.set(top.x, PISO + 0.01, top.z); ani.userData.pulso = s; contenido.add(ani); }
        }
      }
      if (edificio && g.letra && !g.sinInventario) {
        const res = datos.resumen[g.letra];
        const html = `<b class="v3d-letra">${esc(g.letra)}</b><span><strong>${esc(g.nombre)}</strong><small>${res ? `${res.unidades} cosas` : ""}</small></span>${res && res.alertas ? `<i class="v3d-alerta">${res.alertas}</i>` : ""}`;
        etiqueta(html, "v3d-cuarto", new THREE.Vector3(wx((rc.x0 + rc.x1) / 2), H + 0.15, wz((rc.z0 + rc.z1) / 2)), () => ev.onCuarto?.(g.letra), g.letra);
      }
    });

    if (!edificio && idx >= 0 && !(porCuarto.get(datos.letra ?? "")?.length)) etiqueta("Todavía no hay muebles cargados en este cuarto", "v3d-zona", new THREE.Vector3(wx((rects[idx]!.x0 + rects[idx]!.x1) / 2), 0.5, wz((rects[idx]!.z0 + rects[idx]!.z1) / 2)));

    contenido.traverse((o) => { if (o instanceof THREE.Mesh) { const tr = (o.material as THREE.Material).transparent; o.castShadow = !tr; o.receiveShadow = true; } });

    // encuadre
    if (edificio) { centro = new THREE.Vector3(0, 0, 1.5); radio = Math.hypot(W, D) / 2 + 2; }
    else if (idx >= 0) { const rc = rects[idx]!; centro = new THREE.Vector3(wx((rc.x0 + rc.x1) / 2), 0.4, wz((rc.z0 + rc.z1) / 2)); radio = Math.hypot(rc.x1 - rc.x0, rc.z1 - rc.z0) / 2 + 0.6; }
    sol.position.set(centro.x - radio * 0.9, radio * 1.8 + 6, centro.z + radio * 1.2); sol.target.position.copy(centro);
    Object.assign(sol.shadow.camera, { left: -radio * 1.3, right: radio * 1.3, top: radio * 1.3, bottom: -radio * 1.3 }); sol.shadow.camera.updateProjectionMatrix();
    seleccionar(datos.selId ?? null);
  }

  function encuadrar(arriba = false) {
    const asp = Math.max(0.5, cont.clientWidth / Math.max(1, cont.clientHeight));
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = (radio / t) * (datos.modo === "edificio" ? Math.max(0.6, 0.8 / asp) : Math.max(0.8, 0.95 / asp));
    const dir = arriba ? new THREE.Vector3(0, 1, 0.02) : datos.modo === "edificio" ? new THREE.Vector3(0.38, 0.78, 0.82) : new THREE.Vector3(0.55, 0.95, 0.8);
    camera.position.copy(centro).addScaledVector(dir.normalize(), dist);
    controls.target.copy(centro); controls.minDistance = radio * 0.35; controls.maxDistance = dist * 2.2; controls.update();
    const f = scene.fog as THREE.Fog; f.near = dist * 1.3; f.far = dist * 3.2;
  }

  function seleccionar(id: string | null) {
    if (marcoSel) { contenido.remove(marcoSel); marcoSel = null; }
    etqs.forEach((el, k) => el.classList.toggle("sel", k === id));
    if (!id) return;
    const o = clicables.find((c) => c.userData.mueble === id); if (!o) return;
    marcoSel = new THREE.Box3Helper(new THREE.Box3().setFromObject(o).expandByScalar(0.04), new THREE.Color("#2f6bff")); contenido.add(marcoSel);
  }

  // interacción
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  function tocar(e: PointerEvent): THREE.Object3D | null {
    const b = renderer.domElement.getBoundingClientRect();
    ptr.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    for (const h of ray.intersectObjects(clicables, true)) { let o: THREE.Object3D | null = h.object; while (o) { if (o.userData.letra || o.userData.mueble) return o; o = o.parent; } }
    return null;
  }
  let encima: string | null = null;
  function marcarEncima(o: THREE.Object3D | null) {
    const id: string | null = o ? (o.userData.letra ?? o.userData.mueble) : null;
    if (id === encima) return; encima = id;
    renderer.domElement.style.cursor = id ? "pointer" : "";
    resaltes.forEach((m, l) => { (m.material as THREE.MeshBasicMaterial).opacity = l === id ? 0.22 : 0; });
    etqs.forEach((el, k) => el.classList.toggle("activo", k === id));
    if (marco) { contenido.remove(marco); marco = null; }
    if (o && o.userData.mueble) { marco = new THREE.Box3Helper(new THREE.Box3().setFromObject(o).expandByScalar(0.03), new THREE.Color("#f2b632")); contenido.add(marco); }
  }
  let abajo: { x: number; y: number } | null = null;
  const pDown = (e: PointerEvent) => { abajo = { x: e.clientX, y: e.clientY }; };
  const pUp = (e: PointerEvent) => {
    if (!abajo || Math.hypot(e.clientX - abajo.x, e.clientY - abajo.y) > 6) { abajo = null; return; }
    abajo = null; const o = tocar(e); if (!o) return;
    if (o.userData.letra) ev.onCuarto?.(o.userData.letra); else if (o.userData.mueble) ev.onMueble?.(o.userData.mueble);
  };
  let pend = false;
  const pMove = (e: PointerEvent) => { if (e.buttons || pend || e.pointerType === "touch") return; pend = true; requestAnimationFrame(() => { pend = false; marcarEncima(tocar(e)); }); };
  const pLeave = () => marcarEncima(null);
  renderer.domElement.addEventListener("pointerdown", pDown); renderer.domElement.addEventListener("pointerup", pUp);
  renderer.domElement.addEventListener("pointermove", pMove); renderer.domElement.addEventListener("pointerleave", pLeave);

  let medido = false;
  function medir() {
    const w = cont.clientWidth, h = cont.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h); etiquetas.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
    if (!medido) { medido = true; encuadrar(); } // la primera vez que se ve de verdad (antes pudo estar oculto)
  }
  const ro = new ResizeObserver(medir); ro.observe(cont);

  let vivo = true; const reloj = new THREE.Clock();
  function cuadro() {
    if (!vivo) return; requestAnimationFrame(cuadro);
    const t = reloj.getElapsedTime();
    controls.update();
    for (const o of contenido.children) if (o.userData.pulso) { const s = o.userData.pulso * (1 + Math.sin(t * 4) * 0.08); o.scale.set(s, s, 1); ((o as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.45 + Math.sin(t * 4) * 0.25; }
    renderer.render(scene, camera); etiquetas.render(scene, camera);
  }

  medir();
  clave = `${datos.modo}|${datos.letra ?? ""}`; construir(); medir(); if (medido) encuadrar(); cuadro();

  return {
    actualizar(d) {
      const nueva = `${d.modo}|${d.letra ?? ""}`; datos = d;
      const sel = encima; construir(); encima = null; if (sel) marcarEncima(null);
      if (nueva !== clave) { clave = nueva; encuadrar(); }
    },
    vista(v) { controls.autoRotate = false; encuadrar(v === "arriba"); },
    girar(si) { controls.autoRotate = si; },
    destruir() {
      vivo = false; ro.disconnect(); controls.dispose();
      renderer.domElement.removeEventListener("pointerdown", pDown); renderer.domElement.removeEventListener("pointerup", pUp);
      renderer.domElement.removeEventListener("pointermove", pMove); renderer.domElement.removeEventListener("pointerleave", pLeave);
      contenido.traverse((o) => { if (o instanceof CSS2DObject) o.element.remove(); });
      scene.environment?.dispose(); pmrem.dispose(); renderer.dispose(); renderer.forceContextLoss();
      renderer.domElement.remove(); etiquetas.domElement.remove();
    },
  };
}
