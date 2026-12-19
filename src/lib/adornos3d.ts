// Adornos de los pasillos: cuadros del espacio en las paredes, astronautas, un Saturno y plantas.
import * as THREE from "three";
import { M, PISO, azar, bloque, bola, cilindro, geo, lienzo, maceta, mat, texPiso, wx, wz, type Rect } from "./base3d";

type Linea = { dir: "h" | "v"; fijo: number; a: number; b: number };
type MuroPasillo = Linea & { ids: [number, number]; tipo: string };

// ---------- cuadros dibujados ----------
const TEMAS = ["saturno", "cohete", "luna", "astronauta", "galaxia", "tierra"] as const;
type Tema = (typeof TEMAS)[number];

function fondo(c: CanvasRenderingContext2D, w: number, h: number, semilla: string, tono = 230) {
  const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, `hsl(${tono},62%,14%)`); g.addColorStop(1, `hsl(${tono + 40},55%,22%)`);
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const r = azar(semilla); for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.65})`; const s = r() < 0.12 ? 3 : 1.6; c.fillRect(r() * w, r() * h, s, s); }
}

export function texCuadro(tema: Tema) {
  return lienzo(`cuadro-${tema}`, 256, 320, (c, w, h) => {
    const m = w / 2;
    if (tema === "saturno") {
      fondo(c, w, h, tema, 250);
      c.save(); c.translate(m, 150); c.rotate(-0.35);
      c.strokeStyle = "rgba(233,205,150,.9)"; c.lineWidth = 9; c.beginPath(); c.ellipse(0, 0, 112, 30, 0, Math.PI, Math.PI * 2); c.stroke();
      const pl = c.createRadialGradient(-20, -24, 8, 0, 0, 66); pl.addColorStop(0, "#ffd9a0"); pl.addColorStop(1, "#c7773a");
      c.fillStyle = pl; c.beginPath(); c.arc(0, 0, 64, 0, Math.PI * 2); c.fill();
      c.strokeStyle = "rgba(255,255,255,.18)"; c.lineWidth = 5; for (const y of [-26, -6, 16]) { c.beginPath(); c.moveTo(-60, y); c.lineTo(60, y); c.stroke(); }
      c.strokeStyle = "rgba(233,205,150,.95)"; c.lineWidth = 9; c.beginPath(); c.ellipse(0, 0, 112, 30, 0, 0, Math.PI); c.stroke();
      c.restore();
    } else if (tema === "cohete") {
      fondo(c, w, h, tema, 215);
      c.fillStyle = "#ffb000"; c.beginPath(); c.moveTo(m - 22, 236); c.quadraticCurveTo(m, 312, m + 22, 236); c.fill();
      c.fillStyle = "#ff5a2f"; c.beginPath(); c.moveTo(m - 12, 236); c.quadraticCurveTo(m, 286, m + 12, 236); c.fill();
      c.fillStyle = "#e0115f"; c.beginPath(); c.moveTo(m - 30, 200); c.lineTo(m - 56, 246); c.lineTo(m - 26, 236); c.fill(); c.beginPath(); c.moveTo(m + 30, 200); c.lineTo(m + 56, 246); c.lineTo(m + 26, 236); c.fill();
      c.fillStyle = "#f4f5f7"; c.beginPath(); c.moveTo(m, 40); c.quadraticCurveTo(m + 40, 90, m + 30, 236); c.lineTo(m - 30, 236); c.quadraticCurveTo(m - 40, 90, m, 40); c.fill();
      c.fillStyle = "#e0115f"; c.beginPath(); c.moveTo(m, 40); c.quadraticCurveTo(m + 22, 62, m + 27, 84); c.lineTo(m - 27, 84); c.quadraticCurveTo(m - 22, 62, m, 40); c.fill();
      c.fillStyle = "#2f6bff"; c.beginPath(); c.arc(m, 130, 17, 0, Math.PI * 2); c.fill(); c.strokeStyle = "#9aa3b5"; c.lineWidth = 5; c.stroke();
    } else if (tema === "luna") {
      fondo(c, w, h, tema, 225);
      const lu = c.createRadialGradient(m - 30, 120, 10, m, 150, 96); lu.addColorStop(0, "#f2f2ee"); lu.addColorStop(1, "#9c9fa8");
      c.fillStyle = lu; c.beginPath(); c.arc(m, 150, 92, 0, Math.PI * 2); c.fill();
      const r = azar("crateres"); c.fillStyle = "rgba(90,94,106,.35)"; for (let i = 0; i < 12; i++) { const a = r() * 6.28, d = r() * 70; c.beginPath(); c.arc(m + Math.cos(a) * d, 150 + Math.sin(a) * d, 5 + r() * 13, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = "#2f6bff"; c.beginPath(); c.arc(206, 270, 20, 0, Math.PI * 2); c.fill(); c.fillStyle = "#2f9e52"; c.beginPath(); c.arc(200, 264, 8, 0, Math.PI * 2); c.fill();
    } else if (tema === "astronauta") {
      fondo(c, w, h, tema, 260);
      c.fillStyle = "#f4f5f7"; c.beginPath(); c.roundRect(m - 46, 150, 92, 110, 30); c.fill();
      c.beginPath(); c.roundRect(m - 78, 160, 36, 80, 18); c.fill(); c.beginPath(); c.roundRect(m + 42, 120, 36, 80, 18); c.fill();
      c.beginPath(); c.arc(m, 110, 56, 0, Math.PI * 2); c.fill();
      const vi = c.createLinearGradient(m - 40, 80, m + 40, 140); vi.addColorStop(0, "#ffd36b"); vi.addColorStop(1, "#b8781d");
      c.fillStyle = vi; c.beginPath(); c.ellipse(m, 112, 40, 30, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = "rgba(255,255,255,.55)"; c.beginPath(); c.ellipse(m - 16, 100, 10, 6, -0.5, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#1d3a8a"; c.fillRect(m - 22, 180, 44, 26); c.fillStyle = "#e0115f"; c.fillRect(m - 16, 186, 8, 8); c.fillStyle = "#ffb000"; c.fillRect(m - 4, 186, 8, 8);
      c.fillStyle = "#fff"; c.font = "bold 24px sans-serif"; c.textAlign = "center"; c.fillText("EXPLORA", m, 300);
    } else if (tema === "galaxia") {
      fondo(c, w, h, tema, 270);
      const r = azar("galaxia");
      for (let i = 0; i < 900; i++) {
        const brazo = i % 2, t = r() * 5.2, rad = 6 + t * 20, a = t * 1.25 + brazo * Math.PI + (r() - 0.5) * 0.55;
        c.fillStyle = `hsla(${200 + r() * 90},90%,${70 + r() * 25}%,${0.35 + r() * 0.5})`; c.fillRect(m + Math.cos(a) * rad, 160 + Math.sin(a) * rad * 0.62, 2, 2);
      }
      const nu = c.createRadialGradient(m, 160, 0, m, 160, 34); nu.addColorStop(0, "rgba(255,245,220,1)"); nu.addColorStop(1, "rgba(255,245,220,0)");
      c.fillStyle = nu; c.beginPath(); c.arc(m, 160, 34, 0, Math.PI * 2); c.fill();
    } else {
      fondo(c, w, h, tema, 220);
      const ti = c.createRadialGradient(m - 30, 120, 10, m, 155, 92); ti.addColorStop(0, "#5aa8ff"); ti.addColorStop(1, "#163f9c");
      c.fillStyle = ti; c.beginPath(); c.arc(m, 155, 88, 0, Math.PI * 2); c.fill();
      c.save(); c.beginPath(); c.arc(m, 155, 88, 0, Math.PI * 2); c.clip();
      c.fillStyle = "#3f9b4e"; for (const [x, y, rx, ry] of [[m - 30, 120, 34, 22], [m + 30, 170, 26, 38], [m - 50, 190, 18, 14], [m + 44, 100, 16, 10]] as const) { c.beginPath(); c.ellipse(x, y, rx, ry, 0.4, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = "rgba(255,255,255,.55)"; for (const [x, y] of [[m - 10, 90], [m + 20, 140], [m - 40, 160]] as const) { c.beginPath(); c.ellipse(x, y, 26, 6, -0.3, 0, Math.PI * 2); c.fill(); }
      c.restore();
    }
    // paspartú blanco fino
    c.strokeStyle = "rgba(255,255,255,.9)"; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10);
  });
}

const MARCOS = [() => M.negro(), () => M.maderaOsc(), () => mat("#e9e6df", { r: 0.5 })];

/** Cuadro colgado en la cara de una pared; rot = hacia dónde mira. */
function cuadro(p: THREE.Object3D, x: number, z: number, rot: number, tema: Tema, marco: number, ancho = 0.5) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
  const alto = ancho * 1.25, cy = PISO + 0.88;
  bloque(g, ancho + 0.06, alto + 0.06, 0.03, MARCOS[marco % MARCOS.length]!(), 0, cy - (alto + 0.06) / 2, 0.015);
  const lam = new THREE.Mesh(geo("plano", () => new THREE.PlaneGeometry(1, 1)), mat("#ffffff", { r: 0.45, map: texCuadro(tema), clave: `cuadro-${tema}` }));
  lam.scale.set(ancho, alto, 1); lam.position.set(0, cy, 0.032); g.add(lam);
  p.add(g);
}

// ---------- figuras ----------
/** Estatua de astronauta (unos 1,1 m) sobre una base con una luz azul. */
export function astronauta(p: THREE.Object3D, x: number, z: number, rot: number) {
  const g = new THREE.Group(); g.position.set(x, PISO, z); g.rotation.y = rot;
  const traje = mat("#f3f4f7", { r: 0.55 }), gris = mat("#9aa3b5", { r: 0.45, m: 0.3 });
  cilindro(g, 0.22, 0.25, 0.1, mat("#1c2540", { r: 0.4, m: 0.3 }), 0, 0, 0, 24);
  cilindro(g, 0.226, 0.226, 0.02, mat("#2f6bff", { em: "#2f6bff" }), 0, 0.07, 0, 24);
  for (const s of [-1, 1]) {
    bloque(g, 0.11, 0.06, 0.15, gris, s * 0.07, 0.1, 0.02);
    cilindro(g, 0.062, 0.056, 0.32, traje, s * 0.07, 0.15, 0, 10);
  }
  cilindro(g, 0.145, 0.125, 0.33, traje, 0, 0.46, 0, 16);
  cilindro(g, 0.13, 0.13, 0.03, gris, 0, 0.49, 0, 16);
  bloque(g, 0.24, 0.32, 0.11, mat("#e3e5ea", { r: 0.6 }), 0, 0.48, -0.16);
  bloque(g, 0.12, 0.08, 0.02, M.azul(), 0, 0.6, 0.13);
  bloque(g, 0.025, 0.025, 0.01, mat("#e0115f", { em: "#e0115f" }), -0.03, 0.63, 0.142); bloque(g, 0.025, 0.025, 0.01, mat("#ffb000", { em: "#ffb000" }), 0.01, 0.63, 0.142);
  const brazo = (cx: number, cy: number, giro: number) => { const b = new THREE.Mesh(geo("brazo", () => new THREE.CylinderGeometry(0.046, 0.04, 0.3, 10)), traje); b.position.set(cx, cy, 0); b.rotation.z = giro; g.add(b); };
  brazo(-0.18, 0.62, -0.2); bola(g, 0.05, gris, -0.21, 0.46, 0, 1);       // brazo abajo
  brazo(0.2, 0.9, -0.5); bola(g, 0.05, gris, 0.28, 1.05, 0, 1);           // saludando
  cilindro(g, 0.085, 0.085, 0.04, gris, 0, 0.78, 0, 14);
  bola(g, 0.135, traje, 0, 0.93, 0, 2);
  const visor = new THREE.Mesh(geo("i2", () => new THREE.IcosahedronGeometry(1, 2)), mat("#d9a531", { r: 0.12, m: 0.9 }));
  visor.scale.set(0.105, 0.085, 0.07); visor.position.set(0, 0.935, 0.08); g.add(visor);
  p.add(g);
}

/** Saturno de adorno sobre un pie. */
export function saturno(p: THREE.Object3D, x: number, z: number) {
  const g = new THREE.Group(); g.position.set(x, PISO, z);
  cilindro(g, 0.16, 0.19, 0.05, M.negro(), 0, 0, 0, 20);
  cilindro(g, 0.02, 0.02, 0.62, M.metal(), 0, 0.05, 0, 8);
  bola(g, 0.2, mat("#e3a35e", { r: 0.5 }), 0, 0.86, 0, 2);
  const aro = new THREE.Mesh(geo("aroSaturno", () => new THREE.TorusGeometry(0.33, 0.035, 6, 48)), mat("#e7d3a4", { r: 0.4, m: 0.2 }));
  aro.scale.set(1, 1, 0.25); aro.rotation.set(Math.PI / 2 - 0.45, 0.2, 0); aro.position.y = 0.86; g.add(aro);
  p.add(g);
}

// ---------- armar un pasillo ----------
const distSeg = (px: number, pz: number, l: Linea) => {
  const u = Math.max(l.a, Math.min(l.b, l.dir === "h" ? px : pz));
  return l.dir === "h" ? Math.hypot(px - u, pz - l.fijo) : Math.hypot(px - l.fijo, pz - u);
};
const cerca = (a: number, b: number) => Math.abs(a - b) < 0.15;

export interface Contador { cuadros: number; astronautas: number; saturnos: number }

/**
 * Pone cuadros en las paredes del pasillo (sin tapar puertas) y figuras en las esquinas libres.
 * `rc` y las líneas están en metros del plano (antes de wx/wz).
 */
export function adornarPasillo(p: THREE.Object3D, idx: number, rc: Rect, muros: MuroPasillo[], huecos: Linea[], cuenta: Contador) {
  const r = azar(`pasillo${idx}`);
  const w = rc.x1 - rc.x0, d = rc.z1 - rc.z0;
  const delPasillo = huecos.filter((h) => (h.dir === "h" ? (cerca(h.fijo, rc.z0) || cerca(h.fijo, rc.z1)) && h.b > rc.x0 && h.a < rc.x1 : (cerca(h.fijo, rc.x0) || cerca(h.fijo, rc.x1)) && h.b > rc.z0 && h.a < rc.z1));

  // tramos de pared libres (sin puertas, lejos de las esquinas): ahí van cuadros y figuras
  type Hueco = { x: number; z: number; rot: number; nx: number; nz: number; lar: number };
  const huecosPared: Hueco[] = [];
  for (const t of muros) {
    if (!t.ids.includes(idx) || t.tipo === "lote") continue;
    const hs = delPasillo.filter((h) => h.dir === t.dir && cerca(h.fijo, t.fijo));
    const desde = Math.max(t.a, t.dir === "h" ? rc.x0 : rc.z0) + 0.55, hasta = Math.min(t.b, t.dir === "h" ? rc.x1 : rc.z1) - 0.55;
    let libres: [number, number][] = [[desde, hasta]];
    for (const h of hs) libres = libres.flatMap(([a, b]): [number, number][] => (h.b + 0.35 <= a || h.a - 0.35 >= b ? [[a, b]] : ([[a, h.a - 0.35], [h.b + 0.35, b]] as [number, number][]).filter(([u, v]) => v - u >= 0.6)));
    const grosor = t.tipo === "interior" ? 0.12 : t.tipo === "exterior" ? 0.2 : 0.18;
    const adentro = t.dir === "h" ? (cerca(t.fijo, rc.z0) ? 1 : -1) : cerca(t.fijo, rc.x0) ? 1 : -1;
    const rot = t.dir === "h" ? (adentro > 0 ? 0 : Math.PI) : adentro > 0 ? Math.PI / 2 : -Math.PI / 2;
    const [nx, nz] = t.dir === "h" ? [0, adentro] : [adentro, 0];
    for (const [a, b] of libres) {
      const lar = b - a; if (lar < 0.6) continue;
      const n = Math.max(1, Math.floor(lar / 2.1));
      for (let k = 0; k < n; k++) {
        const u = a + (lar * (k + 0.5)) / n, off = adentro * (grosor / 2 + 0.002);
        const [x, z] = t.dir === "h" ? [u, t.fijo + off] : [t.fijo + off, u];
        huecosPared.push({ x, z, rot, nx, nz, lar: lar / n });
      }
    }
  }

  // figuras: delante de las paredes libres más largas, mirando al pasillo
  const lado = Math.min(w, d);
  const figuras: ("astronauta" | "saturno")[] = [];
  if (lado >= 1.8 && cuenta.astronautas < 3) figuras.push("astronauta");
  if (lado >= 1.8 && w * d > 14 && cuenta.saturnos < 2) figuras.push("saturno");
  const ocupados = new Set<Hueco>();
  for (const fig of figuras) {
    const h = huecosPared.filter((x) => !ocupados.has(x) && x.lar >= 1.1).sort((a, b) => b.lar - a.lar)[0];
    if (!h) break;
    ocupados.add(h);
    const fx = wx(h.x + h.nx * 0.36), fz = wz(h.z + h.nz * 0.36);
    if (fig === "astronauta") { astronauta(p, fx, fz, h.rot); cuenta.astronautas++; } else { saturno(p, fx, fz); cuenta.saturnos++; }
  }
  for (const h of huecosPared) {
    if (ocupados.has(h)) continue;
    cuadro(p, wx(h.x), wz(h.z), h.rot, TEMAS[cuenta.cuadros % TEMAS.length]!, cuenta.cuadros, h.lar > 1.4 ? 0.52 : 0.42);
    cuenta.cuadros++;
  }

  // plantas en las esquinas con pared a los dos lados y sin puerta cerca
  if (lado < 1.2) return;
  const m = 0.32;
  ([[rc.x0 + m, rc.z0 + m], [rc.x1 - m, rc.z0 + m], [rc.x1 - m, rc.z1 - m], [rc.x0 + m, rc.z1 - m]] as [number, number][])
    .filter(([x, z]) => delPasillo.every((h) => distSeg(x, z, h) > 0.75))
    .filter(([x, z]) => {
      const fz = z < (rc.z0 + rc.z1) / 2 ? rc.z0 : rc.z1, fx = x < (rc.x0 + rc.x1) / 2 ? rc.x0 : rc.x1;
      const hay = (dir: "h" | "v", fijo: number, u: number) => muros.some((t) => t.ids.includes(idx) && t.dir === dir && cerca(t.fijo, fijo) && t.a <= u - 0.2 && t.b >= u + 0.2);
      return hay("h", fz, x) && hay("v", fx, z);
    })
    .slice(0, 2)
    .forEach(([x, z]) => maceta(p, wx(x), PISO, wz(z), 1.5, r, r() < 0.5 ? "lengua" : "redonda"));

  // alfombra larga con estrellas por el centro del pasillo
  if (lado >= 1.5) {
    const largo = Math.max(w, d) - 1.2, ancho = Math.min(0.9, lado - 0.9);
    if (largo > 1.2) {
      const tela = mat("#ffffff", { r: 0.95, map: texPiso(texAlfombra(), ancho, largo, ancho), clave: `alfombra-${largo.toFixed(1)}-${ancho.toFixed(1)}` });
      bloque(p, largo, 0.008, ancho, tela, wx((rc.x0 + rc.x1) / 2), PISO, wz((rc.z0 + rc.z1) / 2)).rotation.y = w >= d ? 0 : Math.PI / 2;
    }
  }
}

function texAlfombra() {
  return lienzo("alfombra", 256, 256, (c, w, h) => {
    c.fillStyle = "#1a2550"; c.fillRect(0, 0, w, h);
    // franjas a lo largo (la textura se repite a lo largo de la alfombra)
    c.fillStyle = "#2f6bff"; c.fillRect(0, 8, w, 14); c.fillRect(0, h - 22, w, 14);
    c.fillStyle = "#ffb000"; c.fillRect(0, 30, w, 3); c.fillRect(0, h - 33, w, 3);
    const r = azar("alfombra"); c.fillStyle = "#e9ecf5"; for (let i = 0; i < 26; i++) { const s = r() < 0.2 ? 4 : 2.5; c.fillRect(r() * w, 44 + r() * (h - 88), s, s); }
    c.fillStyle = "#ffd36b"; c.beginPath(); c.arc(w / 2, h / 2, 9, 0, Math.PI * 2); c.fill();
  });
}
