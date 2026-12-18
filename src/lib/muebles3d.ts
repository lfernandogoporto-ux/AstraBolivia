// Muebles y objetos en 3D: estantes, repisas flotantes, gabinetes, tablero de herramientas,
// mesas, sillas, pantallas y los objetos que guardan (según el nombre del producto).
import * as THREE from "three";
import { anguloSilla, type CuartoGeo } from "./plano";
import type { Caja, Mueble } from "./tipos";
import { COLORES_CAJA, H, M, PISO, TEX, auto, azar, bloque, bola, cilindro, geo, maceta, mat, wx, wz, type Rect } from "./base3d";

export interface Item { producto: string; nombre: string; cant: number; nivel: number; pos: number }
export interface MuebleDatos { m: Mueble; unidades: number; items: Item[]; alerta: boolean; cajas: Caja[]; activos: { x: number; y: number; nombre: string }[] }
export interface Lugar { rect: Rect; alto0: number; letra: string; mesas: Mueble[]; sillas: Mueble[]; tvs: Mueble[]; muebles: Mueble[]; ar: number }

const vidrio = () => mat("#cfe9ff", { r: 0.05, m: 0.1, op: 0.35 });
const liquido = (c: string) => mat(c, { r: 0.2, op: 0.75 });

/** Marca un objeto para las animaciones y las etiquetas al seleccionar. */
/** Lado de una caja en metros según su tamaño (S, M, L o el nombre largo). */
const lado = (c: Caja, s = 0.2, m = 0.3, l = 0.42) => (/^(l|g)/i.test(c.tamano ?? "") ? l : /^(s|c|p)/i.test(c.tamano ?? "") ? s : m);
function marcar(o: THREE.Object3D, clave: string, texto: string) { o.userData.anim = clave; o.userData.etq = texto; return o; }

// ---------- objetos (modelos simples pero reconocibles) ----------
type Modelo = (p: THREE.Object3D, hMax: number, r: () => number, nombre: string, cant: number) => number; // devuelve el ancho que ocupa

const caja = (color: string, w: number, h: number, d: number): Modelo => (p, hMax) => { const hh = Math.min(h, hMax); bloque(p, w, hh, d, mat(color, { r: 0.7 }), w / 2, 0, 0); return w; };

const MODELOS: [RegExp, Modelo][] = [
  [/impresora/i, (p, hMax, _r, n) => { // impresora 3D
    const s = Math.min(1, hMax / 0.5), w = 0.42 * s, h = 0.48 * s, d = 0.42 * s, g = new THREE.Group(); g.position.x = w / 2; p.add(g);
    if (/bambu|cerrada|x1|p1s|h2/i.test(n)) {
      bloque(g, w, h, d, mat("#2a2d34", { r: 0.4 }), 0, 0, 0);
      bloque(g, w * 0.86, h * 0.78, 0.01, vidrio(), 0, h * 0.12, d / 2 + 0.003);
      bloque(g, w * 0.5, 0.03 * s, 0.01, mat("#59d68f", { em: "#2bd16f" }), 0, h * 0.04, d / 2 + 0.006);
      bloque(g, w * 0.6, 0.01, d * 0.6, mat("#e0115f", { r: 0.5 }), 0, h * 0.3, 0);
    } else {
      bloque(g, w, 0.05 * s, d, mat("#1f2229", { r: 0.5 }), 0, 0, 0);
      bloque(g, w * 0.8, 0.012, d * 0.8, mat("#3b3f48", { r: 0.3, m: 0.5 }), 0, 0.09 * s, 0);
      for (const sx of [-1, 1]) bloque(g, 0.025 * s, h, 0.03 * s, M.negro(), sx * w * 0.45, 0.05 * s, -d * 0.1);
      bloque(g, w * 0.95, 0.03 * s, 0.04 * s, M.negro(), 0, h * 0.7, -d * 0.1);
      bloque(g, 0.06 * s, 0.06 * s, 0.05 * s, mat("#2f6bff", { r: 0.4 }), 0, h * 0.62, -d * 0.02);
      const rollo = new THREE.Mesh(geo("rollo", () => new THREE.CylinderGeometry(0.08, 0.08, 0.06, 20)), mat("#f2b632", { r: 0.5 })); rollo.rotation.z = Math.PI / 2; rollo.scale.setScalar(s); rollo.position.set(w * 0.52, h * 0.85, -d * 0.1); g.add(rollo);
    }
    return w + 0.02;
  }],
  [/telescop/i, (p, hMax, _r, n) => {
    const s = Math.min(1, hMax / 0.45), g = new THREE.Group(); p.add(g);
    if (/reflector|mesa|dobson/i.test(n)) { // telescopio de mesa (tubo gordo sobre base)
      g.position.x = 0.18 * s; bloque(g, 0.26 * s, 0.08 * s, 0.26 * s, M.maderaOsc(), 0, 0, 0);
      const t = cilindro(g, 0.08 * s, 0.08 * s, 0.4 * s, mat("#1d3a8a", { r: 0.35, m: 0.3 }), 0, 0.06 * s, 0, 20); t.rotation.z = 0.7; t.position.y = 0.24 * s;
      return 0.38 * s;
    }
    g.position.x = 0.22 * s; // refractor con trípode
    for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2, pata = bloque(g, 0.015, 0.34 * s, 0.015, M.negro(), 0, 0, 0); pata.position.set(Math.cos(a) * 0.08 * s, 0.17 * s, Math.sin(a) * 0.08 * s); pata.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); }
    const tubo = cilindro(g, 0.035 * s, 0.035 * s, 0.42 * s, M.blanco(), 0, 0, 0, 16); tubo.rotation.z = 1.05; tubo.position.y = 0.36 * s;
    cilindro(g, 0.042 * s, 0.042 * s, 0.05 * s, M.negro(), 0, 0, 0, 16).position.set(-0.17 * s, 0.46 * s, 0);
    return 0.42 * s;
  }],
  [/mult[ií]metro|calibre|pie de rey/i, (p) => { bloque(p, 0.08, 0.15, 0.04, mat("#f2b632", { r: 0.5 }), 0.04, 0, 0); bloque(p, 0.055, 0.04, 0.005, mat("#9fe3b5", { em: "#4fd18b" }), 0.04, 0.09, 0.022); return 0.1; }],
  [/osciloscop|fuente|generador|analizador/i, (p) => { bloque(p, 0.3, 0.16, 0.22, mat("#d9dde6", { r: 0.4 }), 0.15, 0, 0); bloque(p, 0.14, 0.09, 0.005, mat("#0b1f4b", { em: "#2f6bff" }), 0.1, 0.04, 0.113); return 0.32; }],
  [/caut[ií]n|soldad|estaci[oó]n/i, (p) => { bloque(p, 0.12, 0.07, 0.1, mat("#c0392b", { r: 0.5 }), 0.06, 0, 0); const l = cilindro(p, 0.008, 0.012, 0.18, M.negro(), 0.08, 0.07, 0, 8); l.rotation.z = 0.5; return 0.14; }],
  [/cable|jumper|dupont|extensi/i, (p, _h, r) => { for (let k = 0; k < 2; k++) { const t = new THREE.Mesh(geo("rollo-cable", () => new THREE.TorusGeometry(0.06, 0.015, 8, 20)), mat(COLORES_CAJA[Math.floor(r() * 7)]!, { r: 0.5 })); t.rotation.x = Math.PI / 2; t.position.set(0.07, 0.015 + k * 0.03, 0); p.add(t); } return 0.15; }],
  [/hoja|papel|cartulina|cuaderno|block|sobre/i, (p, hMax, _r, n, cant) => { const col = /color|crepe|cartulina de c/i.test(n) ? ["#ff7a59", "#f7c548", "#7ad1ff", "#9b7af8"] : /rojo/i.test(n) ? ["#e5484d"] : /amarill/i.test(n) ? ["#f7c548"] : /azul/i.test(n) ? ["#3b82f6"] : ["#fbfbf8", "#f1f1ec"]; const h = Math.min(hMax * 0.8, 0.02 + cant * 0.006); for (let k = 0; k < Math.max(1, Math.round(h / 0.012)); k++) bloque(p, 0.22, 0.012, 0.3, mat(col[k % col.length]!, { r: 0.9 }), 0.11, k * 0.012, 0); return 0.24; }],
  [/t[eé]mpera|acrilex|pintura|tinta|purpurina|lentejuela|escarcha/i, (p, _h, r) => { for (let k = 0; k < 3; k++) { cilindro(p, 0.03, 0.03, 0.07, mat(["#e5484d", "#f7c548", "#3b82f6", "#1f9d6b", "#ffffff", "#9b7af8", "#d9b44a"][Math.floor(r() * 7)]!, { r: 0.4 }), 0.035 + k * 0.07, 0, 0, 12); cilindro(p, 0.032, 0.032, 0.015, M.negro(), 0.035 + k * 0.07, 0.07, 0, 12); } return 0.21; }],
  [/tornill|clavo|tuerca|perno|arandela|grapa/i, (p) => { bloque(p, 0.14, 0.05, 0.1, mat("#e8eef7", { r: 0.2, op: 0.7 }), 0.07, 0, 0); for (let k = 0; k < 6; k++) bloque(p, 0.012, 0.012, 0.012, M.metal(), 0.03 + (k % 3) * 0.04, 0.02, -0.02 + Math.floor(k / 3) * 0.04); return 0.16; }],
  [/malet[ií]n|maleta|estuche|caja de herramientas|toolbox/i, (p) => { bloque(p, 0.36, 0.16, 0.2, mat("#c0392b", { r: 0.45 }), 0.18, 0, 0); bloque(p, 0.14, 0.03, 0.03, M.negro(), 0.18, 0.16, 0); return 0.38; }],
  [/destornill|alicate|llave|martillo|cinta m|flex[oó]metro|serrucho|form[oó]n|tijera/i, (p) => { cilindro(p, 0.05, 0.045, 0.1, mat("#3a3f4a", { r: 0.6 }), 0.05, 0, 0, 12); for (let k = 0; k < 4; k++) { const h = bloque(p, 0.012, 0.13, 0.012, mat(["#e5484d", "#f7c548", "#3b82f6", "#1f9d6b"][k]!, { r: 0.5 }), 0.03 + k * 0.012, 0.06, (k % 2) * 0.01); h.rotation.z = (k - 1.5) * 0.12; } return 0.11; }],
  [/pegamento|silicona|glue|cola/i, (p) => { for (let k = 0; k < 3; k++) cilindro(p, 0.015, 0.015, 0.1, mat(k % 2 ? "#ffffff" : "#f7c548", { r: 0.5 }), 0.02 + k * 0.035, 0, 0, 10); return 0.11; }],
  [/marcador|plum[oó]n|l[aá]piz|bol[ií]grafo/i, (p) => { cilindro(p, 0.04, 0.035, 0.09, mat("#2f6bff", { r: 0.5 }), 0.04, 0, 0, 12); for (let k = 0; k < 4; k++) cilindro(p, 0.007, 0.007, 0.12, mat(["#e5484d", "#1d3a8a", "#111", "#1f9d6b"][k]!, { r: 0.5 }), 0.028 + k * 0.009, 0.04, 0, 8); return 0.09; }],
  [/probeta/i, (p) => { for (let k = 0; k < 3; k++) { cilindro(p, 0.012, 0.012, 0.22, vidrio(), 0.02 + k * 0.035, 0, 0, 10); cilindro(p, 0.011, 0.011, 0.1, liquido(["#4fc3f7", "#81c784", "#ffb74d"][k]!), 0.02 + k * 0.035, 0.005, 0, 10); cilindro(p, 0.025, 0.025, 0.01, vidrio(), 0.02 + k * 0.035, 0, 0, 10); } return 0.12; }],
  [/precipitad|beaker|vaso/i, (p) => { for (let k = 0; k < 2; k++) { cilindro(p, 0.045, 0.04, 0.1, vidrio(), 0.05 + k * 0.1, 0, 0, 14); cilindro(p, 0.04, 0.038, 0.05, liquido(k ? "#e57373" : "#64b5f6"), 0.05 + k * 0.1, 0.003, 0, 14); } return 0.2; }],
  [/matraz|erlenmeyer|frasco|reactivo|alcohol|vinagre|bicarbonato|qu[ií]mic/i, (p) => { const g = new THREE.Group(); g.position.x = 0.06; p.add(g); const c = new THREE.Mesh(geo("erlen", () => new THREE.ConeGeometry(0.06, 0.12, 16, 1, true)), vidrio()); c.position.y = 0.06; g.add(c); const l = new THREE.Mesh(geo("erlenL", () => new THREE.ConeGeometry(0.05, 0.06, 16)), liquido("#ab47bc")); l.position.y = 0.03; g.add(l); cilindro(g, 0.015, 0.015, 0.05, vidrio(), 0, 0.11, 0, 10); return 0.13; }],
  [/jeringa|guante|mascarilla|m[aá]scara|lentes|gafas/i, (p) => { bloque(p, 0.2, 0.1, 0.14, mat("#e8f3ff", { r: 0.6 }), 0.1, 0, 0); bloque(p, 0.12, 0.04, 0.005, mat("#2f6bff"), 0.1, 0.03, 0.071); return 0.22; }],
  [/extintor/i, (p) => { cilindro(p, 0.06, 0.06, 0.32, mat("#d32f2f", { r: 0.35 }), 0.06, 0, 0, 16); cilindro(p, 0.02, 0.03, 0.05, M.negro(), 0.06, 0.32, 0, 10); return 0.14; }],
  [/cohete/i, (p, hMax) => { const s = Math.min(1, hMax / 0.5); cilindro(p, 0.035 * s, 0.035 * s, 0.34 * s, M.blanco(), 0.06, 0, 0, 14); const n = new THREE.Mesh(geo("punta-m", () => new THREE.ConeGeometry(0.035, 0.1, 14)), mat("#e0115f")); n.scale.setScalar(s); n.position.set(0.06, 0.39 * s, 0); p.add(n); return 0.14; }],
  [/globo/i, (p, _h, r) => { for (let k = 0; k < 3; k++) bola(p, 0.05, mat(FLORES[Math.floor(r() * FLORES.length)]!, { r: 0.3 }), 0.05 + k * 0.06, 0.05, 0, 1); return 0.2; }],
  [/tubo/i, (p) => { for (let k = 0; k < 3; k++) { const t = cilindro(p, 0.03, 0.03, 0.4, mat("#b98a55", { r: 0.9 }), 0.2, 0.03 + k * 0.06, 0, 12); t.rotation.z = Math.PI / 2; } return 0.42; }],
  [/juguete|bols|accesorio|dji|repuesto|caja|kit|set/i, (p, hMax, r) => caja(["#c79a63", "#b98a55", "#d3a874"][Math.floor(r() * 3)]!, 0.24, 0.2, 0.22)(p, hMax, r, "", 1)],
];
const FLORES = ["#e0115f", "#f7c548", "#ff7a59", "#b46cf0", "#2f6bff"];
function modelo(nombre: string): Modelo { return MODELOS.find(([re]) => re.test(nombre))?.[1] ?? ((p, hMax, r) => caja(["#c79a63", "#b98a55", "#d3a874"][Math.floor(r() * 3)]!, 0.2, 0.16, 0.18)(p, hMax, r, "", 1)); }

/** Pone cajas y productos en una tabla de ancho w, a la altura y, uno al lado del otro. */
function llenar(g: THREE.Object3D, w: number, d: number, y: number, hNivel: number, cajas: Caja[], items: Item[], r: () => number, id: string, z = 0) {
  let x = -w / 2 + 0.04;
  for (const c of cajas.filter((c) => !c.fuera_desde).sort((a, b) => a.posicion - b.posicion)) {
    const t = lado(c), h = Math.min(hNivel * 0.85, t * 0.7), dd = Math.min(d * 0.9, t * 0.85);
    if (x + t > w / 2 - 0.02) break;
    const o = new THREE.Group(); o.position.set(x + t / 2, y, z); g.add(o);
    bloque(o, t, h, dd, mat(c.color ?? "#c8a06a", { r: 0.55 }), 0, 0, 0);
    bloque(o, t * 0.5, 0.02, 0.012, M.negro(), 0, h * 0.6, dd / 2 + 0.003);
    marcar(o, `caja:${c.id}`, c.nombre);
    x += t + 0.03;
  }
  for (const it of [...items].sort((a, b) => a.pos - b.pos)) {
    if (it.cant <= 0) continue;
    const o = new THREE.Group(); o.position.set(x, y, z); g.add(o);
    const ancho = modelo(it.nombre)(o, hNivel * 0.88, r, it.nombre, it.cant);
    if (x + ancho > w / 2 + 0.02) { g.remove(o); break; }
    marcar(o, `item:${id}|${it.producto}`, `${it.nombre}${it.cant > 1 ? ` ×${it.cant}` : ""}`);
    x += ancho + 0.03;
  }
}

// ---------- ubicación ----------
/** Hacia dónde mira un mueble pegado a la pared (su frente da al cuarto). */
export function frente(m: Mueble): number {
  const izq = m.x, der = 100 - m.x - m.ancho, arr = m.y, aba = 100 - m.y - m.fondo;
  if (m.ancho >= m.fondo) return arr <= aba ? 0 : Math.PI;
  return izq <= der ? Math.PI / 2 : -Math.PI / 2;
}
const centroM = (m: Mueble, L: Lugar) => { const rw = L.rect.x1 - L.rect.x0, rd = L.rect.z1 - L.rect.z0; return [L.rect.x0 + ((m.x + m.ancho / 2) / 100) * rw, L.rect.z0 + ((m.y + m.fondo / 2) / 100) * rd] as const; };
const dentro = (a: Mueble, b: Mueble) => { const cx = a.x + a.ancho / 2, cy = a.y + a.fondo / 2; return cx >= b.x && cx <= b.x + b.ancho && cy >= b.y && cy <= b.y + b.fondo; };
/** Ángulo (radianes, para rotation.y) con que algo en (x,z) mira hacia (tx,tz): el frente local es +z. */
const mirar = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);

// ---------- tablero de herramientas ----------
type Pieza = [number, number, number, number, number, string]; // x, y, ancho, alto, giro, color
const MADERA = "#b07a45", ACERO = "#a9b0bd";
const HERRAMIENTAS: [RegExp, Pieza[]][] = [
  [/martillo/i, [[0, -0.04, 0.03, 0.24, 0, MADERA], [0, 0.1, 0.13, 0.04, 0, "#3a3f4a"]]],
  [/serrucho|sierra/i, [[0, 0.03, 0.1, 0.3, 0, ACERO], [0, -0.17, 0.09, 0.08, 0, "#d32f2f"]]],
  [/destornill/i, [[0, -0.06, 0.032, 0.1, 0, "#f2b632"], [0, 0.06, 0.009, 0.15, 0, ACERO]]],
  [/llave/i, [[0, 0, 0.022, 0.2, 0, ACERO], [0, 0.105, 0.05, 0.032, 0, ACERO], [0, -0.105, 0.042, 0.032, 0, ACERO]]],
  [/alicate|pinza|tenaza/i, [[-0.02, -0.03, 0.022, 0.17, 0.2, "#d32f2f"], [0.02, -0.03, 0.022, 0.17, -0.2, "#d32f2f"], [0, 0.08, 0.034, 0.06, 0, "#3a3f4a"]]],
  [/form[oó]n|gubia/i, [[0, -0.06, 0.032, 0.11, 0, MADERA], [0, 0.065, 0.026, 0.13, 0, ACERO]]],
  [/escuadra/i, [[-0.06, 0, 0.022, 0.22, 0, ACERO], [0.025, -0.1, 0.17, 0.022, 0, ACERO]]],
  [/flex[oó]metro|cinta m|metro/i, [[0, 0, 0.08, 0.08, 0, "#f2b632"], [0, 0, 0.04, 0.04, 0, "#3a3f4a"]]],
  [/sargento|prensa|abrazadera/i, [[0, 0, 0.016, 0.24, 0, ACERO], [0.045, 0.105, 0.09, 0.024, 0, "#d32f2f"], [0.045, -0.06, 0.09, 0.024, 0, "#d32f2f"]]],
  [/lija/i, [[0, 0, 0.1, 0.15, 0, "#d9b77c"]]],
  [/nivel/i, [[0, 0, 0.035, 0.3, 0, "#f2b632"], [0, 0, 0.02, 0.05, 0, "#7fd16b"]]],
  [/taladro/i, [[0, 0.05, 0.16, 0.065, 0, "#1f9d6b"], [0.03, -0.04, 0.045, 0.12, 0, "#23262e"]]],
  [/cepillo/i, [[0, 0, 0.07, 0.22, 0, "#2f6bff"], [0, 0.05, 0.03, 0.05, 0, "#3a3f4a"]]],
  [/tijera/i, [[-0.015, 0.03, 0.015, 0.16, 0.12, ACERO], [0.015, 0.03, 0.015, 0.16, -0.12, ACERO], [0, -0.07, 0.07, 0.05, 0, "#d32f2f"]]],
];
const herramienta = (n: string): Pieza[] => HERRAMIENTAS.find(([re]) => re.test(n))?.[1] ?? [[0, 0, 0.05, 0.18, 0, "#7d8596"]];

function tablero(g: THREE.Group, md: MuebleDatos, lw: number, ld: number, r: () => number) {
  const items = [...md.items].sort((a, b) => a.nivel - b.nivel || a.pos - b.pos);
  const col = Math.max(1, Math.floor((lw - 0.1) / 0.24)), filas = Math.max(2, Math.ceil(items.length / col));
  const alto = Math.min(1.05, filas * 0.36 + 0.12), y0 = Math.max(0.35, H - 0.08 - alto), atras = -ld / 2 + 0.02;
  const tab = new THREE.MeshStandardMaterial({ map: TEX.perforado(), roughness: 0.8 });
  bloque(g, lw, alto, 0.025, [mat("#c9b48e"), mat("#c9b48e"), mat("#c9b48e"), mat("#c9b48e"), tab, mat("#c9b48e")], 0, y0, atras);
  bloque(g, lw + 0.04, 0.03, 0.04, M.maderaOsc(), 0, y0 + alto, atras); bloque(g, lw + 0.04, 0.03, 0.04, M.maderaOsc(), 0, y0 - 0.03, atras);
  items.forEach((it, i) => {
    const cx = -lw / 2 + 0.05 + ((i % col) + 0.5) * ((lw - 0.1) / col), cy = y0 + alto - 0.06 - (Math.floor(i / col) + 0.5) * ((alto - 0.12) / filas);
    const piezas = herramienta(it.nombre), falta = it.cant <= 0;
    const sombra = new THREE.Group(); sombra.position.set(cx, cy, atras + 0.0135); g.add(sombra);
    for (const [x, y, w, h, giro] of piezas) { const s = bloque(sombra, w + 0.012, h + 0.012, 0.002, mat(falta ? "#e0115f" : "#2c3650", { r: 0.9, op: falta ? 0.85 : 1 }), x, y - (h + 0.012) / 2, 0); s.rotation.z = giro; }
    if (falta) return;
    const o = new THREE.Group(); o.position.set(cx, cy, atras + 0.03); g.add(o);
    for (const [x, y, w, h, giro, c] of piezas) { const b = bloque(o, w, h, 0.02, mat(c, { r: 0.45, m: c === ACERO ? 0.7 : 0.1 }), x, y - h / 2, 0); b.rotation.z = giro; }
    bloque(o, 0.008, 0.008, 0.03, M.negro(), 0, 0.12, -0.015);
    o.rotation.z = (r() - 0.5) * 0.04;
    marcar(o, `item:${md.m.id}|${it.producto}`, it.nombre);
  });
}

// ---------- muebles ----------
export function construirMueble(md: MuebleDatos, L: Lugar): THREE.Group {
  const { m } = md; const r = azar(m.id);
  const rw = L.rect.x1 - L.rect.x0, rd = L.rect.z1 - L.rect.z0;
  const w = (m.ancho / 100) * rw, d = (m.fondo / 100) * rd;
  const [mx, mz] = centroM(m, L);
  const g = new THREE.Group(); g.position.set(wx(mx), L.alto0, wz(mz));
  const rotar = (rot: number): [number, number] => { g.rotation.y = rot; return Math.abs(Math.sin(rot)) > 0.5 ? [d, w] : [w, d]; };
  const deNivel = (k: number) => md.items.filter((i) => i.nivel === k);
  const cajasDe = (k: number) => md.cajas.filter((c) => c.nivel === k);

  switch (m.tipo) {
    case "estante": case "repisa": case "mueble": {
      const [lw, ld] = rotar(frente(m));
      const n = Math.max(1, m.niveles.length || 3);
      if (m.tipo === "mueble") {
        const tv = /tv|tele/i.test(m.nombre ?? ""), alto = tv ? 0.5 : /impresora/i.test(m.nombre ?? "") ? 0.75 : 1.42;
        bloque(g, lw, alto, ld, mat("#8a5f3c", { r: 0.6 }), 0, 0, 0);
        const pw = lw / Math.max(2, Math.round(lw / 0.5));
        for (let u = -lw / 2 + pw / 2; u < lw / 2 - 0.01; u += pw) { bloque(g, pw - 0.02, alto - 0.08, 0.02, mat("#a47548", { r: 0.55 }), u, 0.04, ld / 2 + 0.005); bloque(g, 0.02, Math.min(0.14, alto * 0.3), 0.025, M.metal(), u + pw / 2 - 0.06, alto / 2 - 0.05, ld / 2 + 0.02); }
        if (/impresora/i.test(m.nombre ?? "")) { // impresora de oficina encima
          const o = new THREE.Group(); o.position.set(0, alto, 0); g.add(o);
          bloque(o, Math.min(0.48, lw * 0.8), 0.22, Math.min(0.38, ld * 0.8), mat("#eceff4", { r: 0.4 }), 0, 0, 0);
          bloque(o, Math.min(0.4, lw * 0.7), 0.02, 0.12, mat("#fbfbf8"), 0, 0.22, Math.min(0.38, ld * 0.8) / 2 - 0.02);
          bloque(o, 0.12, 0.03, 0.005, mat("#0b1f4b", { em: "#2f6bff" }), 0.1, 0.15, Math.min(0.38, ld * 0.8) / 2 + 0.003);
        }
        break;
      }
      const madera = m.tipo === "repisa";
      const alto = madera ? (n > 2 ? 1.42 : 0.95) : 1.42;
      const poste = madera ? mat("#b08a5a", { r: 0.6 }) : mat("#3d4558", { r: 0.4, m: 0.6 }), tabla = madera ? mat("#d8b88a", { r: 0.6 }) : mat("#8c97ae", { r: 0.4, m: 0.5 });
      if (madera) { for (const s of [-1, 1]) bloque(g, 0.03, alto, ld, tabla, s * (lw / 2 - 0.015), 0, 0); bloque(g, lw, alto, 0.015, poste, 0, 0, -ld / 2 + 0.008); }
      else {
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) bloque(g, 0.035, alto, 0.035, poste, sx * (lw / 2 - 0.02), 0, sz * (ld / 2 - 0.02));
        const cruz = (largo: number, alto2: number, x: number, z: number, rotY: number) => { const diag = Math.hypot(largo, alto2), a = Math.atan2(alto2, largo); for (const sg of [-1, 1]) { const b = bloque(g, diag, 0.012, 0.012, poste, 0, 0, 0); b.position.set(x, alto2 / 2 + 0.04, z); b.rotation.set(0, rotY, sg * a, "YXZ"); } };
        cruz(lw - 0.04, alto - 0.1, 0, -ld / 2 + 0.02, 0);
        for (const sx of [-1, 1]) cruz(ld - 0.04, alto - 0.1, sx * (lw / 2 - 0.02), 0, Math.PI / 2);
      }
      const paso = (alto - 0.06) / n;
      for (let k = 0; k <= n; k++) bloque(g, lw, 0.025, ld, tabla, 0, 0.04 + k * paso - (k === n ? 0.02 : 0), 0);
      for (let k = 0; k < n; k++) llenar(g, lw, ld, 0.065 + k * paso, paso - 0.04, cajasDe(k + 1), deNivel(k + 1), r, m.id);
      break;
    }
    case "repisa_colgada": {
      const [lw, ld] = rotar(frente(m));
      const n = Math.max(1, m.niveles.length || 1), fondo = Math.min(ld, 0.3), zz = -ld / 2 + fondo / 2;
      const nombre = m.nombre ?? "";
      if (/logo/i.test(nombre)) { const s = Math.min(0.85, lw * 0.45); const pl = new THREE.Mesh(geo("plano", () => new THREE.PlaneGeometry(1, 1)), new THREE.MeshStandardMaterial({ map: TEX.logo(), transparent: true, roughness: 0.4, metalness: 0.3 })); pl.scale.set(s, s, 1); pl.position.set(0, 0.42 + s / 2, -ld / 2 + 0.012); g.add(pl); }
      const adornar = /adorno|planta|logo/i.test(nombre) || (!md.items.length && !md.cajas.length && ["G", "R"].includes(L.letra));
      if (m.forma === "gabinete") { // gabinete de pared con puertas de vidrio
        const alto = Math.min(1.0, 0.18 + n * 0.3), y0 = Math.max(0.35, H - 0.05 - alto);
        const cuerpo = mat("#f2f0ea", { r: 0.55 });
        bloque(g, lw, alto, 0.015, cuerpo, 0, y0, zz - fondo / 2 + 0.008);                       // fondo
        for (const sx of [-1, 1]) bloque(g, 0.02, alto, fondo, cuerpo, sx * (lw / 2 - 0.01), y0, zz); // lados
        bloque(g, lw, 0.02, fondo, cuerpo, 0, y0, zz); bloque(g, lw, 0.02, fondo, cuerpo, 0, y0 + alto - 0.02, zz); // piso y techo
        bloque(g, lw - 0.04, alto - 0.06, 0.005, mat("#e6e2d8", { r: 0.7 }), 0, y0 + 0.03, zz - fondo / 2 + 0.018);
        const paso = (alto - 0.04) / n;
        for (let k = 1; k < n; k++) bloque(g, lw - 0.04, 0.015, fondo - 0.02, cuerpo, 0, y0 + 0.02 + k * paso, zz);
        for (let k = 0; k < n; k++) llenar(g, lw - 0.06, fondo - 0.04, y0 + 0.035 + k * paso, paso - 0.03, cajasDe(k + 1), deNivel(k + 1), r, m.id, zz);
        const pw = lw / Math.max(1, Math.round(lw / 0.45));
        for (let u = -lw / 2 + pw / 2; u < lw / 2 - 0.01; u += pw) { bloque(g, pw - 0.015, alto - 0.03, 0.008, vidrio(), u, y0 + 0.015, zz + fondo / 2 + 0.005); bloque(g, pw - 0.015, 0.02, 0.012, cuerpo, u, y0 + alto - 0.035, zz + fondo / 2 + 0.006); bloque(g, 0.015, 0.08, 0.02, M.metal(), u + pw / 2 - 0.05, y0 + alto / 2, zz + fondo / 2 + 0.012); }
        break;
      }
      // repisa flotante de madera con soportes negros (como la foto)
      const tablaM = mat("#d9bf97", { r: 0.65 }), cantoM = mat("#c2a273", { r: 0.7 });
      const tabla = (x: number, y: number, ancho: number) => {
        bloque(g, ancho, 0.028, fondo, [cantoM, cantoM, tablaM, tablaM, cantoM, cantoM], x, y, zz);
        for (const s of [-1, 1]) { const sx = x + s * (ancho / 2 - Math.min(0.12, ancho * 0.18)); bloque(g, 0.018, 0.14, 0.018, M.negro(), sx, y - 0.14, -ld / 2 + 0.009); const br = bloque(g, 0.016, 0.016, fondo * 0.8, M.negro(), sx, y - 0.016, zz - fondo * 0.1); br.rotation.x = 0; const diag = bloque(g, 0.012, Math.hypot(0.12, fondo * 0.7), 0.012, M.negro(), sx, 0, 0); diag.position.set(sx, y - 0.09, -ld / 2 + fondo * 0.35); diag.rotation.x = Math.atan2(fondo * 0.7, 0.12); }
      };
      const decor = (x: number, y: number, ancho: number) => {
        let u = x - ancho / 2 + 0.08;
        while (u < x + ancho / 2 - 0.1) {
          const q = r();
          if (/planta/i.test(nombre) || q < 0.3) { maceta(g, u + 0.07, y + 0.028, zz, 0.6, r, r() < 0.5 ? "lengua" : "redonda"); u += 0.2; }
          else if (q < 0.5) { cilindro(g, 0.025, 0.04, 0.15, mat("#d9b44a", { r: 0.25, m: 0.8 }), u + 0.04, y + 0.028, zz); u += 0.12; }
          else if (q < 0.75) { const f = bloque(g, 0.18, 0.14, 0.015, mat("#1c1f26"), u + 0.09, y + 0.028, zz - fondo / 4); f.rotation.x = -0.12; bloque(g, 0.15, 0.11, 0.004, mat(["#7ad1ff", "#f7c548", "#ffffff"][Math.floor(r() * 3)]!, { r: 0.6 }), u + 0.09, y + 0.042, zz - fondo / 4 + 0.012).rotation.x = -0.12; u += 0.22; }
          else { for (let j = 0; j < 4; j++) bloque(g, 0.03, 0.16 + r() * 0.05, Math.min(0.14, fondo * 0.8), mat(COLORES_CAJA[j % 7]!, { r: 0.6 }), u + j * 0.035, y + 0.028, zz); u += 0.18; }
          u += 0.05;
        }
      };
      const altoMax = H - 0.12, base = Math.max(0.42, altoMax - (n - 1) * 0.34), paso = n > 1 ? Math.min(0.34, (altoMax - base) / (n - 1)) : 0;
      if (m.forma === "V") { // 3 columnas en V: la del medio más abajo
        const cw = (lw - 0.1) / 3;
        for (let c = 0; c < 3; c++) {
          const x = -lw / 2 + cw / 2 + c * (cw + 0.05), baja = c === 1 ? -0.2 : 0;
          for (let k = 0; k < n; k++) {
            const y = base + baja + k * paso; tabla(x, y, cw);
            const its = deNivel(k + 1).filter((_, i) => i % 3 === c), cs = cajasDe(k + 1).filter((_, i) => i % 3 === c);
            if (its.length || cs.length) { const sub = new THREE.Group(); sub.position.set(x, 0, 0); g.add(sub); llenar(sub, cw, fondo, y + 0.028, 0.3, cs, its, r, m.id, zz); }
            else if (adornar) decor(x, y, cw);
          }
        }
        break;
      }
      for (let k = 0; k < n; k++) {
        const y = base + k * paso; tabla(0, y, lw);
        if (deNivel(k + 1).length || cajasDe(k + 1).length) llenar(g, lw, fondo, y + 0.028, Math.min(0.3, paso || 0.3) - 0.02, cajasDe(k + 1), deNivel(k + 1), r, m.id, zz);
        else if (adornar) decor(0, y, lw);
      }
      break;
    }
    case "tablero": { const [lw, ld] = rotar(frente(m)); tablero(g, md, lw, ld, r); break; }
    case "cajonera": {
      const [lw, ld] = rotar(frente(m));
      const n = Math.max(1, m.niveles.length || 3);
      if (/carrito|archiv/i.test(m.nombre ?? "")) {
        const alto = 0.85;
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) { bloque(g, 0.025, alto, 0.025, M.negro(), sx * (lw / 2 - 0.02), 0.05, sz * (ld / 2 - 0.02)); bola(g, 0.035, M.negro(), sx * (lw / 2 - 0.02), 0.035, sz * (ld / 2 - 0.02), 0); }
        for (let k = 0; k < n; k++) { const y = 0.12 + k * ((alto - 0.1) / n); bloque(g, lw, 0.015, ld, mat("#2b2f38", { r: 0.4, m: 0.5 }), 0, y, 0); for (let j = 0; j < 3; j++) bloque(g, lw * 0.75, 0.02, ld * 0.7, mat(j % 2 ? "#f5f5f0" : "#ecece4", { r: 0.9 }), (r() - 0.5) * 0.04, y + 0.015 + j * 0.02, 0); }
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
      const cajasZ = md.cajas.filter((c) => !c.fuera_desde);
      // tamaño de cartón que deja apilar como mucho 3 de alto
      let t = 0.42, porFila = 1, filas = 1;
      for (; t > 0.2; t -= 0.02) { porFila = Math.max(1, Math.floor((w - 0.08) / (t + 0.04))); filas = Math.max(1, Math.floor((d - 0.08) / (t + 0.04))); if (porFila * filas * 3 >= cajasZ.length) break; }
      cajasZ.forEach((c, k) => {
        const s = t * (0.92 + r() * 0.08), lugar = k % (porFila * filas), piso = Math.floor(k / (porFila * filas)), col = lugar % porFila, fila = Math.floor(lugar / porFila);
        const o = new THREE.Group(); o.position.set(-w / 2 + 0.04 + (col + 0.5) * ((w - 0.08) / porFila), piso * t * 0.72, -d / 2 + 0.04 + (fila + 0.5) * ((d - 0.08) / filas)); o.rotation.y = (r() - 0.5) * 0.25; g.add(o);
        bloque(o, s, s * 0.7, s * 0.8, mat(c.color ?? "#c8a06a", { r: 0.85 }), 0, 0, 0);
        bloque(o, s * 0.98, 0.012, 0.06, mat("#a5865c", { r: 0.8 }), 0, s * 0.7, 0);
        marcar(o, `caja:${c.id}`, c.nombre);
      });
      break;
    }
    case "mesa": {
      const alto = 0.75, nombre = m.nombre ?? "", gris = /director|oficina|escritorio/i.test(nombre), carp = /carpinter/i.test(nombre);
      const tapa = carp ? mat("#b88a55", { r: 0.75 }) : gris ? mat("#8f9298", { r: 0.5 }) : mat("#c8a06a", { r: 0.55 }), pata = carp ? M.maderaOsc() : mat("#2f3442", { r: 0.4, m: 0.6 });
      const grosor = carp ? 0.07 : 0.04;
      const piezas: [number, number, number, number][] = [];
      if (m.forma === "L") {
        const e = m.esquina ?? "bl"; const sx = e.includes("l") ? 1 : -1, sz = e.includes("b") ? -1 : 1; // sx/sz: hacia dónde están los brazos
        const bz = Math.min(0.7, d / 2), bx = Math.min(0.7, w / 2);
        piezas.push([0, sz * (d / 2 - bz / 2), w, bz], [sx * (w / 2 - bx / 2), -sz * (bz / 2), bx, d - bz]);
      } else piezas.push([0, 0, w, d]);
      if (m.forma === "oval") {
        const t = new THREE.Mesh(geo("oval", () => new THREE.CylinderGeometry(0.5, 0.5, 0.045, 48)), mat("#d9b98a", { r: 0.35 })); t.scale.set(w, 1, d); t.position.y = alto; g.add(t);
        const borde = new THREE.Mesh(geo("ovalB", () => new THREE.CylinderGeometry(0.5, 0.5, 0.02, 48)), mat("#8a6236", { r: 0.5 })); borde.scale.set(w * 1.01, 1, d * 1.01); borde.position.y = alto - 0.02; g.add(borde);
        for (const s of [-1, 1]) { cilindro(g, 0.05, 0.05, alto - 0.02, pata, 0, 0, s * d * 0.25, 12); cilindro(g, 0.28, 0.3, 0.03, pata, 0, 0, s * d * 0.25, 20); }
      } else for (const [px, pz, pw, pd] of piezas) {
        bloque(g, pw, grosor, pd, tapa, px, alto - grosor, pz);
        for (const ax of [-1, 1]) for (const az of [-1, 1]) bloque(g, carp ? 0.08 : 0.045, alto - grosor, carp ? 0.08 : 0.045, pata, px + ax * (pw / 2 - 0.05), 0, pz + az * (pd / 2 - 0.05));
        if (carp) bloque(g, pw - 0.1, 0.03, pd - 0.1, tapa, px, 0.18, pz);
      }
      if (carp) { bloque(g, 0.16, 0.1, 0.12, mat("#2f6bff", { r: 0.4, m: 0.5 }), -w / 2 + 0.15, alto, d / 2 - 0.08); bloque(g, 0.04, 0.03, 0.18, M.metal(), -w / 2 + 0.15, alto + 0.06, d / 2 + 0.02); for (let k = 0; k < 14; k++) bloque(g, 0.03, 0.004, 0.02, mat("#e2c393"), (r() - 0.5) * w * 0.8, alto, (r() - 0.5) * d * 0.7).rotation.y = r() * 3; }
      if (L.letra === "Q") { // vidriería de laboratorio de muestra
        const o = new THREE.Group(); o.position.set(w / 2 - 0.25, alto, -d / 2 + 0.25); g.add(o);
        bloque(o, 0.3, 0.02, 0.1, mat("#ffffff"), 0, 0.08, 0); for (const sx of [-1, 1]) bloque(o, 0.02, 0.1, 0.1, mat("#ffffff"), sx * 0.14, 0, 0);
        for (let k = 0; k < 6; k++) { cilindro(o, 0.012, 0.012, 0.16, vidrio(), -0.11 + k * 0.045, 0.02, 0, 10); cilindro(o, 0.011, 0.011, 0.06, liquido(["#4fc3f7", "#81c784", "#ffb74d", "#e57373", "#ba68c8", "#fff176"][k]!), -0.11 + k * 0.045, 0.025, 0, 10); }
        const mic = new THREE.Group(); mic.position.set(-w / 2 + 0.3, alto, -d / 2 + 0.3); g.add(mic);
        bloque(mic, 0.16, 0.03, 0.2, mat("#eceff4"), 0, 0, 0); const brazo = bloque(mic, 0.04, 0.26, 0.05, mat("#eceff4"), 0, 0.03, -0.07); brazo.rotation.x = 0.2; const tubo = cilindro(mic, 0.02, 0.025, 0.14, M.negro(), 0, 0.18, 0.01, 12); tubo.rotation.x = -0.4;
        // matraces y vasos con líquidos de colores a lo largo de la mesa
        const colores = ["#4fc3f7", "#ba68c8", "#81c784", "#ffb74d", "#e57373"];
        for (let k = 0; k < 5; k++) {
          const e = new THREE.Group(); e.position.set(-w / 2 + 0.4 + (k % 3) * 0.16, alto, d * (0.05 + k * 0.08)); g.add(e);
          if (k % 2) { cilindro(e, 0.045, 0.04, 0.11, vidrio(), 0, 0, 0, 14); cilindro(e, 0.04, 0.038, 0.06, liquido(colores[k]!), 0, 0.003, 0, 14); }
          else { const c = new THREE.Mesh(geo("erlen", () => new THREE.ConeGeometry(0.06, 0.12, 16, 1, true)), vidrio()); c.position.y = 0.06; e.add(c); const l = new THREE.Mesh(geo("erlenL", () => new THREE.ConeGeometry(0.05, 0.06, 16)), liquido(colores[k]!)); l.position.y = 0.03; e.add(l); cilindro(e, 0.015, 0.015, 0.05, vidrio(), 0, 0.11, 0, 10); }
        }
        cilindro(g, 0.03, 0.04, 0.1, mat("#3a3f4a"), 0, alto, d / 2 - 0.2, 12); cilindro(g, 0.012, 0.012, 0.05, mat("#64b5f6", { em: "#2f6bff" }), 0, alto + 0.1, d / 2 - 0.2, 8);
      }
      // cajas encima y debajo
      for (const c of md.cajas.filter((c) => !c.fuera_desde)) {
        const t = lado(c, 0.22, 0.32, 0.45), h = t * 0.55;
        const o = new THREE.Group(); o.position.set(((c.pos_x ?? 50) / 100 - 0.5) * w, c.nivel === 2 ? 0 : alto, ((c.pos_y ?? 50) / 100 - 0.5) * d); o.rotation.y = (r() - 0.5) * 0.3; g.add(o);
        bloque(o, t, h, t * 0.7, mat(c.color ?? "#c8a06a", { r: 0.5 }), 0, 0, 0); bloque(o, t * 0.4, 0.03, 0.03, M.negro(), 0, h, 0);
        marcar(o, `caja:${c.id}`, c.nombre);
      }
      // productos sueltos encima (nivel 1) a lo largo del borde de atrás, y debajo (nivel 2)
      for (const k of [1, 2]) { const its = deNivel(k); if (!its.length) continue; const sub = new THREE.Group(); sub.position.set(0, k === 1 ? alto : 0.01, k === 1 ? -d / 2 + 0.15 : 0); g.add(sub); llenar(sub, w * 0.9, 0.3, 0, 0.35, [], its, r, m.id); }
      for (const a of md.activos) { const o = new THREE.Group(); o.position.set((a.x / 100 - 0.5) * w, alto, (a.y / 100 - 0.5) * d); g.add(o); modelo(a.nombre)(o, 0.45, r, a.nombre, 1); o.children.forEach((c) => (c.position.x -= 0.1)); marcar(o, `activo:${m.id}|${a.nombre}`, a.nombre); }
      break;
    }
    case "silla": {
      // mira a la pantalla más cercana si hay una cerca; si no, a la mesa
      let rot: number | null = null;
      if (m.angulo != null) rot = -(m.angulo * Math.PI) / 180 + Math.PI;
      else {
        const pant = L.tvs.map((t) => ({ t, c: centroM(t, L) })).map((o) => ({ ...o, dist: Math.hypot(o.c[0] - mx, o.c[1] - mz) })).sort((a, b) => a.dist - b.dist)[0];
        if (pant && pant.dist < 1.4) rot = mirar(mx, mz, pant.c[0], pant.c[1]);
        else rot = -((anguloSilla(m, L.mesas, L.ar) * Math.PI) / 180) + Math.PI;
      }
      g.rotation.y = rot; // el frente de la silla (+z local) mira al objetivo
      const oficina = L.letra === "G" || L.letra === "O";
      if (oficina) {
        const tela = mat("#1f2738", { r: 0.8 });
        for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; const b = bloque(g, 0.3, 0.03, 0.04, M.negro(), Math.cos(a) * 0.14, 0.05, Math.sin(a) * 0.14); b.rotation.y = -a; bola(g, 0.03, M.negro(), Math.cos(a) * 0.28, 0.03, Math.sin(a) * 0.28, 0); }
        cilindro(g, 0.025, 0.025, 0.38, M.metal(), 0, 0.06, 0, 8);
        bloque(g, 0.5, 0.08, 0.48, tela, 0, 0.44, 0);
        const resp = bloque(g, 0.46, 0.62, 0.07, tela, 0, 0.52, -0.24); resp.rotation.x = -0.12;
        for (const s of [-1, 1]) bloque(g, 0.04, 0.03, 0.3, M.negro(), s * 0.26, 0.64, -0.02);
      } else {
        const madera = mat("#3a2b22", { r: 0.6 });
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) bloque(g, 0.03, sz < 0 ? 0.9 : 0.45, 0.03, madera, sx * 0.19, 0, sz * 0.19);
        bloque(g, 0.42, 0.04, 0.42, mat("#7a5a3a", { r: 0.7 }), 0, 0.44, 0);
        for (let k = 0; k < 3; k++) bloque(g, 0.38, 0.035, 0.02, madera, 0, 0.58 + k * 0.1, -0.19);
      }
      break;
    }
    case "tv": {
      const largo = Math.max(w, d);
      const mesa = L.mesas.find((x) => dentro(m, x)), mueble = L.muebles.find((x) => x.tipo === "mueble" && dentro(m, x));
      const pant = new THREE.MeshStandardMaterial({ map: TEX.pantalla(), emissive: new THREE.Color("#ffffff"), emissiveMap: TEX.pantalla(), emissiveIntensity: 0.55, roughness: 0.2 });
      const caras = (pm: THREE.Material) => [M.negro(), M.negro(), M.negro(), M.negro(), pm, M.negro()];
      if (mesa) { // monitor sobre el escritorio: mira a la silla más cercana
        const silla = L.sillas.map((s) => ({ c: centroM(s, L) })).map((o) => ({ ...o, dist: Math.hypot(o.c[0] - mx, o.c[1] - mz) })).sort((a, b) => a.dist - b.dist)[0];
        g.rotation.y = silla ? mirar(mx, mz, silla.c[0], silla.c[1]) : frente(m);
        const ancho = Math.min(0.62, Math.max(0.48, largo)), alto = ancho * 0.5;
        bloque(g, 0.22, 0.012, 0.16, M.negro(), 0, 0.75, -0.04); bloque(g, 0.04, 0.16, 0.03, M.negro(), 0, 0.76, -0.08);
        bloque(g, ancho, alto, 0.03, caras(pant), 0, 0.86, -0.04);
        bloque(g, 0.44, 0.018, 0.14, mat("#2a2d38", { r: 0.5 }), 0, 0.75, 0.22); bola(g, 0.025, M.negro(), 0.3, 0.765, 0.22, 0).scale.set(0.025, 0.015, 0.04);
      } else if (mueble) { // TV sobre un mueble bajo
        g.rotation.y = frente(mueble);
        const ancho = Math.min(1.3, Math.max(0.8, largo)), alto = ancho * 0.56;
        bloque(g, 0.3, 0.02, 0.18, M.negro(), 0, 0.5, 0); bloque(g, 0.05, 0.1, 0.04, M.negro(), 0, 0.52, -0.03);
        bloque(g, ancho, alto, 0.05, caras(pant), 0, 0.6, 0);
      } else { // TV en la pared
        g.rotation.y = frente(m);
        const ancho = Math.min(1.5, Math.max(0.8, largo)), alto = ancho * 0.56;
        const [, ld] = Math.abs(Math.sin(g.rotation.y)) > 0.5 ? [d, w] : [w, d];
        bloque(g, ancho, alto, 0.05, caras(pant), 0, Math.min(0.75, H - alto - 0.05), -ld / 2 + 0.04);
      }
      break;
    }
    case "pizarra": {
      const [lw, ld] = rotar(frente(m)); const largo = Math.max(w, d);
      const pz = new THREE.MeshStandardMaterial({ map: TEX.pizarra(), roughness: 0.25 });
      bloque(g, Math.min(largo, lw + 0.001), 0.8, 0.03, [M.metal(), M.metal(), M.metal(), M.metal(), pz, M.metal()], 0, 0.55, -ld / 2 + 0.02);
      bloque(g, Math.min(largo, lw) * 0.9, 0.025, 0.07, M.metal(), 0, 0.55, -ld / 2 + 0.05);
      for (let k = 0; k < 3; k++) cilindro(g, 0.008, 0.008, 0.1, mat(["#e5484d", "#1d3a8a", "#1f9d6b"][k]!), -0.1 + k * 0.03, 0.58, -ld / 2 + 0.05, 8).rotation.z = Math.PI / 2;
      break;
    }
  }
  return g;
}

// ---------- muebles fijos de muestra ----------
function inodoro(p: THREE.Object3D, x: number, z: number, rot: number) {
  const g = new THREE.Group(); g.position.set(x, PISO, z); g.rotation.y = rot; p.add(g);
  const por = mat("#fdfdfd", { r: 0.15 });
  cilindro(g, 0.17, 0.12, 0.38, por, 0, 0, 0.05, 20).scale.z = 1.25;
  cilindro(g, 0.19, 0.19, 0.04, por, 0, 0.38, 0.05, 20).scale.z = 1.25;
  bloque(g, 0.4, 0.38, 0.17, por, 0, 0.38, -0.22); bloque(g, 0.42, 0.03, 0.19, por, 0, 0.76, -0.22);
  bloque(g, 0.05, 0.02, 0.02, M.metal(), 0.12, 0.7, -0.13);
}
function lavamanos(p: THREE.Object3D, x: number, z: number, rot: number) {
  const g = new THREE.Group(); g.position.set(x, PISO, z); g.rotation.y = rot; p.add(g);
  const por = mat("#fdfdfd", { r: 0.15 });
  cilindro(g, 0.07, 0.1, 0.72, por, 0, 0, 0.02, 16);
  bloque(g, 0.52, 0.14, 0.4, por, 0, 0.72, 0); bloque(g, 0.4, 0.02, 0.26, mat("#dfe7ef", { r: 0.1, m: 0.3 }), 0, 0.85, 0.03);
  cilindro(g, 0.015, 0.015, 0.14, M.metal(), 0, 0.86, -0.15, 10); bloque(g, 0.02, 0.02, 0.1, M.metal(), 0, 0.98, -0.11);
  bloque(g, 0.45, 0.6, 0.02, mat("#d9ecf8", { r: 0.02, m: 0.8 }), 0, 0.95, -0.2);
}
function tinaDucha(p: THREE.Object3D, x0: number, z0: number, x1: number, z1: number, junto: "n" | "s" | "o" | "e") {
  // tina contra la pared "junto", con ducha y barra de cortina
  const por = mat("#fbfbfb", { r: 0.15 }), agua = mat("#bfe3f7", { r: 0.05, op: 0.6 });
  const largo = 1.6, ancho = 0.72;
  const horizontal = junto === "n" || junto === "s";
  const cx = horizontal ? x0 + largo / 2 + 0.05 : junto === "o" ? x0 + ancho / 2 + 0.03 : x1 - ancho / 2 - 0.03;
  const cz = horizontal ? (junto === "n" ? z0 + ancho / 2 + 0.03 : z1 - ancho / 2 - 0.03) : z0 + largo / 2 + 0.05;
  const w = horizontal ? largo : ancho, d = horizontal ? ancho : largo;
  bloque(p, w, 0.52, d, por, cx, PISO, cz);
  bloque(p, w - 0.12, 0.02, d - 0.12, agua, cx, PISO + 0.4, cz);
  bloque(p, w - 0.1, 0.03, d - 0.1, mat("#e9eef3", { r: 0.2 }), cx, PISO + 0.5, cz);
  // ducha: tubo en la pared y regadera
  const [px, pz] = horizontal ? [cx - w / 2 + 0.12, junto === "n" ? z0 + 0.05 : z1 - 0.05] : [junto === "o" ? x0 + 0.05 : x1 - 0.05, cz - d / 2 + 0.12];
  cilindro(p, 0.012, 0.012, 0.9, M.metal(), px, PISO + 0.5, pz, 8);
  const reg = cilindro(p, 0.06, 0.04, 0.03, M.metal(), px + (horizontal ? 0.05 : junto === "o" ? 0.08 : -0.08), PISO + 1.35, pz + (horizontal ? (junto === "n" ? 0.08 : -0.08) : 0.05), 16); reg.rotation.x = horizontal ? (junto === "n" ? 0.5 : -0.5) : 0;
  bloque(p, 0.05, 0.03, 0.03, M.metal(), px, PISO + 0.95, pz);
  // barra y cortina
  const cortina = mat("#7fb8e6", { r: 0.8, op: 0.75 });
  if (horizontal) { const zb = junto === "n" ? cz + d / 2 : cz - d / 2; bloque(p, w, 0.015, 0.015, M.metal(), cx, PISO + 1.42, zb); bloque(p, w * 0.35, 0.85, 0.01, cortina, cx + w / 2 - w * 0.18, PISO + 0.55, zb); }
  else { const xb = junto === "o" ? cx + w / 2 : cx - w / 2; bloque(p, 0.015, 0.015, d, M.metal(), xb, PISO + 1.42, cz); bloque(p, 0.01, 0.85, d * 0.35, cortina, xb, PISO + 0.55, cz + d / 2 - d * 0.18); }
  return { cx, cz, w, d };
}

export function decorar(p: THREE.Object3D, g: CuartoGeo, rect: Rect, conMuebles: boolean) {
  const r = azar(g.nombre + rect.x0);
  const x0 = wx(rect.x0), z0 = wz(rect.z0), x1 = wx(rect.x1), z1 = wz(rect.z1), rw = x1 - x0, rd = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const y = PISO;
  if (/Baño/.test(g.nombre)) {
    const puerta = g.puertas?.[0]?.lado ?? "e";
    // la tina va contra la pared de enfrente de la puerta (pared larga si se puede)
    const junto: "n" | "s" | "o" | "e" = rw >= rd ? (puerta === "e" ? "o" : puerta === "o" ? "e" : "n") : (puerta === "n" ? "s" : "n");
    const t = tinaDucha(p, x0, z0, x1, z1, junto === "o" || junto === "e" ? (rd >= 1.7 ? junto : "n") : junto);
    // inodoro y lavamanos contra la pared de arriba, del lado de la puerta
    const lado = puerta === "e" ? 1 : -1;
    const ix = puerta === "e" || puerta === "o" ? cx + lado * rw * 0.12 : x1 - 0.45;
    inodoro(p, ix, z0 + 0.32, 0);
    lavamanos(p, Math.min(x1 - 0.35, Math.max(x0 + 0.35, ix + lado * 0.75)), z0 + 0.25, 0);
    if (t.w < rw - 1.2) bloque(p, 0.6, 0.012, 0.4, mat("#7fb8e6", { r: 0.9 }), cx, y, z1 - 0.4);
    bloque(p, 0.05, 0.05, 0.25, M.metal(), x1 - 0.03, y + 1.1, cz).scale.set(0.03, 0.03, 0.4);
  } else if (g.letra === "K" && !conMuebles) {
    const top = mat("#3a3f4a", { r: 0.3 }), mueb = mat("#e9e4d8", { r: 0.6 });
    bloque(p, rw - 0.3, 0.86, 0.6, mueb, cx, y, z0 + 0.4); bloque(p, rw - 0.28, 0.04, 0.62, top, cx, y + 0.86, z0 + 0.4);
    for (let u = x0 + 0.3; u < x1 - 0.3; u += 0.5) bloque(p, 0.46, 0.76, 0.02, mat("#d8d1c2", { r: 0.5 }), u + 0.23, y + 0.05, z0 + 0.71);
    bloque(p, 0.5, 0.02, 0.4, M.metal(), cx - rw * 0.15, y + 0.9, z0 + 0.4);
    cilindro(p, 0.015, 0.015, 0.25, M.metal(), cx - rw * 0.15, y + 0.9, z0 + 0.2, 8);
    bloque(p, 0.6, 0.03, 0.5, M.negro(), cx + rw * 0.2, y + 0.9, z0 + 0.4);
    for (const dx of [-0.13, 0.13]) for (const dz of [-0.1, 0.12]) cilindro(p, 0.07, 0.07, 0.01, mat("#61656f"), cx + rw * 0.2 + dx, y + 0.93, z0 + 0.4 + dz);
    bloque(p, 0.7, 1.45, 0.65, mat("#f4f6f9", { r: 0.25, m: 0.2 }), x1 - 0.5, y, z1 - 0.5); bloque(p, 0.02, 0.4, 0.03, M.metal(), x1 - 0.8, y + 0.9, z1 - 0.83);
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
  } else if (g.letra === "A" && !conMuebles) {
    for (let f = 0; f < Math.floor((rd - 1.6) / 1.1); f++) for (let c = 0; c < Math.floor((rw - 0.6) / 0.9); c++) {
      const px = x0 + 0.65 + c * 0.9, pz = z0 + 1.5 + f * 1.1;
      bloque(p, 0.6, 0.03, 0.42, M.madera(), px, y + 0.7, pz); for (const sx of [-1, 1]) bloque(p, 0.03, 0.7, 0.36, M.negro(), px + sx * 0.27, y, pz);
      bloque(p, 0.38, 0.04, 0.36, mat("#1d3a8a", { r: 0.6 }), px, y + 0.42, pz + 0.38); bloque(p, 0.36, 0.3, 0.03, mat("#1d3a8a", { r: 0.6 }), px, y + 0.5, pz + 0.56);
      for (const sx of [-1, 1]) bloque(p, 0.02, 0.42, 0.3, M.negro(), px + sx * 0.17, y, pz + 0.38);
    }
    const pz = new THREE.MeshStandardMaterial({ map: TEX.pizarra(), roughness: 0.25 });
    bloque(p, Math.min(2.4, rw - 0.6), 0.8, 0.03, [M.metal(), M.metal(), M.metal(), M.metal(), pz, M.metal()], cx, y + 0.55, z0 + 0.12);
  }
  if (g.letra === "Q" || g.letra === "C") { // extintor junto a la puerta
    const pu = g.puertas?.[0]; if (pu) {
      const t = Math.min(0.92, pu.t + 0.18);
      const [ex, ez] = pu.lado === "n" ? [x0 + t * rw, z0 + 0.12] : pu.lado === "s" ? [x0 + t * rw, z1 - 0.12] : pu.lado === "o" ? [x0 + 0.12, z0 + t * rd] : [x1 - 0.12, z0 + t * rd];
      cilindro(p, 0.07, 0.07, 0.42, mat("#d32f2f", { r: 0.35 }), ex, y + 0.35, ez, 16); cilindro(p, 0.02, 0.03, 0.06, M.negro(), ex, y + 0.77, ez, 10);
    }
  }
  return r;
}
