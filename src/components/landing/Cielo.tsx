// Cielo, cordillera y cinta tricolor, dibujados en SVG (sin imágenes que pesen).
import { NaveDibujo } from "./Tripulantes";

function azar(semilla: number) {
  let s = semilla;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function Estrellas({ cantidad = 160, semilla = 7 }: { cantidad?: number; semilla?: number }) {
  const r = azar(semilla);
  const estrellas = Array.from({ length: cantidad }, (_, i) => ({
    x: r() * 1600,
    y: r() * 900,
    t: r() < 0.82 ? 0.6 + r() * 0.7 : 1.3 + r() * 1.1,
    o: 0.25 + r() * 0.65,
    brilla: i % 9 === 0,
    d: (r() * 6).toFixed(2),
  }));
  return (
    <svg className="estrellas" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {estrellas.map((e, i) => (
        <circle
          key={i}
          cx={e.x.toFixed(1)}
          cy={e.y.toFixed(1)}
          r={e.t.toFixed(2)}
          opacity={e.o.toFixed(2)}
          className={e.brilla ? "brilla" : undefined}
          style={e.brilla ? { animationDelay: `${e.d}s` } : undefined}
        />
      ))}
    </svg>
  );
}

// ---------- cordillera ----------
type Punto = [number, number];
const ANCHO = 1600;
const ALTO = 420;
const d = (p: Punto[]) => "M" + p.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L") + "Z";

/** Dónde cruza una ladera cierta altura. La ladera va de la cima hacia abajo. */
function cruza(ladera: Punto[], y: number): Punto {
  for (let i = 1; i < ladera.length; i++) {
    const [x0, y0] = ladera[i - 1]!, [x1, y1] = ladera[i]!;
    if (y1 >= y) return [x0 + ((x1 - x0) * (y - y0)) / Math.max(0.01, y1 - y0), y];
  }
  return ladera[ladera.length - 1]!;
}

/** Un nevado: cara con luz, cara en sombra y la nieve bajando en puntas desde la cima. */
function pico(cx: number, cima: number, izq: number, der: number, semilla: number, nieve: number) {
  const r = azar(semilla);
  const base = ALTO + 10, alto = base - cima, n = 9;
  const ladera = (ancho: number): Punto[] => Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, suelto = i === 0 || i === n ? 0 : (r() - 0.5) * 2;
    return [cx + ancho * Math.pow(t, 0.92) + suelto * Math.abs(ancho) * 0.06, cima + alto * t + suelto * alto * 0.03] as Punto;
  });
  const li = ladera(-izq), ld = ladera(der);
  // el filo que separa la luz de la sombra baja en zigzag
  const filo = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return [cx + (i === 0 ? 0 : der * 0.16 * t + (i % 2 ? 1 : -1) * alto * 0.035 * (0.5 + r())), cima + alto * t] as Punto;
  });
  const corte = cima + alto * nieve;
  const arriba = (l: Punto[]) => l.filter(([, y]) => y < corte);
  const puntas = (a: Punto, b: Punto): Punto[] => Array.from({ length: 5 }, (_, i) => {
    // lenguas de nieve de largo y ancho distintos: si son iguales parece un peine
    const t = (i + 1 + (r() - 0.5) * 0.7) / 6;
    return [a[0] + (b[0] - a[0]) * t, corte + (i % 2 ? -0.5 - r() * 0.5 : 0.25 + r()) * alto * nieve * 0.2] as Punto;
  });
  const ci = cruza(li, corte), cf = cruza(filo, corte), cd = cruza(ld, corte);
  return {
    luz: d([...li, ...[...filo].reverse()]),
    sombra: d([...filo, ...[...ld].reverse()]),
    nieveLuz: d([...arriba(li), ci, ...puntas(ci, cf), cf, ...[...arriba(filo)].reverse()]),
    nieveSombra: d([...arriba(filo), cf, ...puntas(cf, cd), cd, ...[...arriba(ld)].reverse()]),
  };
}

const LEJOS = [[40, 190, 190, 200, 3], [250, 150, 210, 190, 19], [470, 178, 180, 220, 23], [700, 140, 220, 220, 31], [930, 168, 200, 200, 37], [1130, 130, 210, 210, 41], [1350, 165, 200, 190, 47], [1560, 140, 200, 220, 53]] as const;
const CERCA = [[130, 138, 230, 200, 5], [610, 122, 240, 250, 11], [1500, 112, 240, 230, 17], [380, 72, 270, 260, 7], [1230, 96, 250, 230, 29], [905, 44, 300, 290, 13]] as const;

/** Loma suave, para la parte de abajo. */
const loma = (puntos: Punto[]) => {
  let t = `M0 ${ALTO + 10}L${puntos[0]![0]} ${puntos[0]![1]}`;
  for (let i = 1; i < puntos.length; i++) {
    const [x0, y0] = puntos[i - 1]!, [x1, y1] = puntos[i]!, m = (x0 + x1) / 2;
    t += `C${m} ${y0} ${m} ${y1} ${x1} ${y1}`;
  }
  return `${t}L${ANCHO} ${ALTO + 10}Z`;
};

/**
 * La cordillera de Cochabamba de noche. El dibujo entra completo en su caja, así que las cimas
 * nunca se cortan, sea cual sea el ancho de la pantalla.
 */
export function Andes({ id = "andes" }: { id?: string }) {
  const r = azar(61);
  // las luces de la ciudad al pie del cerro
  const luces = Array.from({ length: 90 }, () => { const x = r() * ANCHO; return { x, y: 338 + Math.sin(x / 190) * 12 + r() * 26, o: 0.35 + r() * 0.6, g: r() < 0.16 }; });
  return (
    <svg className="andes" viewBox={`0 0 ${ANCHO} ${ALTO}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        {([["lejos-l", "#35549f", "#1b3273"], ["lejos-s", "#233f86", "#152a63"], ["luz", "#4a6ec4", "#18306f"], ["sombra", "#1f3c86", "#0e2152"], ["nl", "#ffffff", "#dbe8ff"], ["ns", "#b7cdf8", "#8fafe8"], ["loma1", "#10265d", "#0a1a45"], ["loma2", "#0a1840", "#050c24"]] as const).map(([k, a, b]) => (
          <linearGradient key={k} id={`${id}-${k}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient>
        ))}
        <linearGradient id={`${id}-bruma`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7fa6ff" stopOpacity="0" /><stop offset="1" stopColor="#7fa6ff" stopOpacity=".26" /></linearGradient>
      </defs>
      {LEJOS.map(([x, y, a, b, s]) => { const p = pico(x, y, a, b, s, 0.2); return <g key={s} opacity=".85"><path d={p.luz} fill={`url(#${id}-lejos-l)`} /><path d={p.sombra} fill={`url(#${id}-lejos-s)`} /><path d={p.nieveLuz} fill="#b9cdf5" opacity=".8" /><path d={p.nieveSombra} fill="#8aa6df" opacity=".7" /></g>; })}
      <rect x="0" y="150" width={ANCHO} height="200" fill={`url(#${id}-bruma)`} />
      {CERCA.map(([x, y, a, b, s]) => { const p = pico(x, y, a, b, s, 0.34); return <g key={s}><path d={p.luz} fill={`url(#${id}-luz)`} /><path d={p.sombra} fill={`url(#${id}-sombra)`} /><path d={p.nieveLuz} fill={`url(#${id}-nl)`} /><path d={p.nieveSombra} fill={`url(#${id}-ns)`} /></g>; })}
      <rect x="0" y="230" width={ANCHO} height="130" fill={`url(#${id}-bruma)`} />
      <path d={loma([[0, 322], [210, 300], [430, 330], [690, 304], [940, 332], [1190, 300], [1420, 326], [1600, 306]])} fill={`url(#${id}-loma1)`} />
      {luces.map((l, i) => <ellipse key={i} cx={l.x.toFixed(1)} cy={l.y.toFixed(1)} rx={l.g ? 2.2 : 1.3} ry={l.g ? 2.6 : 1.6} fill={l.g ? "#fff3c4" : "#ffc861"} opacity={l.o.toFixed(2)} className={i % 7 === 0 ? "brilla" : undefined} style={i % 7 === 0 ? { animationDelay: `${(i % 5) * 0.9}s` } : undefined} />)}
      <path d={loma([[0, 372], [260, 356], [520, 384], [800, 362], [1080, 386], [1330, 360], [1600, 378]])} fill={`url(#${id}-loma2)`} />
    </svg>
  );
}

// La cinta tricolor del logo, como trayectoria de despegue, con una nave que la recorre una y otra vez.
export function Trayectoria() {
  const curva = "M-40 860 C 320 820, 640 640, 900 430 S 1330 120, 1500 70";
  const vuelo = "M-160 866 C 320 820, 640 640, 900 430 S 1330 120, 1760 -60";
  return (
    <svg className="trayectoria" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g fill="none" strokeLinecap="round" className="trayectoria-cinta">
        <path d={curva} stroke="#da291c" strokeWidth="7" pathLength={1} transform="translate(0 -7)" />
        <path d={curva} stroke="#f4e400" strokeWidth="7" pathLength={1} />
        <path d={curva} stroke="#007a3d" strokeWidth="7" pathLength={1} transform="translate(0 7)" />
      </g>
      <g className="trayectoria-nave" opacity="0">
        <g transform="scale(.62) translate(-130 -70)"><NaveDibujo id="nave-cinta" /></g>
        <animateMotion dur="13s" begin="0.6s" repeatCount="indefinite" path={vuelo} rotate="auto" calcMode="spline" keyPoints="0;1;1" keyTimes="0;0.62;1" keySplines="0.5 0 0.5 1;0 0 1 1" />
        <animate attributeName="opacity" values="1;1;0;0" keyTimes="0;0.62;0.63;1" dur="13s" begin="0.6s" repeatCount="indefinite" />
      </g>
    </svg>
  );
}
