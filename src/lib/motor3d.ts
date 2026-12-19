// Motor 3D (WebGL con three.js) del edificio de ASTRA y de cada cuarto.
// Se carga solo en el navegador, con import() dinámico, para no pesar en las otras pantallas.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CSS2DObject, CSS2DRenderer } from "three/addons/renderers/CSS2DRenderer.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { CUARTOS_GEO, PORTONES, type CuartoGeo, type Puerta } from "./plano";
import { CAJA, COLS, D, H, H_LOTE, M, PISO, ROWS, S, TEX, W, arbol, arbusto, azar, banca, bloque, cantero, cohete, geo, maceta, mat, matPiso, pino, wx, wz, type Rect } from "./base3d";
import { construirMueble, decorar, type Lugar, type MuebleDatos } from "./muebles3d";
import { adornarPasillo } from "./adornos3d";

export type { MuebleDatos, Item } from "./muebles3d";

// ---------- datos que recibe ----------
export interface Datos3D {
  modo: "edificio" | "cuarto";
  letra?: string;
  muebles: MuebleDatos[];
  resumen: Record<string, { nombre: string; unidades: number; alertas: number }>;
  selId?: string | null;
  diseno?: boolean;            // modo "Acomodar": los muebles se arrastran
  publico?: boolean;           // portada: sin el nombre de la calle, y la página se sigue pudiendo bajar con la rueda o el dedo
}
export interface Eventos { onCuarto?: (letra: string) => void; onMueble?: (id: string) => void; onMover?: (id: string, x: number, y: number) => void; onGiro?: (si: boolean) => void }
export interface Escena { actualizar(d: Datos3D): void; vista(v: "arriba" | "normal"): void; girar(si: boolean): void; /** Menos de 1 acerca, más de 1 aleja. */ acercar(k: number): void; /** Deja de dibujar mientras no se ve. */ pausar(si: boolean): void; destruir(): void }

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
    for (let k = 0; k < 2; k++) { const [sx, sz] = enMuro(h, (h.a + h.b) / 2, 0.25 + k * 0.28); bloque(p, h.dir === "h" ? an + 0.5 - k * 0.2 : 0.3, PISO - k * 0.025, h.dir === "h" ? 0.3 : an + 0.5, mat("#cfc8bb", { r: 0.7 }), sx, 0, sz); }
  }
}

function reja(p: THREE.Object3D, h: Hueco) {
  const an = h.b - h.a, alto = H_LOTE - 0.05;
  for (let u = h.a + 0.05; u < h.b; u += 0.12) { const [x, z] = enMuro(h, u); bloque(p, 0.03, alto, 0.03, M.azul(), x, 0, z); }
  for (const y of [0.1, alto / 2, alto - 0.05]) { const [x, z] = enMuro(h, (h.a + h.b) / 2); bloque(p, an, 0.05, 0.05, M.azul(), x, y, z); }
}

// ---------- escena ----------
export function crearEscena(cont: HTMLElement, inicial: Datos3D, ev: Eventos): Escena {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 0); // transparente: la maqueta flota sobre la galaxia de la app
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  cont.appendChild(renderer.domElement); renderer.domElement.className = "v3d-lienzo";
  const etiquetas = new CSS2DRenderer(); etiquetas.domElement.className = "v3d-etiquetas"; cont.appendChild(etiquetas.domElement);

  const scene = new THREE.Scene();
  scene.background = null;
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
  controls.autoRotate = !window.matchMedia("(prefers-reduced-motion: reduce)").matches; controls.autoRotateSpeed = 0.55;
  // en la portada: un dedo hacia los lados gira, hacia arriba o abajo baja la página; con dos dedos se acerca. La rueda siempre baja la página.
  const sinRueda = (e: WheelEvent) => e.stopPropagation();
  if (inicial.publico) { renderer.domElement.style.touchAction = "pan-y"; cont.addEventListener("wheel", sinRueda, { capture: true, passive: true }); }
  const parar = () => { if (controls.autoRotate) { controls.autoRotate = false; ev.onGiro?.(false); } };
  controls.addEventListener("start", parar);
  renderer.domElement.addEventListener("wheel", parar, { passive: true });

  let contenido = new THREE.Group(); scene.add(contenido);
  let datos = inicial; let clave = "";
  let clicables: THREE.Object3D[] = [];
  const resaltes = new Map<string, THREE.Mesh>();
  let marco: THREE.Box3Helper | null = null, marcoSel: THREE.Box3Helper | null = null;
  const etqs = new Map<string, HTMLElement>();
  let radio = 15, centro = new THREE.Vector3();
  const etqObjs = new Map<string, CSS2DObject>();
  let etqSel: CSS2DObject[] = [];
  let selActual: string | null = null;
  let rectSala: Rect | null = null;
  let rejilla: THREE.GridHelper | null = null;
  let murosSala: THREE.Group[] = []; // en la vista de un cuarto, las paredes que dan a la cámara se bajan
  // animaciones: cajas y productos que entran o salen
  type Huella = { pos: THREE.Vector3; size: THREE.Vector3; color: THREE.Color };
  let huellas = new Map<string, Huella>(), conteos = new Map<string, number>();
  const anims: { o: THREE.Object3D; t0: number; tipo: "entra" | "sale" | "onda" }[] = [];
  let vuelo: { p0: THREE.Vector3; p1: THREE.Vector3; q0: THREE.Vector3; q1: THREE.Vector3; t0: number } | null = null;
  const reloj = new THREE.Clock();

  function etiqueta(html: string, cls: string, pos: THREE.Vector3, al?: () => void, id?: string) {
    const div = document.createElement("div"); div.className = cls; div.innerHTML = html;
    if (al) { div.addEventListener("click", (e) => { e.stopPropagation(); al(); }); div.style.pointerEvents = "auto"; div.setAttribute("role", "button"); }
    const o = new CSS2DObject(div); o.position.copy(pos); contenido.add(o); if (id) { etqs.set(id, div); etqObjs.set(id, o); } return o;
  }
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

  function construir() {
    // limpiar
    contenido.traverse((o) => { if (o instanceof CSS2DObject) o.element.remove(); });
    scene.remove(contenido); contenido = new THREE.Group(); scene.add(contenido);
    clicables = []; murosSala = []; resaltes.clear(); etqs.clear(); etqObjs.clear(); etqSel = []; marco = null; marcoSel = null; rejilla = null;
    const { rects, tramos, huecos } = calcularPlanta();
    const edificio = datos.modo === "edificio";
    const idx = edificio ? -1 : CUARTOS_GEO.findIndex((g) => g.letra === datos.letra);
    const r = azar("astra");

    if (edificio) {
      // suelo alrededor, calle, vereda y vecinos
      // isla redonda que se desvanece en el borde: la cuadra flota en el espacio
      const borde = new THREE.CanvasTexture((() => { const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d")!; const rg = g.createRadialGradient(128, 128, 60, 128, 128, 128); rg.addColorStop(0, "#fff"); rg.addColorStop(0.72, "#fff"); rg.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = rg; g.fillRect(0, 0, 256, 256); return c; })());
      const suelo = new THREE.Mesh(geo("isla", () => new THREE.CircleGeometry(1, 72)), new THREE.MeshStandardMaterial({ color: "#cfdcc0", roughness: 1, alphaMap: borde, transparent: true, depthWrite: false }));
      suelo.scale.setScalar(36); suelo.rotation.x = -Math.PI / 2; suelo.position.y = -0.07; contenido.add(suelo);
      const brillo = new THREE.Mesh(geo("isla", () => new THREE.CircleGeometry(1, 72)), new THREE.MeshBasicMaterial({ color: "#2f6bff", alphaMap: borde, transparent: true, opacity: 0.35, depthWrite: false }));
      brillo.scale.setScalar(39); brillo.rotation.x = -Math.PI / 2; brillo.position.y = -0.3; contenido.add(brillo);
      const largoCalle = W + 22;
      bloque(contenido, largoCalle, 0.02, 7, matPiso("asfalto", TEX.asfalto(), 4, largoCalle, 7, 0.95), 0, -0.06, D / 2 + 1.8 + 3.5);
      for (let x = -largoCalle / 2 + 1; x < largoCalle / 2 - 1; x += 3) bloque(contenido, 1.4, 0.005, 0.14, mat("#f2f2ee", { r: 0.6 }), x, -0.03, D / 2 + 5.3);
      bloque(contenido, largoCalle, 0.12, 1.6, matPiso("vereda", TEX.baldosa("vereda", [30, 8, 78], 4), 1.6, largoCalle, 1.6), 0, -0.06, D / 2 + 1.0);
      bloque(contenido, largoCalle, 0.14, 1.6, matPiso("vereda2", TEX.baldosa("vereda", [30, 8, 78], 4), 1.6, largoCalle, 1.6), 0, -0.06, D / 2 + 9.6);
      for (const x of [-11, -3, 8, 15]) arbol(contenido, x, D / 2 + 1.2, 1.1, r);
      const vecino = (x: number, z: number, w: number, d: number, h: number) => { bloque(contenido, w, h, d, mat("#ebe7df", { r: 0.95 }), x, -0.05, z); bloque(contenido, w + 0.3, 0.12, d + 0.3, mat("#cdbfb2", { r: 0.9 }), x, h - 0.05, z); };
      vecino(-W / 2 - 7, -2, 9, 14, 2.6); vecino(W / 2 + 7, -1, 9, 16, 2.4); vecino(-6, D / 2 + 16, 12, 8, 2.6); vecino(9, D / 2 + 16, 10, 8, 3.2); vecino(2, -D / 2 - 8, 22, 9, 2.8);
      if (!datos.publico) etiqueta("Calle Damascos", "v3d-calle", new THREE.Vector3(-W / 2 + 4, 0.2, D / 2 + 5.3));
      // base del terreno (adoquín)
      bloque(contenido, W, 0.1, D, matPiso("lote", TEX.adoquin(), 2, W, D), 0, -0.1, 0); // arriba en 0: el pasto (0.02) y los caminos (0.045) quedan encima sin pelearse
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
      const gm = new THREE.Group(); contenido.add(gm);
      if (!edificio) { const rc = rects[idx]!; gm.userData.normal = t.dir === "h" ? new THREE.Vector3(0, 0, t.fijo <= rc.z0 + 0.01 ? -1 : 1) : new THREE.Vector3(t.fijo <= rc.x0 + 0.01 ? -1 : 1, 0, 0); murosSala.push(gm); }
      for (const [a, b] of cortar(t.a, t.b, hs)) {
        const lar = b - a;
        if (conVentana && lar >= 1.7) { const vw = Math.min(2.2, lar - 0.9), c = (a + b) / 2; muro(gm, t, a, c - vw / 2, 0, alto, grosor, mm); ventana(gm, t, c - vw / 2, c + vw / 2, grosor, mm); muro(gm, t, c + vw / 2, b, 0, alto, grosor, mm); }
        else muro(gm, t, a, b, 0, alto, grosor, mm);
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
      for (let z = pl.z0 + 0.5; z < pl.z1; z += 0.7) { const pd = bloque(contenido, 0.55, 0.04, 0.4, mat("#cfc7b6", { r: 0.8 }), wx((pl.x0 + pl.x1) / 2 + Math.sin(z) * 0.3), 0.012, wz(z)); pd.rotation.y = r() * 0.4; }
      arbol(contenido, wx(pl.x0 + 1.4), wz(pl.z0 + 2.2), 1.2, r); arbol(contenido, wx(pl.x0 + 1.2), wz(pl.z1 - 2.5), 1.0, r);
      const gr = geoDe("Patio grande");
      // camino de piedra desde el portón a la entrada
      const ent = rects[CUARTOS_GEO.findIndex((g) => g.nombre === "Entrada")]!;
      const ex = (ent.x0 + ent.x1) / 2 - 0.2;
      bloque(contenido, 1.8, 0.045, gr.z1 - gr.z0, matPiso("camino", TEX.adoquin(), 1.4, 1.8, gr.z1 - gr.z0), wx(ex), 0, wz((gr.z0 + gr.z1) / 2));
      bloque(contenido, 1.4, 0.045, gr.z1 - gr.z0 - 1, matPiso("camino2", TEX.adoquin(), 1.4, 1.4, gr.z1 - gr.z0 - 1), wx(((PORTONES[1]!.desde + PORTONES[1]!.hasta) / 200) * W), 0, wz((gr.z0 + gr.z1) / 2 + 0.5));
      pino(contenido, wx(gr.x0 + 2.2), wz(gr.z1 - 2.2), 1.5); pino(contenido, wx(gr.x0 + 5), wz(gr.z1 - 1.6), 1.15);
      arbol(contenido, wx(gr.x0 + 9.5), wz(gr.z0 + 2.4), 1.35, r); arbol(contenido, wx(gr.x1 - 2.2), wz(gr.z1 - 2), 1.2, r);
      for (let x = gr.x0 + 1; x < gr.x1 - 1; x += 1.4) if (Math.abs(x - ex) > 1.6 && Math.abs(x - ((PORTONES[1]!.desde + PORTONES[1]!.hasta) / 200) * W) > 1.4) arbusto(contenido, wx(x), wz(gr.z1 - 0.5), 0.9, r);
      cantero(contenido, wx(ex - 2), wz(gr.z0 + 1.1), 1.6, 0.7, r); cantero(contenido, wx(ex + 2.1), wz(gr.z0 + 1.1), 1.6, 0.7, r);
      cohete(contenido, wx(gr.x0 + 13.5), wz(gr.z0 + 3.6));
      banca(contenido, wx(gr.x0 + 9.5), wz(gr.z0 + 4.4), Math.PI); banca(contenido, wx(ex + 3.2), wz(gr.z0 + 4.2), -Math.PI / 2);
      const pc = rects[CUARTOS_GEO.findIndex((g, i) => g.nombre === "Patio" && i > 0 && rects[i]!.x0 > 5)]!;
      for (let k = 0; k < 4; k++) maceta(contenido, wx(pc.x0 + 0.5 + k * 0.9), 0.0, wz(pc.z1 - 0.4), 1.2, r);
      // pasillos y entrada: cuadros del espacio, astronautas, un Saturno y plantas
      const cuenta = { cuadros: 0, astronautas: 0, saturnos: 0 };
      CUARTOS_GEO.forEach((g, i) => { if (clase(i) === "pasillo") adornarPasillo(contenido, i, rects[i]!, tramos, huecos, cuenta); });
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
      if (!g.patio) decorar(contenido, g, rc, lista.length > 0);
      const todos = lista.map((x) => x.m);
      const L: Lugar = { rect: rc, alto0: PISO, letra: g.letra, mesas: todos.filter((m) => m.tipo === "mesa"), sillas: todos.filter((m) => m.tipo === "silla"), tvs: todos.filter((m) => m.tipo === "tv"), muebles: todos, ar: g.ar };
      if (!edificio) rectSala = rc;
      if (g.letra && lista.length) { // una planta en una esquina que no tenga muebles
        const ocupado = lista.map((x) => x.m);
        const esquinas: [number, number][] = [[4, 4], [96, 4], [4, 96], [96, 96]];
        const libre = esquinas.find(([ex, ey]) => !ocupado.some((m) => ex >= m.x - 6 && ex <= m.x + m.ancho + 6 && ey >= m.y - 6 && ey <= m.y + m.fondo + 6) && !(g.puertas ?? []).some((pu) => (pu.lado === "n" && ey < 20 && Math.abs(pu.t * 100 - ex) < 20) || (pu.lado === "s" && ey > 80 && Math.abs(pu.t * 100 - ex) < 20) || (pu.lado === "o" && ex < 20 && Math.abs(pu.t * 100 - ey) < 20) || (pu.lado === "e" && ex > 80 && Math.abs(pu.t * 100 - ey) < 20)));
        if (libre) { const off = 0.35; const px = libre[0] < 50 ? rc.x0 + off : rc.x1 - off, pz = libre[1] < 50 ? rc.z0 + off : rc.z1 - off; maceta(contenido, wx(px), PISO, wz(pz), 1.7, azar(g.letra + "planta"), g.letra === "G" ? "lengua" : "redonda"); }
      }
      for (const md of lista) {
        const obj = construirMueble(md, L);
        obj.userData.medida = [(md.m.ancho / 100) * (rc.x1 - rc.x0), (md.m.fondo / 100) * (rc.z1 - rc.z0), md.m.ancho, md.m.fondo];
        if (edificio) { obj.userData.letra = g.letra; clicables.push(obj); }
        else if (md.m.tipo !== "silla" || datos.diseno) { obj.userData.mueble = md.m.id; clicables.push(obj); }
        contenido.add(obj);
        if (!edificio && md.m.tipo !== "silla") {
          const caja = new THREE.Box3().setFromObject(obj); const top = new THREE.Vector3((caja.min.x + caja.max.x) / 2, caja.max.y + 0.25, (caja.min.z + caja.max.z) / 2);
          const n = md.m.tipo === "mesa" ? md.cajas.length + md.items.length : md.unidades + md.cajas.length;
          const txt = md.m.codigo ?? md.m.nombre ?? "";
          const antes = conteos.get(md.m.id); conteos.set(md.m.id, n);
          if (txt && md.m.tipo !== "tv") etiqueta(`<b>${esc(txt)}</b>${n ? `<i>${n}</i>` : ""}`, `v3d-mueble${md.alerta ? " alerta" : ""}${antes != null && antes !== n ? " cambio" : ""}`, top, () => ev.onMueble?.(md.m.id), md.m.id);
          if (md.alerta && md.m.tipo !== "tablero") { const ani = new THREE.Mesh(geo("aro", () => new THREE.RingGeometry(0.45, 0.55, 40)), new THREE.MeshBasicMaterial({ color: "#e0115f", transparent: true, opacity: 0.7, side: THREE.DoubleSide })); ani.rotation.x = -Math.PI / 2; const s = Math.min(1.1, Math.max(caja.max.x - caja.min.x, caja.max.z - caja.min.z)); ani.scale.set(s, s, 1); ani.position.set(top.x, PISO + 0.01, top.z); ani.userData.pulso = s; contenido.add(ani); }
        }
      }
      if (edificio && g.letra && !g.sinInventario) {
        const res = datos.resumen[g.letra];
        const html = `<b class="v3d-letra">${esc(g.letra)}</b><span><strong>${esc(g.nombre)}</strong><small>${res ? `${res.unidades} ${res.unidades === 1 ? "cosa" : "cosas"}` : ""}</small></span>${res && res.alertas ? `<i class="v3d-alerta">${res.alertas}</i>` : ""}`;
        etiqueta(html, "v3d-cuarto", new THREE.Vector3(wx((rc.x0 + rc.x1) / 2), H + 0.15, wz((rc.z0 + rc.z1) / 2)), () => ev.onCuarto?.(g.letra), g.letra);
      }
    });

    if (!edificio && idx >= 0 && !(porCuarto.get(datos.letra ?? "")?.length)) etiqueta("Todavía no hay muebles cargados en este cuarto", "v3d-zona", new THREE.Vector3(wx((rects[idx]!.x0 + rects[idx]!.x1) / 2), 0.5, wz((rects[idx]!.z0 + rects[idx]!.z1) / 2)));

    contenido.traverse((o) => { if (o instanceof THREE.Mesh) { const tr = (o.material as THREE.Material).transparent; o.castShadow = !tr; o.receiveShadow = true; } });

    if (!edificio && datos.diseno && rectSala) { // rejilla para acomodar
      const rw = rectSala.x1 - rectSala.x0, rd = rectSala.z1 - rectSala.z0, n = Math.ceil(Math.max(rw, rd) / 0.25);
      rejilla = new THREE.GridHelper(n * 0.25, n, "#2f6bff", "#2f6bff"); (rejilla.material as THREE.Material).transparent = true; (rejilla.material as THREE.Material).opacity = 0.18;
      rejilla.position.set(wx((rectSala.x0 + rectSala.x1) / 2), PISO + 0.004, wz((rectSala.z0 + rectSala.z1) / 2)); contenido.add(rejilla);
    }

    // cajas y productos que aparecieron o se fueron desde la última vez
    const nuevas = new Map<string, Huella & { o: THREE.Object3D }>();
    contenido.traverse((o) => {
      if (!o.userData.anim) return;
      const b = new THREE.Box3().setFromObject(o); let color = new THREE.Color("#c8a06a");
      o.traverse((c) => { if (c instanceof THREE.Mesh && !Array.isArray(c.material) && (c.material as THREE.MeshStandardMaterial).color && color.getHexString() === "c8a06a") color = (c.material as THREE.MeshStandardMaterial).color.clone(); });
      nuevas.set(o.userData.anim, { o, pos: b.getCenter(new THREE.Vector3()), size: b.getSize(new THREE.Vector3()), color });
    });
    if (animarCambios) {
      const t0 = reloj.getElapsedTime();
      for (const [k, v] of nuevas) if (!huellas.has(k)) { v.o.scale.setScalar(0.001); anims.push({ o: v.o, t0, tipo: "entra" }); onda(v.pos, "#1f9d6b", t0); }
      for (const [k, v] of huellas) if (!nuevas.has(k)) {
        const fantasma = new THREE.Mesh(CAJA, new THREE.MeshStandardMaterial({ color: v.color, transparent: true, opacity: 0.9 }));
        fantasma.scale.copy(v.size).max(new THREE.Vector3(0.05, 0.05, 0.05)); fantasma.position.copy(v.pos); fantasma.userData.base = fantasma.scale.clone(); contenido.add(fantasma);
        anims.push({ o: fantasma, t0, tipo: "sale" }); onda(v.pos, "#e0115f", t0);
      }
    }
    huellas = new Map([...nuevas].map(([k, v]) => [k, { pos: v.pos, size: v.size, color: v.color }]));

    // encuadre
    if (edificio) { centro = new THREE.Vector3(0, 0, 1.5); radio = Math.hypot(W, D) / 2 + 2; }
    else if (idx >= 0) { const rc = rects[idx]!; centro = new THREE.Vector3(wx((rc.x0 + rc.x1) / 2), 0.4, wz((rc.z0 + rc.z1) / 2)); radio = Math.hypot(rc.x1 - rc.x0, rc.z1 - rc.z0) / 2 + 0.6; }
    sol.position.set(centro.x - radio * 0.9, radio * 1.8 + 6, centro.z + radio * 1.2); sol.target.position.copy(centro);
    Object.assign(sol.shadow.camera, { left: -radio * 1.3, right: radio * 1.3, top: radio * 1.3, bottom: -radio * 1.3 }); sol.shadow.camera.updateProjectionMatrix();
    seleccionar(datos.selId ?? null);
  }
  let animarCambios = false;

  function onda(pos: THREE.Vector3, color: string, t0: number) {
    const o = new THREE.Mesh(geo("aro", () => new THREE.RingGeometry(0.45, 0.55, 40)), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
    o.rotation.x = -Math.PI / 2; o.position.set(pos.x, pos.y, pos.z); o.scale.setScalar(0.2); contenido.add(o); anims.push({ o, t0, tipo: "onda" });
  }

  /** Lleva la cámara suavemente a mirar un punto desde cierta distancia. */
  function volarA(objetivo: THREE.Vector3, dist: number, frenteRot?: number) {
    // si es un mueble, la cámara va por delante de él (de donde se ve lo que guarda)
    const dir = frenteRot != null ? new THREE.Vector3(Math.sin(frenteRot), 0.85, Math.cos(frenteRot)).normalize() : camera.position.clone().sub(controls.target).normalize();
    if (dir.y < 0.55) { dir.y = 0.55; dir.normalize(); }
    vuelo = { p0: camera.position.clone(), p1: objetivo.clone().addScaledVector(dir, dist), q0: controls.target.clone(), q1: objetivo.clone(), t0: reloj.getElapsedTime() };
    parar();
  }

  function distEncuadre() {
    const asp = Math.max(0.5, cont.clientWidth / Math.max(1, cont.clientHeight));
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    return (radio / t) * (datos.modo === "edificio" ? Math.max(0.6, 0.8 / asp) : Math.max(0.62, 0.85 / asp));
  }
  function encuadrar(arriba = false) {
    vuelo = null;
    const dist = distEncuadre();
    const dir = arriba ? new THREE.Vector3(0, 1, 0.02) : datos.modo === "edificio" ? new THREE.Vector3(0.38, 0.78, 0.82) : new THREE.Vector3(0.55, 0.95, 0.8);
    camera.position.copy(centro).addScaledVector(dir.normalize(), dist);
    controls.target.copy(centro); controls.minDistance = radio * 0.35; controls.maxDistance = dist * 2.2; controls.update();

  }

  function seleccionar(id: string | null) {
    if (marcoSel) { contenido.remove(marcoSel); marcoSel = null; }
    for (const e of etqSel) { e.element.remove(); contenido.remove(e); } etqSel = [];
    etqs.forEach((el, k) => el.classList.toggle("sel", k === id));
    const cambio = id !== selActual; selActual = id;
    if (!id) { if (cambio && datos.modo === "cuarto") volarA(centro, distEncuadre()); return; }
    const o = clicables.find((c) => c.userData.mueble === id); if (!o) return;
    const caja = new THREE.Box3().setFromObject(o);
    marcoSel = new THREE.Box3Helper(caja.clone().expandByScalar(0.04), new THREE.Color("#2f6bff")); contenido.add(marcoSel);
    // etiqueta chica sobre cada caja o producto: así se ve qué hay en cada tabla
    if (!datos.diseno) o.traverse((c) => {
      if (!c.userData.etq) return;
      const b = new THREE.Box3().setFromObject(c); const div = document.createElement("div"); div.className = "v3d-cosa"; div.textContent = c.userData.etq;
      const e = new CSS2DObject(div); e.position.set((b.min.x + b.max.x) / 2, b.max.y + 0.03, (b.min.z + b.max.z) / 2); contenido.add(e); etqSel.push(e);
    });
    if (cambio && !datos.diseno) { const tam = caja.getSize(new THREE.Vector3()); volarA(caja.getCenter(new THREE.Vector3()), Math.max(1.6, Math.max(tam.x, tam.y, tam.z) * 1.9 + 0.8), o.rotation.y); }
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
  const piso = new THREE.Plane(new THREE.Vector3(0, 1, 0), -PISO), punto = new THREE.Vector3();
  let arrastre: { o: THREE.Object3D; id: string; dx: number; dz: number; x0: number; z0: number; movio: boolean } | null = null;
  const pDown = (e: PointerEvent) => {
    abajo = { x: e.clientX, y: e.clientY };
    if (!datos.diseno || datos.modo !== "cuarto") return;
    const o = tocar(e); if (!o?.userData.mueble || !ray.ray.intersectPlane(piso, punto)) return;
    e.stopPropagation(); controls.enabled = false; parar(); cont.setPointerCapture(e.pointerId);
    arrastre = { o, id: o.userData.mueble, dx: o.position.x - punto.x, dz: o.position.z - punto.z, x0: o.position.x, z0: o.position.z, movio: false };
    renderer.domElement.style.cursor = "grabbing";
  };
  const pDrag = (e: PointerEvent) => {
    if (!arrastre || !rectSala) return;
    const b = renderer.domElement.getBoundingClientRect();
    ptr.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); ray.setFromCamera(ptr, camera);
    if (!ray.ray.intersectPlane(piso, punto)) return;
    const [mw, md] = arrastre.o.userData.medida as number[];
    const nx = Math.min(wx(rectSala.x1) - mw! / 2, Math.max(wx(rectSala.x0) + mw! / 2, punto.x + arrastre.dx));
    const nz = Math.min(wz(rectSala.z1) - md! / 2, Math.max(wz(rectSala.z0) + md! / 2, punto.z + arrastre.dz));
    const ex = etqObjs.get(arrastre.id); if (ex) { ex.position.x += nx - arrastre.o.position.x; ex.position.z += nz - arrastre.o.position.z; }
    arrastre.o.position.x = nx; arrastre.o.position.z = nz; arrastre.movio = arrastre.movio || Math.hypot(nx - arrastre.x0, nz - arrastre.z0) > 0.03;
    if (marcoSel) contenido.remove(marcoSel);
  };
  const pFin = (e: PointerEvent) => {
    if (!arrastre) return;
    const a = arrastre; arrastre = null; controls.enabled = true; renderer.domElement.style.cursor = "";
    if (cont.hasPointerCapture(e.pointerId)) cont.releasePointerCapture(e.pointerId);
    abajo = null;
    if (!a.movio || !rectSala) { ev.onMueble?.(a.id); return; }
    const [mw, md, an, fo] = a.o.userData.medida as number[];
    const rw = rectSala.x1 - rectSala.x0, rd = rectSala.z1 - rectSala.z0;
    const x = Math.round((((a.o.position.x - mw! / 2 - wx(rectSala.x0)) / rw) * 100) * 10) / 10, y = Math.round((((a.o.position.z - md! / 2 - wz(rectSala.z0)) / rd) * 100) * 10) / 10;
    ev.onMover?.(a.id, Math.max(0, Math.min(100 - an!, x)), Math.max(0, Math.min(100 - fo!, y)));
  };
  cont.addEventListener("pointerdown", pDown, true); cont.addEventListener("pointermove", pDrag); cont.addEventListener("pointerup", pFin); cont.addEventListener("pointercancel", pFin);
  const pUp = (e: PointerEvent) => {
    if (datos.diseno) return;
    if (!abajo || Math.hypot(e.clientX - abajo.x, e.clientY - abajo.y) > 6) { abajo = null; return; }
    abajo = null; const o = tocar(e); if (!o) return;
    if (o.userData.letra) ev.onCuarto?.(o.userData.letra); else if (o.userData.mueble) ev.onMueble?.(o.userData.mueble);
  };
  let pend = false;
  const pMove = (e: PointerEvent) => { if (arrastre || e.buttons || pend || e.pointerType === "touch") return; pend = true; requestAnimationFrame(() => { pend = false; marcarEncima(tocar(e)); }); };
  const pLeave = () => marcarEncima(null);
  renderer.domElement.addEventListener("pointerup", pUp);
  renderer.domElement.addEventListener("pointermove", pMove); renderer.domElement.addEventListener("pointerleave", pLeave);

  let medido = false;
  function medir() {
    const w = cont.clientWidth, h = cont.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h); etiquetas.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
    if (!medido) { medido = true; encuadrar(); } // la primera vez que se ve de verdad (antes pudo estar oculto)
  }
  const ro = new ResizeObserver(medir); ro.observe(cont);

  let vivo = true, pausado = false;
  const suave = (k: number) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
  const rebote = (k: number) => { const c = 1.7; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
  function cuadro() {
    if (!vivo) return; requestAnimationFrame(cuadro);
    if (pausado) return;
    const t = reloj.getElapsedTime();
    controls.update();
    for (const o of contenido.children) if (o.userData.pulso) { const s = o.userData.pulso * (1 + Math.sin(t * 4) * 0.08); o.scale.set(s, s, 1); ((o as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.45 + Math.sin(t * 4) * 0.25; }
    for (let i = anims.length - 1; i >= 0; i--) {
      const a = anims[i]!, k = Math.min(1, (t - a.t0) / (a.tipo === "onda" ? 0.9 : 0.65));
      if (a.tipo === "entra") a.o.scale.setScalar(Math.max(0.001, rebote(k)));
      else if (a.tipo === "sale") { const b = a.o.userData.base as THREE.Vector3; a.o.scale.copy(b).multiplyScalar(Math.max(0.001, 1 - k)); a.o.position.y += 0.004; ((a.o as THREE.Mesh).material as THREE.MeshStandardMaterial).opacity = 0.9 * (1 - k); }
      else { a.o.scale.setScalar(0.2 + k * 1.4); ((a.o as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - k); }
      if (k >= 1) { anims.splice(i, 1); if (a.tipo !== "entra") contenido.remove(a.o); }
    }
    if (murosSala.length) {
      const dir = camera.position.clone().sub(controls.target).setY(0).normalize();
      for (const gm of murosSala) { const meta = (gm.userData.normal as THREE.Vector3).dot(dir) > 0.3 ? 0.1 : 1; gm.scale.y += (meta - gm.scale.y) * 0.12; }
    }
    if (vuelo) {
      const k = Math.min(1, (t - vuelo.t0) / 0.9), e = suave(k);
      camera.position.lerpVectors(vuelo.p0, vuelo.p1, e); controls.target.lerpVectors(vuelo.q0, vuelo.q1, e);
      if (k >= 1) vuelo = null;
    }
    const cerca = THREE.MathUtils.clamp(camera.position.distanceTo(controls.target) * 0.03, 0.05, 1.5);
    if (Math.abs(cerca - camera.near) > 0.01) { camera.near = cerca; camera.updateProjectionMatrix(); } // precisión de profundidad: sin parpadeo entre pisos
    renderer.render(scene, camera); etiquetas.render(scene, camera);
  }

  medir();
  clave = `${datos.modo}|${datos.letra ?? ""}`; if (datos.diseno) parar(); construir(); medir(); if (medido) encuadrar(); cuadro();

  return {
    actualizar(d) {
      const nueva = `${d.modo}|${d.letra ?? ""}`; datos = d;
      animarCambios = nueva === clave; if (!animarCambios) { huellas = new Map(); conteos = new Map(); }
      if (d.diseno) parar();
      const sel = encima; construir(); encima = null; if (sel) marcarEncima(null);
      if (nueva !== clave) { clave = nueva; encuadrar(); }
    },
    vista(v) { parar(); encuadrar(v === "arriba"); },
    girar(si) { controls.autoRotate = si; },
    acercar(k) { volarA(controls.target, THREE.MathUtils.clamp(camera.position.distanceTo(controls.target) * k, controls.minDistance, controls.maxDistance)); },
    pausar(si) { pausado = si; },
    destruir() {
      vivo = false; ro.disconnect(); controls.dispose(); cont.removeEventListener("wheel", sinRueda, true);
      cont.removeEventListener("pointerdown", pDown, true); cont.removeEventListener("pointermove", pDrag); cont.removeEventListener("pointerup", pFin); cont.removeEventListener("pointercancel", pFin);
      renderer.domElement.removeEventListener("pointerup", pUp);
      renderer.domElement.removeEventListener("pointermove", pMove); renderer.domElement.removeEventListener("pointerleave", pLeave);
      contenido.traverse((o) => { if (o instanceof CSS2DObject) o.element.remove(); });
      scene.environment?.dispose(); pmrem.dispose(); renderer.dispose(); renderer.forceContextLoss();
      renderer.domElement.remove(); etiquetas.domElement.remove();
    },
  };
}
