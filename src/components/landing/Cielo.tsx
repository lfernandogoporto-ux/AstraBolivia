// Cielo nocturno y cordillera, dibujados en SVG (sin imágenes que pesen).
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

// Cresta de montañas por desplazamiento del punto medio: da un perfil de cordillera real, no dientes de sierra.
function cresta(semilla: number, base: number, alto: number, aspereza = 0.56) {
  const r = azar(semilla);
  const n = 128;
  const ys: number[] = new Array(n + 1);
  // picos principales cada 16 tramos, luego se rellenan con detalle cada vez más fino
  for (let i = 0; i <= n; i += 16) ys[i] = base - alto * (0.2 + Math.pow(r(), 0.8) * 0.8);
  let paso = 16;
  let salto = alto * 0.38;
  while (paso > 1) {
    const medio = paso / 2;
    for (let i = medio; i < n; i += paso) {
      ys[i] = (ys[i - medio] + ys[i + medio]) / 2 + (r() - 0.5) * 2 * salto;
    }
    salto *= aspereza;
    paso = medio;
  }
  // tope suave: lo que pasa del alto máximo se comprime en vez de cortarse (sin mesetas planas)
  const tope = base - alto * 1.05;
  return ys.map((y, i) => [(i * 1600) / n, Math.min(base, y < tope ? tope - (tope - y) * 0.35 : y)] as [number, number]);
}

const trazo = (p: [number, number][]) =>
  "M0 900 L" + p.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L") + " L1600 900 Z";

// Línea de nieve irregular: lo que queda por encima de ella se pinta blanco.
function lineaNieve(semilla: number, cresta: [number, number][], base: number, parte: number) {
  const cima = Math.min(...cresta.map(([, y]) => y));
  const altura = cima + (base - cima) * parte;
  const r = azar(semilla);
  const pts = Array.from({ length: 81 }, (_, i) => `${(i * 20).toFixed(0)} ${(altura + (r() - 0.5) * 22).toFixed(1)}`);
  return `M0 0 L1600 0 L${pts.reverse().join(" L")} Z`;
}

export function Andes() {
  const lejos = cresta(11, 770, 210);
  const medio = cresta(29, 830, 150, 0.5);
  const cerca = cresta(5, 885, 85, 0.48);
  return (
    <svg className="andes" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="andes-lejos" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2d529f" />
          <stop offset="0.5" stopColor="#142e6c" />
        </linearGradient>
        <linearGradient id="andes-medio" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.55" stopColor="#14306f" />
          <stop offset="0.85" stopColor="#081536" />
        </linearGradient>
        <linearGradient id="andes-cerca" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.8" stopColor="#0a1b48" />
          <stop offset="1" stopColor="#050b1f" />
        </linearGradient>
        <linearGradient id="andes-nieve" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.6" stopColor="#f4f8ff" />
          <stop offset="0.72" stopColor="#bcd2ff" />
        </linearGradient>
        <clipPath id="andes-nieve-lejos">
          <path d={lineaNieve(41, lejos, 770, 0.3)} />
        </clipPath>
        <clipPath id="andes-nieve-medio">
          <path d={lineaNieve(43, medio, 830, 0.22)} />
        </clipPath>
      </defs>
      <path d={trazo(lejos)} fill="url(#andes-lejos)" />
      <path d={trazo(lejos)} fill="url(#andes-nieve)" clipPath="url(#andes-nieve-lejos)" opacity="0.9" />
      <path d={trazo(medio)} fill="url(#andes-medio)" />
      <path d={trazo(medio)} fill="url(#andes-nieve)" clipPath="url(#andes-nieve-medio)" opacity="0.8" />
      <path d={trazo(cerca)} fill="url(#andes-cerca)" />
    </svg>
  );
}

// La cinta tricolor del logo, como trayectoria de despegue. Una luz la recorre y se apaga al llegar.
export function Trayectoria() {
  const curva = "M-40 860 C 320 820, 640 640, 900 430 S 1330 120, 1500 70";
  return (
    <svg className="trayectoria" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g fill="none" strokeLinecap="round">
        <path d={curva} stroke="#da291c" strokeWidth="7" pathLength={1} transform="translate(0 -7)" />
        <path d={curva} stroke="#f4e400" strokeWidth="7" pathLength={1} />
        <path d={curva} stroke="#007a3d" strokeWidth="7" pathLength={1} transform="translate(0 7)" />
      </g>
      <circle r="9" className="trayectoria-punta" opacity="0">
        <animateMotion dur="1.8s" begin="0.3s" fill="freeze" path={curva} calcMode="spline" keyPoints="0;1" keyTimes="0;1" keySplines="0.65 0 0.35 1" />
        <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.06;0.85;1" dur="1.8s" begin="0.3s" fill="freeze" />
      </circle>
    </svg>
  );
}
