"use client";

import { useEffect, useRef } from "react";
import { useTema, type Tema } from "@/lib/tema";

const PALETAS = {
  oscuro: {
    fondo: ["#040a1c", "#0a1a45", "#120f33"], nebulosa: ["47,107,255", "122,90,248", "224,17,95", "90,170,255"], nebAlfa: [0.05, 0.13],
    polvo: "255,255,255", polvoAlfa: [0.08, 0.5], franja: "rgba(4,8,24,.35)",
    halo: "rgba(90,140,255,.22)", planeta: ["#7fa6ff", "#2f4fb0", "#0c1640"], anillo: "rgba(200,215,255,.35)",
    estrellas: ["#ffffff", "#ffd9a8", "#a8c4ff"], estrellaAlfa: 1, fugaz: "255,255,255", estela: ["#ffd3a1", "#8fb4ff"],
  },
  claro: {
    fondo: ["#e9f0ff", "#f3edff", "#fff2f7"], nebulosa: ["120,150,255", "176,140,255", "255,150,200", "130,200,255"], nebAlfa: [0.12, 0.26],
    polvo: "60,70,150", polvoAlfa: [0.04, 0.22], franja: "rgba(255,255,255,.5)",
    halo: "rgba(120,150,255,.28)", planeta: ["#dfe7ff", "#8ea6ff", "#4a5fc0"], anillo: "rgba(80,100,200,.45)",
    estrellas: ["#3a4aa8", "#7a5af8", "#e0115f"], estrellaAlfa: 0.55, fugaz: "70,90,210", estela: ["#ff9f6b", "#7a8cff"],
  },
};

/**
 * Fondo de la app: galaxia, estrellas que titilan, estrellas fugaces y una nave de ASTRA que cruza
 * la pantalla de vez en cuando. Es un canvas fijo detrás de todo; se queda quieto si el equipo
 * pide menos movimiento y se pausa cuando la pestaña no se ve.
 */
export function FondoEspacio({ calmo = false, fijo, sinPlaneta = false }: { calmo?: boolean; /** Siempre con este tema, aunque la persona use otro. */ fijo?: Tema; sinPlaneta?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const elegido = useTema();
  const tema = fijo ?? elegido;

  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const ctx = cv.getContext("2d"); if (!ctx) return;
    const P = PALETAS[tema];
    const quieto = calmo || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, dpr = 1, raf = 0, ultimo = 0, vivo = true;
    let galaxia: HTMLCanvasElement | null = null;
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    type Estrella = { x: number; y: number; r: number; capa: number; fase: number; vel: number; color: string };
    let estrellas: Estrella[] = [];
    type Fugaz = { x: number; y: number; vx: number; vy: number; vida: number; max: number };
    const fugaces: Fugaz[] = [];
    type Nave = { x0: number; y0: number; x1: number; y1: number; cx: number; cy: number; t: number; dur: number; escala: number; estela: { x: number; y: number; v: number }[] };
    let nave: Nave | null = null;
    let proximaNave = 4 + Math.random() * 6, proximaFugaz = 2 + Math.random() * 4;
    const azar = (a: number, b: number) => a + Math.random() * (b - a);

    function pintarGalaxia() {
      galaxia = document.createElement("canvas"); galaxia.width = w * dpr; galaxia.height = h * dpr;
      const g = galaxia.getContext("2d")!; g.scale(dpr, dpr);
      const fondo = g.createLinearGradient(0, 0, w, h);
      fondo.addColorStop(0, P.fondo[0]!); fondo.addColorStop(0.45, P.fondo[1]!); fondo.addColorStop(1, P.fondo[2]!);
      g.fillStyle = fondo; g.fillRect(0, 0, w, h);
      // banda de la Vía Láctea en diagonal
      g.save(); g.translate(w * 0.55, h * 0.45); g.rotate(-0.42);
      const L = Math.hypot(w, h);
      for (let i = 0; i < 26; i++) {
        const x = azar(-L / 2, L / 2), y = azar(-h * 0.08, h * 0.08), r = azar(L * 0.06, L * 0.16);
        const col = P.nebulosa[i % 4]!;
        const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, `rgba(${col},${azar(P.nebAlfa[0]!, P.nebAlfa[1]!)})`); rg.addColorStop(1, `rgba(${col},0)`);
        g.fillStyle = rg; g.beginPath(); g.ellipse(x, y, r, r * 0.45, 0, 0, Math.PI * 2); g.fill();
      }
      // polvo de estrellas de la banda
      for (let i = 0; i < Math.min(2600, (w * h) / 500); i++) {
        const x = azar(-L / 2, L / 2), y = (Math.random() + Math.random() + Math.random() - 1.5) * h * 0.12;
        g.fillStyle = `rgba(${P.polvo},${azar(P.polvoAlfa[0]!, P.polvoAlfa[1]!)})`; g.fillRect(x, y, azar(0.4, 1.1), azar(0.4, 1.1));
      }
      // líneas oscuras de polvo
      g.strokeStyle = P.franja; g.lineWidth = 18; g.filter = "blur(10px)";
      g.beginPath(); g.moveTo(-L / 2, 6); g.bezierCurveTo(-L / 6, -20, L / 6, 30, L / 2, -4); g.stroke(); g.filter = "none";
      g.restore();
      if (sinPlaneta) return;
      // planeta lejano y su brillo
      // en el celular va más abajo y tenue: arriba quedaba justo detrás del texto
      const celular = w < 700;
      g.globalAlpha = celular ? 0.5 : 1;
      const px = w * 0.86, py = h * (celular ? 0.7 : 0.18), pr = Math.max(28, Math.min(w, h) * 0.06);
      const halo = g.createRadialGradient(px, py, pr * 0.8, px, py, pr * 2.4); halo.addColorStop(0, P.halo); halo.addColorStop(1, "rgba(90,140,255,0)");
      g.fillStyle = halo; g.beginPath(); g.arc(px, py, pr * 2.4, 0, Math.PI * 2); g.fill();
      const pl = g.createRadialGradient(px - pr * 0.4, py - pr * 0.4, pr * 0.1, px, py, pr); pl.addColorStop(0, P.planeta[0]!); pl.addColorStop(0.6, P.planeta[1]!); pl.addColorStop(1, P.planeta[2]!);
      g.fillStyle = pl; g.beginPath(); g.arc(px, py, pr, 0, Math.PI * 2); g.fill();
      g.strokeStyle = P.anillo; g.lineWidth = 2; g.beginPath(); g.ellipse(px, py, pr * 1.7, pr * 0.42, -0.35, 0, Math.PI * 2); g.stroke();
      g.globalAlpha = 1;
    }

    function medir() {
      dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      w = window.innerWidth; h = window.innerHeight;
      cv!.width = Math.round(w * dpr); cv!.height = Math.round(h * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(340, (w * h) / 5200));
      estrellas = Array.from({ length: n }, () => {
        const capa = Math.random() < 0.6 ? 0 : Math.random() < 0.75 ? 1 : 2;
        return { x: Math.random() * w, y: Math.random() * h, r: [0.6, 1.1, 1.7][capa]! * azar(0.7, 1.2), capa, fase: Math.random() * 6.28, vel: azar(0.6, 2.2), color: Math.random() < 0.12 ? P.estrellas[1]! : Math.random() < 0.2 ? P.estrellas[2]! : P.estrellas[0]! };
      });
      pintarGalaxia();
      if (quieto) dibujar(0, 0);
    }

    function lanzarNave() {
      const lado = Math.floor(Math.random() * 4), m = 80;
      const p = (s: number) => (s === 0 ? [-m, azar(h * 0.1, h * 0.8)] : s === 1 ? [w + m, azar(h * 0.1, h * 0.8)] : s === 2 ? [azar(w * 0.1, w * 0.9), -m] : [azar(w * 0.1, w * 0.9), h + m]) as [number, number];
      const [x0, y0] = p(lado), [x1, y1] = p(lado === 0 ? 1 : lado === 1 ? 0 : lado === 2 ? 3 : 2);
      nave = { x0, y0, x1, y1, cx: (x0 + x1) / 2 + azar(-w * 0.2, w * 0.2), cy: (y0 + y1) / 2 + azar(-h * 0.2, h * 0.2), t: 0, dur: azar(7, 11), escala: azar(0.7, 1.15), estela: [] };
    }
    const enCurva = (n: Nave, t: number) => { const u = 1 - t; return [u * u * n.x0 + 2 * u * t * n.cx + t * t * n.x1, u * u * n.y0 + 2 * u * t * n.cy + t * t * n.y1] as const; };

    function pintarNave(x: number, y: number, ang: number, s: number, tiempo: number) {
      const c = ctx!; c.save(); c.translate(x, y); c.rotate(ang); c.scale(s, s);
      // llama del motor
      const largo = 26 + Math.sin(tiempo * 40) * 5;
      const fl = c.createLinearGradient(-18, 0, -18 - largo, 0); fl.addColorStop(0, "rgba(255,240,200,.95)"); fl.addColorStop(0.35, "rgba(255,140,60,.8)"); fl.addColorStop(1, "rgba(224,17,95,0)");
      c.fillStyle = fl; c.beginPath(); c.moveTo(-16, -5); c.quadraticCurveTo(-18 - largo, 0, -16, 5); c.closePath(); c.fill();
      // alas
      c.fillStyle = "#1d3a8a"; c.beginPath(); c.moveTo(-6, -6); c.lineTo(-16, -16); c.lineTo(-10, -6); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(-6, 6); c.lineTo(-16, 16); c.lineTo(-10, 6); c.closePath(); c.fill();
      // cuerpo
      const cuerpo = c.createLinearGradient(0, -7, 0, 7); cuerpo.addColorStop(0, "#ffffff"); cuerpo.addColorStop(1, "#b9c4dc");
      c.fillStyle = cuerpo; c.beginPath(); c.moveTo(22, 0); c.quadraticCurveTo(14, -8, -14, -6.5); c.lineTo(-17, 0); c.lineTo(-14, 6.5); c.quadraticCurveTo(14, 8, 22, 0); c.fill();
      c.fillStyle = "#e0115f"; c.fillRect(-8, -6.2, 3.5, 12.4);
      c.fillStyle = "#7fd0ff"; c.beginPath(); c.ellipse(10, -1, 4, 2.6, 0, 0, Math.PI * 2); c.fill();
      // luz de navegación
      if (Math.sin(tiempo * 6) > 0.3) { c.fillStyle = "#59ff9c"; c.beginPath(); c.arc(-14, -15, 1.6, 0, Math.PI * 2); c.fill(); }
      c.restore();
    }

    function dibujar(tiempo: number, dt: number) {
      const c = ctx!;
      mouse.x += (mouse.tx - mouse.x) * 0.04; mouse.y += (mouse.ty - mouse.y) * 0.04;
      if (galaxia) c.drawImage(galaxia, 0, 0, w, h); else { c.fillStyle = "#0a1a45"; c.fillRect(0, 0, w, h); }
      // estrellas en tres capas, con un poco de paralaje
      for (const e of estrellas) {
        const k = (e.capa + 1) * 6;
        if (!quieto) { e.x -= dt * (e.capa + 1) * 1.6; if (e.x < -4) { e.x = w + 4; e.y = Math.random() * h; } }
        const x = e.x + mouse.x * k, y = e.y + mouse.y * k;
        const brillo = quieto ? 0.8 : 0.55 + 0.45 * Math.sin(tiempo * e.vel + e.fase);
        c.globalAlpha = brillo * P.estrellaAlfa; c.fillStyle = e.color;
        c.beginPath(); c.arc(x, y, e.r, 0, Math.PI * 2); c.fill();
        if (e.capa === 2 && brillo > 0.85) { c.globalAlpha = (brillo - 0.85) * 3; c.fillRect(x - e.r * 3, y - 0.3, e.r * 6, 0.6); c.fillRect(x - 0.3, y - e.r * 3, 0.6, e.r * 6); }
      }
      c.globalAlpha = 1;
      if (quieto) return;
      // estrellas fugaces
      proximaFugaz -= dt;
      if (proximaFugaz <= 0) { proximaFugaz = azar(3, 8); const a = azar(0.3, 0.7); fugaces.push({ x: azar(w * 0.2, w), y: azar(0, h * 0.5), vx: -Math.cos(a) * 900, vy: Math.sin(a) * 900, vida: 0, max: azar(0.5, 0.9) }); }
      for (let i = fugaces.length - 1; i >= 0; i--) {
        const f = fugaces[i]!; f.vida += dt; f.x += f.vx * dt; f.y += f.vy * dt;
        const a = Math.max(0, 1 - f.vida / f.max);
        const gr = c.createLinearGradient(f.x, f.y, f.x - f.vx * 0.12, f.y - f.vy * 0.12); gr.addColorStop(0, `rgba(${P.fugaz},${a})`); gr.addColorStop(1, `rgba(${P.fugaz},0)`);
        c.strokeStyle = gr; c.lineWidth = 1.6; c.beginPath(); c.moveTo(f.x, f.y); c.lineTo(f.x - f.vx * 0.12, f.y - f.vy * 0.12); c.stroke();
        if (f.vida > f.max) fugaces.splice(i, 1);
      }
      // la nave
      proximaNave -= dt;
      if (!nave && proximaNave <= 0) lanzarNave();
      if (nave) {
        nave.t += dt / nave.dur;
        const [x, y] = enCurva(nave, Math.min(1, nave.t)), [x2, y2] = enCurva(nave, Math.min(1, nave.t + 0.01));
        const ang = Math.atan2(y2 - y, x2 - x);
        nave.estela.push({ x: x - Math.cos(ang) * 18 * nave.escala, y: y - Math.sin(ang) * 18 * nave.escala, v: 1 });
        for (const p of nave.estela) p.v -= dt * 0.9;
        nave.estela = nave.estela.filter((p) => p.v > 0);
        for (const p of nave.estela) { c.globalAlpha = p.v * 0.5; c.fillStyle = p.v > 0.7 ? P.estela[0]! : P.estela[1]!; c.beginPath(); c.arc(p.x, p.y, 1.8 * p.v * nave.escala + 0.4, 0, Math.PI * 2); c.fill(); }
        c.globalAlpha = 1;
        pintarNave(x, y, ang, nave.escala, tiempo);
        if (nave.t >= 1 && !nave.estela.length) { nave = null; proximaNave = azar(9, 18); }
      }
    }

    function cuadro(ms: number) {
      if (!vivo) return;
      raf = requestAnimationFrame(cuadro);
      if (document.hidden) { ultimo = ms; return; }
      const dt = Math.min(0.05, (ms - ultimo) / 1000 || 0);
      if (dt < 1 / 45) return; // unas 45 imágenes por segundo bastan
      ultimo = ms; dibujar(ms / 1000, dt);
    }
    const alMover = (e: PointerEvent) => { mouse.tx = (e.clientX / w - 0.5) * 2; mouse.ty = (e.clientY / h - 0.5) * 2; };

    medir();
    window.addEventListener("resize", medir);
    if (!quieto) { window.addEventListener("pointermove", alMover, { passive: true }); raf = requestAnimationFrame(cuadro); }
    return () => { vivo = false; cancelAnimationFrame(raf); window.removeEventListener("resize", medir); window.removeEventListener("pointermove", alMover); };
  }, [calmo, tema, sinPlaneta]);

  return <canvas ref={ref} className={`fondo-espacio ${tema}`} aria-hidden="true" />;
}
