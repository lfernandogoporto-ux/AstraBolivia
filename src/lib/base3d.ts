// Piezas comunes del 3D: medidas, materiales, texturas dibujadas y vegetación.
import * as THREE from "three";

// ---------- medidas (metros) ----------
export const S = 0.2;                    // tamaño de la grilla
export const COLS = 140, ROWS = 103;
export const W = COLS * S, D = ROWS * S; // terreno: 28 m × 20,6 m
export const H = 1.5;                    // alto de las paredes cortadas (como maqueta)
export const H_LOTE = 1.9;               // alto del muro de la calle
export const PISO = 0.08;                // los cuartos están un poco más altos que el patio

export type Rect = { x0: number; z0: number; x1: number; z1: number };
export const wx = (x: number) => x - W / 2, wz = (z: number) => z - D / 2;

// ---------- utilidades ----------
export function azar(semilla: string) {
  let h = 1779033703 ^ semilla.length;
  for (let i = 0; i < semilla.length; i++) { h = Math.imul(h ^ semilla.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}

export const CAJA = new THREE.BoxGeometry(1, 1, 1);
export const geos = new Map<string, THREE.BufferGeometry>();
export function geo<T extends THREE.BufferGeometry>(clave: string, crear: () => T): T {
  let g = geos.get(clave); if (!g) { g = crear(); geos.set(clave, g); } return g as T;
}
export const mats = new Map<string, THREE.Material>();
export function mat(color: string, o: { r?: number; m?: number; op?: number; em?: string; map?: THREE.Texture; clave?: string } = {}) {
  const k = o.clave ?? `${color}|${o.r ?? 0.8}|${o.m ?? 0}|${o.op ?? 1}|${o.em ?? ""}`;
  let x = mats.get(k);
  if (!x) {
    x = new THREE.MeshStandardMaterial({ color, roughness: o.r ?? 0.8, metalness: o.m ?? 0, transparent: (o.op ?? 1) < 1, opacity: o.op ?? 1, emissive: o.em ? new THREE.Color(o.em) : undefined, emissiveIntensity: o.em ? 0.9 : 0, map: o.map ?? null });
    mats.set(k, x);
  }
  return x;
}

/** Caja de w×h×d apoyada en y (abajo), centrada en x,z. */
export function bloque(p: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0) {
  const me = new THREE.Mesh(CAJA, m); me.scale.set(Math.max(w, 0.001), Math.max(h, 0.001), Math.max(d, 0.001)); me.position.set(x, y + h / 2, z); p.add(me); return me;
}
export function cilindro(p: THREE.Object3D, rArr: number, rAb: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, lados = 16) {
  const me = new THREE.Mesh(geo(`c${rArr}|${rAb}|${h}|${lados}`, () => new THREE.CylinderGeometry(rArr, rAb, h, lados)), m); me.position.set(x, y + h / 2, z); p.add(me); return me;
}
export function bola(p: THREE.Object3D, r: number, m: THREE.Material, x = 0, y = 0, z = 0, det = 1) {
  const me = new THREE.Mesh(geo(`i${det}`, () => new THREE.IcosahedronGeometry(1, det)), m); me.scale.setScalar(r); me.position.set(x, y, z); p.add(me); return me;
}

// ---------- texturas dibujadas a mano (canvas) ----------
export const texs = new Map<string, THREE.CanvasTexture>();
export function lienzo(clave: string, w: number, h: number, dibujar: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
  let t = texs.get(clave);
  if (!t) {
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    dibujar(cv.getContext("2d")!, w, h);
    t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    texs.set(clave, t);
  }
  return t;
}
export const hsl = (h: number, s: number, l: number) => `hsl(${h},${s}%,${l}%)`;

export const TEX = {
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
  perforado: () => lienzo("perforado", 256, 256, (c, w, h) => {
    c.fillStyle = "#e3d2b0"; c.fillRect(0, 0, w, h); const r = azar("perf");
    for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(120,90,50,${r() * 0.08})`; c.fillRect(r() * w, r() * h, 6, 1); }
    c.fillStyle = "rgba(70,50,25,.55)"; for (let y = 8; y < h; y += 16) for (let x = 8; x < w; x += 16) { c.beginPath(); c.arc(x, y, 2.2, 0, 7); c.fill(); }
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

export function texPiso(t: THREE.CanvasTexture, metros: number, w: number, d: number) {
  const c = t.clone(); c.needsUpdate = true; c.repeat.set(w / metros, d / metros); return c;
}
export const matPiso = (clave: string, t: THREE.CanvasTexture, metros: number, w: number, d: number, r = 0.85) => mat("#ffffff", { clave: `piso-${clave}-${w.toFixed(1)}-${d.toFixed(1)}`, map: texPiso(t, metros, w, d), r });


// ---------- materiales de la casa ----------
export const M = {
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
export const COLORES_CAJA = ["#2f6bff", "#e0115f", "#f2b632", "#1f9d6b", "#7a5af8", "#ff7a2f", "#14a3c7"];

// ---------- vegetación y detalles del patio ----------
export function arbol(p: THREE.Object3D, x: number, z: number, s: number, r: () => number) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = r() * 6;
  cilindro(g, 0.07 * s, 0.11 * s, 1.4 * s, M.tronco(), 0, 0, 0, 7);
  for (let k = 0; k < 4; k++) { const b = bola(g, (0.55 + r() * 0.35) * s, M.hoja(k), (r() - 0.5) * 0.7 * s, (1.6 + r() * 0.6) * s, (r() - 0.5) * 0.7 * s, 1); b.scale.y *= 0.85; }
  p.add(g);
}
export function pino(p: THREE.Object3D, x: number, z: number, s: number) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  cilindro(g, 0.08 * s, 0.12 * s, 0.8 * s, M.tronco(), 0, 0, 0, 7);
  for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(geo("cono", () => new THREE.ConeGeometry(1, 1, 9)), mat(k % 2 ? "#2d5e33" : "#356b38", { r: 0.85 })); const rr = (1.0 - k * 0.2) * s; m.scale.set(rr, 1.3 * s, rr); m.position.y = (0.9 + k * 0.75) * s + 0.65 * s; g.add(m); }
  p.add(g);
}
export function arbusto(p: THREE.Object3D, x: number, z: number, s: number, r: () => number) {
  for (let k = 0; k < 3; k++) { const b = bola(p, (0.22 + r() * 0.14) * s, M.hoja(k + 1), x + (r() - 0.5) * 0.35 * s, 0.18 * s, z + (r() - 0.5) * 0.35 * s, 1); b.scale.y *= 0.75; }
}
export const FLOR = ["#e0115f", "#f7c548", "#ff7a59", "#b46cf0", "#ffffff", "#ff4f81"];
export function cantero(p: THREE.Object3D, x: number, z: number, w: number, d: number, r: () => number) {
  bloque(p, w + 0.1, 0.16, d + 0.1, mat("#9c8f7d", { r: 0.8 }), x, 0, z);
  bloque(p, w, 0.18, d, mat("#ffffff", { clave: "tierra", map: TEX.tierra(), r: 1 }), x, 0, z);
  const n = Math.round(w * d * 26);
  for (let k = 0; k < n; k++) {
    const fx = x + (r() - 0.5) * (w - 0.1), fz = z + (r() - 0.5) * (d - 0.1);
    const b = bola(p, 0.07 + r() * 0.05, M.hoja(k), fx, 0.24, fz, 0); b.scale.y *= 0.8;
    if (r() < 0.75) bola(p, 0.035 + r() * 0.02, mat(FLOR[k % FLOR.length]!, { r: 0.6 }), fx + (r() - 0.5) * 0.05, 0.31 + r() * 0.04, fz + (r() - 0.5) * 0.05, 0);
  }
}
export function maceta(p: THREE.Object3D, x: number, y: number, z: number, s: number, r: () => number, tipo: "lengua" | "redonda" = "redonda") {
  cilindro(p, 0.13 * s, 0.09 * s, 0.26 * s, mat(r() < 0.5 ? "#c46a3c" : "#f2efe8", { r: 0.7 }), x, y, z, 12);
  if (tipo === "lengua") {
    for (let k = 0; k < 7; k++) { const h = new THREE.Mesh(geo("cono4", () => new THREE.ConeGeometry(0.035, 1, 4)), M.hoja(k)); h.scale.y = (0.45 + r() * 0.35) * s; h.position.set(x + (r() - 0.5) * 0.12 * s, y + 0.26 * s + h.scale.y / 2, z + (r() - 0.5) * 0.12 * s); h.rotation.set((r() - 0.5) * 0.4, 0, (r() - 0.5) * 0.4); p.add(h); }
  } else for (let k = 0; k < 3; k++) bola(p, (0.12 + r() * 0.06) * s, M.hoja(k), x + (r() - 0.5) * 0.12 * s, y + 0.36 * s + k * 0.05, z + (r() - 0.5) * 0.12 * s, 1);
}
export function banca(p: THREE.Object3D, x: number, z: number, rot: number) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
  for (const dx of [-0.6, 0.6]) bloque(g, 0.06, 0.42, 0.4, M.negro(), dx, 0, 0);
  for (let k = 0; k < 4; k++) bloque(g, 1.4, 0.04, 0.09, M.maderaOsc(), 0, 0.42, -0.15 + k * 0.1);
  for (let k = 0; k < 2; k++) bloque(g, 1.4, 0.09, 0.03, M.maderaOsc(), 0, 0.55 + k * 0.13, -0.22);
  p.add(g);
}
export function cohete(p: THREE.Object3D, x: number, z: number) { // maqueta de cohete del Rocket Lab
  const g = new THREE.Group(); g.position.set(x, 0, z);
  cilindro(g, 0.7, 0.8, 0.12, mat("#8b93a6", { r: 0.6 }), 0, 0, 0, 20);
  for (const a of [0, 2.1, 4.2]) bloque(g, 0.05, 1.1, 0.05, M.metal(), Math.cos(a) * 0.5, 0.12, Math.sin(a) * 0.5);
  cilindro(g, 0.16, 0.16, 1.7, M.blanco(), 0, 0.35, 0, 20);
  cilindro(g, 0.165, 0.165, 0.1, mat("#1d3a8a", { r: 0.5 }), 0, 1.15, 0, 20);
  const punta = new THREE.Mesh(geo("punta", () => new THREE.ConeGeometry(0.16, 0.5, 20)), mat("#e0115f", { r: 0.4 })); punta.position.y = 2.3; g.add(punta);
  for (const a of [0, 2.1, 4.2]) { const al = bloque(g, 0.02, 0.4, 0.28, mat("#e0115f", { r: 0.4 }), Math.cos(a) * 0.2, 0.35, Math.sin(a) * 0.2); al.rotation.y = -a; }
  p.add(g);
}
export function auto(p: THREE.Object3D, x: number, z: number, rot: number) {
  const g = new THREE.Group(); g.position.set(x, PISO, z); g.rotation.y = rot;
  const pint = mat("#e9edf4", { r: 0.25, m: 0.5 });
  bloque(g, 1.75, 0.55, 4.1, pint, 0, 0.28, 0);
  bloque(g, 1.55, 0.45, 2.1, pint, 0, 0.83, -0.2);
  bloque(g, 1.5, 0.38, 2.0, mat("#1b2433", { r: 0.1, m: 0.3, op: 0.85 }), 0, 0.86, -0.2);
  for (const [dx, dz] of [[-0.8, 1.3], [0.8, 1.3], [-0.8, -1.3], [0.8, -1.3]]) { const r = new THREE.Mesh(geo("rueda", () => new THREE.CylinderGeometry(0.33, 0.33, 0.24, 18)), M.negro()); r.rotation.z = Math.PI / 2; r.position.set(dx!, 0.33, dz!); g.add(r); }
  for (const dx of [-0.6, 0.6]) bloque(g, 0.3, 0.1, 0.02, mat("#fff6c9", { em: "#fff3b0" }), dx, 0.55, 2.06);
  p.add(g);
}

