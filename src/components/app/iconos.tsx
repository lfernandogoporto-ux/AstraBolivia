// Íconos de la interfaz (trazo, 24 px) e ilustraciones de productos y cajas.
import type { Producto } from "@/lib/tipos";

const TRAZOS = {
  menu: "M4 7h16M4 12h16M4 17h16",
  sol: "M12 16a4 4 0 100-8 4 4 0 000 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
  luna: "M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z",
  girar: "M20 12a8 8 0 11-2.3-5.6M20 4v4h-4",
  capas: "M3 8l9-4 9 4-9 4zM3 12.5l9 4 9-4M3 17l9 4 9-4",
  panel: "M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z",
  plano: "M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14",
  inventario: "M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8",
  prestamos: "M7 7h11l-3-3M17 17H6l3 3M18 7a3 3 0 010 0M4 12h16",
  reponer: "M4 5h2l2 10h10l2-7H8M10 20a1 1 0 100-2 1 1 0 000 2zM17 20a1 1 0 100-2 1 1 0 000 2z",
  kits: "M4 8h16v12H4zM8 8V5a2 2 0 012-2h4a2 2 0 012 2v3M4 13h16",
  personas: "M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20a6.5 6.5 0 0113 0M16 4.5a3.5 3.5 0 010 6.5M18 14a6.5 6.5 0 013.5 6",
  etiquetas: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2M14 18h2v2M18 18h2v2",
  ajustes: "M4 7h10M18 7h2M4 17h2M10 17h10M16 4v6M8 14v6",
  buscar: "M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4",
  mas: "M12 5v14M5 12h14",
  menos: "M5 12h14",
  cerrar: "M6 6l12 12M18 6L6 18",
  check: "M5 12.5l4.5 4.5L19 7.5",
  alerta: "M12 4l9.5 16h-19zM12 10v4.5M12 17.5v.1",
  reloj: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2",
  calendario: "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5M8 14h3M13 14h3M8 17h3",
  carrito: "M3 4h2.5l2.2 10.5h10.6L20.5 7H7M10 19.5a1.2 1.2 0 100-.1M17 19.5a1.2 1.2 0 100-.1",
  campana: "M6 16V11a6 6 0 0112 0v5l1.5 2h-15zM10 20.5a2 2 0 004 0",
  reporte: "M6 3h9l4 4v14H6zM15 3v4h4M9 17v-3M12 17v-6M15 17v-4",
  dinero: "M3 7h18v10H3zM12 14.5a2.500 2.500 0 100-5 2.500 2.500 0 000 5zM6 10v.1M18 14v.1",
  tienda: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  lista: "M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01",
  pin: "M12 21s-7-6.2-7-11.5a7 7 0 0114 0C19 14.800 12 21 12 21zM12 12a2.500 2.500 0 100-5 2.500 2.500 0 000 5z",
  editar: "M4 20l1-4L16.500 4.500a2 2 0 013 3L8 19zM14 7l3 3",
  camara: "M4 8h3l1.500-2.500h7L17 8h3v11H4zM12 17a3.500 3.500 0 100-7 3.500 3.500 0 000 7z",
  descargar: "M12 4v11M7.500 11L12 15.500 16.500 11M5 20h14",
  imprimir: "M7 9V4h10v5M7 17H4v-7h16v7h-3M7 14h10v6H7z",
  der: "M9 5l7 7-7 7",
  izq: "M15 5l-7 7 7 7",
  abajo: "M5 9l7 7 7-7",
  salir: "M10 4H5v16h5M15 8l4 4-4 4M19 12H9",
  tablet: "M5 3h14a1 1 0 011 1v16a1 1 0 01-1 1H5a1 1 0 01-1-1V4a1 1 0 011-1zM11 18h2",
  sinred: "M3 3l18 18M8.500 8.500A10 10 0 004 11.500M12 15a4 4 0 00-3 1.500M12 19.500v.1M16 11.500a10 10 0 00-3-1.400M20 8a15 15 0 00-8-2.500",
  basura: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v6M14 11v6",
  mover: "M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l3 3",
  caja: "M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8",
  info: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v6M12 7.500v.1",
  filtro: "M4 5h16l-6 8v6l-4-2v-4z",
  lupa: "M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4",
  usuario: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0",
  candado: "M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 017 0v3",
  copiar: "M8 8h11v12H8zM5 16V4h11",
  compartir: "M12 4v11M8 8l4-4 4 4M5 13v7h14v-7",
  ojo: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z",
  llave: "M14 10a4 4 0 11-3.500 2L3 19.500V21h3v-2h2v-2h2l1.500-1.500",
} as const;

export type NombreIcono = keyof typeof TRAZOS;

export function Icono({ n, s = 20, className }: { n: NombreIcono; s?: number; className?: string }) {
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d={TRAZOS[n]} />
    </svg>
  );
}

// ---------- ilustraciones de producto ----------
const T = "#1b2440";
const FORMAS: Record<string, (c: string) => React.ReactNode> = {
  hoja: (c) => (<><rect x="14" y="8" width="24" height="30" rx="2" fill={c} stroke={T} strokeWidth="2" transform="rotate(8 26 23)" /><rect x="10" y="10" width="24" height="30" rx="2" fill={c} stroke={T} strokeWidth="2" /><path d="M15 18h14M15 23h14M15 28h9" stroke={T} strokeWidth="1.6" /></>),
  rollo: (c) => (<><rect x="9" y="14" width="30" height="20" fill={c} stroke={T} strokeWidth="2" /><ellipse cx="39" cy="24" rx="4" ry="10" fill={c} stroke={T} strokeWidth="2" /><ellipse cx="39" cy="24" rx="1.5" ry="3.5" fill={T} /></>),
  frasco: (c) => (<><rect x="17" y="8" width="14" height="7" rx="2" fill={T} /><rect x="12" y="15" width="24" height="26" rx="5" fill={c} stroke={T} strokeWidth="2" /><rect x="16" y="22" width="16" height="10" rx="2" fill="#fff" opacity=".8" /></>),
  pega: (c) => (<><rect x="18" y="6" width="12" height="8" rx="2" fill={T} /><rect x="16" y="14" width="16" height="28" rx="4" fill={c} stroke={T} strokeWidth="2" /><rect x="19" y="20" width="10" height="12" rx="2" fill="#fff" opacity=".8" /></>),
  tijera: (c) => (<><path d="M22 26 40 8M26 26 8 8" stroke="#8a93a8" strokeWidth="4" strokeLinecap="round" /><circle cx="16" cy="34" r="7" fill="none" stroke={c} strokeWidth="5" /><circle cx="32" cy="34" r="7" fill="none" stroke={c} strokeWidth="5" /></>),
  bolsa: (c) => (<><path d="M14 16c-4 8-4 18 0 24h20c4-6 4-16 0-24z" fill={c} stroke={T} strokeWidth="2" /><path d="M17 16l3-6h8l3 6" fill="none" stroke={T} strokeWidth="2" /><circle cx="20" cy="29" r="2" fill={T} /><circle cx="27" cy="33" r="2" fill={T} /></>),
  caja: (c) => (<><path d="M8 17 24 10l16 7v18l-16 7-16-7z" fill={c} stroke={T} strokeWidth="2" /><path d="M8 17l16 7 16-7M24 24v18" fill="none" stroke={T} strokeWidth="2" /></>),
  herr: (c) => (<path d="M30 8a8 8 0 0 0-7 11L9 33a3 3 0 0 0 5 5l14-14a8 8 0 0 0 11-7l-5 3-4-4 3-5z" fill={c} stroke={T} strokeWidth="2" />),
  cable: (c) => (<><circle cx="24" cy="24" r="14" fill="none" stroke={c} strokeWidth="5" /><circle cx="24" cy="24" r="7" fill="none" stroke={c} strokeWidth="4" /></>),
  silla: (c) => (<><rect x="12" y="20" width="24" height="6" rx="2" fill={c} stroke={T} strokeWidth="2" /><rect x="11" y="5" width="6" height="16" rx="2" fill={c} stroke={T} strokeWidth="2" /><path d="M14 26v14M34 26v14" stroke={T} strokeWidth="3" /></>),
  tele: (c) => (<><rect x="8" y="12" width="30" height="9" rx="3" fill={c} stroke={T} strokeWidth="2" transform="rotate(-25 23 16)" /><path d="M24 22 16 42M24 22l2 20M24 22l9 20" stroke={T} strokeWidth="2.5" /></>),
  cohete: (c) => (<><path d="M24 4c6 6 8 14 6 26h-12c-2-12 0-20 6-26z" fill={c} stroke={T} strokeWidth="2" /><circle cx="24" cy="17" r="3" fill="#2f6bff" /><path d="M18 26l-6 8h7M30 26l6 8h-7" fill="#e0115f" stroke={T} strokeWidth="2" /></>),
  maleta: (c) => (<><rect x="7" y="15" width="34" height="24" rx="4" fill={c} stroke={T} strokeWidth="2" /><path d="M18 15v-4h12v4" fill="none" stroke={T} strokeWidth="2.500" /></>),
  extintor: (c) => (<><rect x="16" y="14" width="16" height="28" rx="6" fill={c} stroke={T} strokeWidth="2" /><path d="M22 14V9h6l6 3" fill="none" stroke={T} strokeWidth="2.500" /><rect x="19" y="22" width="10" height="8" fill="#fff" /></>),
  marcador: (c) => (<rect x="20" y="4" width="9" height="34" rx="3" fill={c} stroke={T} strokeWidth="2" transform="rotate(35 24 24)" />),
  mesa: (c) => (<><rect x="6" y="14" width="36" height="8" rx="2" fill={c} stroke={T} strokeWidth="2" /><path d="M10 22v18M38 22v18" stroke={T} strokeWidth="3" /></>),
  tvi: (c) => (<><rect x="5" y="10" width="38" height="24" rx="2" fill={c} stroke={T} strokeWidth="2" /><rect x="8" y="13" width="32" height="18" fill="#3a5aa8" /><path d="M20 40h8M24 34v6" stroke={T} strokeWidth="3" /></>),
  martillo: (c) => (<><rect x="21" y="17" width="6" height="27" rx="2.5" fill="#c8894a" stroke={T} strokeWidth="2" /><path d="M8 9h24l7 4v6H8z" fill={c} stroke={T} strokeWidth="2" strokeLinejoin="round" /><path d="M32 9c4 0 7 2 8 4" fill="none" stroke={T} strokeWidth="2" /></>),
  serrucho: (c) => (<><path d="M5 31 33 14v17z" fill={c} stroke={T} strokeWidth="2" strokeLinejoin="round" /><path d="M7 31l2 3 2-3 2 3 2-3 2 3 2-3 2 3 2-3 2 3 2-3 2 3 2-3" fill="none" stroke={T} strokeWidth="1.3" /><path d="M33 11h7a3 3 0 0 1 3 3v16a3 3 0 0 1-3 3h-7z" fill="#e0262e" stroke={T} strokeWidth="2" /><rect x="36.5" y="17" width="3.5" height="10" rx="1.75" fill={T} /></>),
  destornillador: (c) => (<g transform="rotate(45 24 24)"><rect x="19" y="3" width="10" height="18" rx="4" fill={c} stroke={T} strokeWidth="2" /><path d="M21 9h6M21 14h6" stroke={T} strokeWidth="1.2" opacity=".5" /><rect x="22.5" y="21" width="3" height="18" fill="#9aa3b5" stroke={T} strokeWidth="1.4" /><path d="M22.5 39h3l-1.5 5z" fill={T} /></g>),
  alicate: (c) => (<><path d="M21 23 13 43M27 23l8 20" stroke={T} strokeWidth="8" strokeLinecap="round" /><path d="M21 23 13 43M27 23l8 20" stroke={c} strokeWidth="5" strokeLinecap="round" /><path d="M20 25 23 5h2l3 20z" fill="#9aa3b5" stroke={T} strokeWidth="2" strokeLinejoin="round" /><circle cx="24" cy="23" r="3" fill={T} /></>),
  formon: (c) => (<g transform="rotate(35 24 24)"><rect x="19" y="3" width="10" height="16" rx="3.5" fill="#c8894a" stroke={T} strokeWidth="2" /><rect x="21" y="19" width="6" height="4" fill={T} /><path d="M20 23h8v16l-4 4-4-4z" fill={c} stroke={T} strokeWidth="2" strokeLinejoin="round" /></g>),
  escuadra: (c) => (<><path d="M8 7h8v25h25v8H8z" fill={c} stroke={T} strokeWidth="2" strokeLinejoin="round" /><path d="M11 13h3M11 19h3M11 25h3M22 35v3M28 35v3M34 35v3" stroke={T} strokeWidth="1.4" /></>),
  flexometro: (c) => (<><path d="M30 31h14v6H30" fill="#fff6b0" stroke={T} strokeWidth="2" /><path d="M34 31v3M38 31v3M42 31v3" stroke={T} strokeWidth="1.2" /><rect x="5" y="11" width="27" height="27" rx="7" fill={c} stroke={T} strokeWidth="2" /><circle cx="18.5" cy="24.5" r="6.5" fill="#fff" stroke={T} strokeWidth="2" /><circle cx="18.5" cy="24.5" r="2" fill={T} /></>),
  sargento: (c) => (<><path d="M11 7h24v6H17v22h18v6H11z" fill={c} stroke={T} strokeWidth="2" strokeLinejoin="round" /><path d="M29 13v14" stroke={T} strokeWidth="3" /><rect x="24" y="27" width="10" height="4" rx="1" fill="#9aa3b5" stroke={T} strokeWidth="1.5" /><rect x="26" y="15" width="6" height="4" rx="1" fill="#e0262e" stroke={T} strokeWidth="1.5" /></>),
  lija: (c) => (<><rect x="9" y="9" width="30" height="30" rx="2" fill={c} stroke={T} strokeWidth="2" transform="rotate(-6 24 24)" />{[[16, 17], [24, 15], [31, 19], [18, 25], [27, 26], [15, 32], [24, 33], [32, 31]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.3" fill={T} opacity=".55" />)}</>),
  nivel: (c) => (<><rect x="3" y="18" width="42" height="12" rx="3" fill={c} stroke={T} strokeWidth="2" /><rect x="17" y="20.5" width="14" height="7" rx="3.5" fill="#bdf0a8" stroke={T} strokeWidth="1.5" /><circle cx="25" cy="24" r="2" fill="#fff" /><path d="M8 22v4M40 22v4" stroke={T} strokeWidth="1.5" /></>),
  multimetro: (c) => (<><rect x="11" y="4" width="26" height="40" rx="5" fill={c} stroke={T} strokeWidth="2" /><rect x="15" y="8" width="18" height="10" rx="1.5" fill="#c4e8cf" stroke={T} strokeWidth="1.5" /><path d="M18 13h6" stroke={T} strokeWidth="1.5" /><circle cx="24" cy="30" r="6.5" fill="#2a2f3d" stroke={T} strokeWidth="1.5" /><path d="M24 30l3.5-4" stroke="#fff" strokeWidth="2" strokeLinecap="round" /><circle cx="17" cy="40" r="1.6" fill="#e0262e" /><circle cx="31" cy="40" r="1.6" fill={T} /></>),
  cautin: (c) => (<g transform="rotate(40 24 24)"><path d="M23 2h2l1 14h-4z" fill="#9aa3b5" stroke={T} strokeWidth="1.4" /><rect x="20" y="16" width="8" height="22" rx="3.5" fill={c} stroke={T} strokeWidth="2" /><path d="M24 38v4c0 3 4 3 4 6" fill="none" stroke={T} strokeWidth="2" /></g>),
  pistola: (c) => (<><path d="M6 13h29l5 6H21l-2 4h-7z" fill={c} stroke={T} strokeWidth="2" strokeLinejoin="round" /><path d="M14 23l-3 18h9l3-18" fill={c} stroke={T} strokeWidth="2" strokeLinejoin="round" /><path d="M40 16h6" stroke="#d8dee9" strokeWidth="3.5" strokeLinecap="round" /><path d="M20 23c2 3 2 6 0 8" fill="none" stroke={T} strokeWidth="2" /></>),
  lentes: (c) => (<><path d="M5 21h38" stroke={T} strokeWidth="2" /><rect x="6" y="19" width="16" height="12" rx="5" fill={c} stroke={T} strokeWidth="2" /><rect x="26" y="19" width="16" height="12" rx="5" fill={c} stroke={T} strokeWidth="2" /><path d="M10 22l3 3M30 22l3 3" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" /></>),
  allen: (c) => (<><path d="M13 7v27h22" fill="none" stroke={T} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" /><path d="M13 7v27h22" fill="none" stroke={c} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /><path d="M19 13v19h15" fill="none" stroke={c} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" opacity=".7" /></>),
  imp: (c) => (<><rect x="8" y="8" width="32" height="34" rx="3" fill={c} stroke={T} strokeWidth="2" /><rect x="12" y="12" width="24" height="20" fill="#fff" stroke={T} strokeWidth="1.5" /><path d="M22 14v8M18 26h12" stroke="#2ea84a" strokeWidth="3" /></>),
};

const POR_SUB: Record<string, string> = {
  "PAP-HOJ": "hoja", "PAP-ESC": "marcador", "PAP-ADH": "pega", "PAP-ARC": "caja", "ART-DEC": "frasco", "ART-PIN": "frasco", "ART-UTI": "tijera",
  "FER-TOR": "bolsa", "FER-ACC": "bolsa", "FER-PEG": "pega", "HER-MAN": "herr", "HER-ELE": "herr", "HER-MED": "herr", "ELE-COM": "cable", "ELE-CAB": "cable",
  "QUI-VID": "frasco", "AER-EST": "cohete", "AER-AVI": "maleta", "SEG-EPP": "caja", "SEG-EXT": "extintor", "MOB-MES": "mesa", "MOB-SIL": "silla",
  "MOB-ALM": "caja", "INF-PER": "imp", "INF-AUD": "tvi", "OPT-TEL": "tele", "DID-JUE": "caja", "LIM-UTE": "caja",
};
const COLORES: [RegExp, string][] = [
  [/rojo|roja/i, "#e0262e"], [/azul/i, "#2f6bff"], [/amarill/i, "#ffd000"], [/negr/i, "#2a2f3d"], [/blanc/i, "#ffffff"],
  [/verde/i, "#2ea84a"], [/dorad/i, "#d4a017"], [/gris/i, "#b0b6c4"], [/rosa|color/i, "#ff7ab6"],
];
const DEFECTO: Record<string, string> = {
  hoja: "#ffffff", rollo: "#e0262e", frasco: "#f2c200", pega: "#7b3fe4", tijera: "#2f6bff", bolsa: "#9aa4c2", caja: "#c8a06a",
  herr: "#f2c200", cable: "#e0262e", silla: "#2a2f3d", tele: "#e8ecf6", cohete: "#ffffff", maleta: "#2a2f3d", extintor: "#d40000",
  marcador: "#2f6bff", mesa: "#d9b98a", tvi: "#2a2f3d", imp: "#e8ecf6",
  martillo: "#8a93a8", serrucho: "#d3d9e4", destornillador: "#f2c200", alicate: "#e0262e", formon: "#c4cad6", escuadra: "#d3d9e4",
  flexometro: "#f2c200", sargento: "#2f6bff", lija: "#d9b98a", nivel: "#ffd000", multimetro: "#f2c200", cautin: "#2f6bff", pistola: "#2f6bff",
  lentes: "#bfe0ff", allen: "#5a6380",
};

export function tipoIcono(p: Pick<Producto, "nombre" | "subcategoria">) {
  const n = p.nombre.toLowerCase();
  if (/crepe/.test(n)) return "rollo";
  if (/maleta|maletín|estuche/.test(n)) return "maleta";
  if (/impresora/.test(n)) return "imp";
  if (/osciloscopio|monitor|televisor|\btv\b/.test(n)) return "tvi";
  if (/torno/.test(n)) return "herr";
  if (/martillo/.test(n)) return "martillo";
  if (/serrucho|sierra/.test(n)) return "serrucho";
  if (/destornillador/.test(n)) return "destornillador";
  if (/alicate|pinza/.test(n)) return "alicate";
  if (/form[oó]n/.test(n)) return "formon";
  if (/escuadra/.test(n)) return "escuadra";
  if (/flex[oó]metro|cinta m[eé]trica/.test(n)) return "flexometro";
  if (/sargento/.test(n)) return "sargento";
  if (/\blija/.test(n)) return "lija";
  if (/nivel de burbuja|\bnivel\b/.test(n)) return "nivel";
  if (/mult[ií]metro/.test(n)) return "multimetro";
  if (/caut[ií]n/.test(n)) return "cautin";
  if (/pistola/.test(n)) return "pistola";
  if (/lentes|gafas/.test(n)) return "lentes";
  if (/allen/.test(n)) return "allen";
  return POR_SUB[p.subcategoria] ?? "caja";
}

export function IconoProducto({ p, tam = 44, foto = true }: { p: Pick<Producto, "nombre" | "subcategoria" | "foto_url">; tam?: number; foto?: boolean }) {
  if (foto && p.foto_url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={p.foto_url} alt="" width={tam} height={tam} className="ico-foto" style={{ width: tam, height: tam }} />;
  }
  const k = tipoIcono(p);
  const c = COLORES.find(([r]) => r.test(p.nombre))?.[1] ?? DEFECTO[k] ?? "#9aa4c2";
  return <svg width={tam} height={tam} viewBox="0 0 48 48" aria-hidden="true" className="ico-prod">{(FORMAS[k] ?? FORMAS.caja!)(c)}</svg>;
}

// ---------- cajas en perspectiva ----------
function mezclar(hex: string, k: number) {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((x) => x + x).join("") : h, 16);
  const m = (v: number) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return `rgb(${m((n >> 16) & 255)},${m((n >> 8) & 255)},${m(n & 255)})`;
}

export function CajaIso({ color = "#c8a06a", tam = 56, tipo = "caja", fuera = false }: { color?: string | null; tam?: number; tipo?: string; fuera?: boolean }) {
  const c = color ?? "#c8a06a";
  const asa = tipo === "maleta";
  return (
    <svg width={tam} height={tam} viewBox="0 0 48 48" aria-hidden="true" className={fuera ? "caja-iso fuera" : "caja-iso"}>
      {fuera ? (
        <path d="M6 17 24 8l18 9v18l-18 9-18-9z" fill="none" stroke="#5a6380" strokeWidth="1.600" strokeDasharray="3 3" />
      ) : (
        <>
          <ellipse cx="24" cy="43" rx="15" ry="3" fill="#0b1f4b" opacity=".13" />
          <path d="M6 17 24 26v18L6 35z" fill={mezclar(c, -0.12)} stroke={T} strokeWidth="1.600" strokeLinejoin="round" />
          <path d="M24 26 42 17v18L24 44z" fill={mezclar(c, -0.30)} stroke={T} strokeWidth="1.600" strokeLinejoin="round" />
          <path d="M6 17 24 8l18 9-18 9z" fill={mezclar(c, 0.22)} stroke={T} strokeWidth="1.600" strokeLinejoin="round" />
          {asa ? <path d="M19 12.500 24 10l5 2.500" fill="none" stroke={T} strokeWidth="1.800" strokeLinecap="round" /> : <path d="M15 12.500l18 9" stroke={T} strokeWidth="1.200" opacity=".45" />}
          <path d="M12 30l7 3.500" stroke="#fff" strokeWidth="1.800" strokeLinecap="round" opacity=".55" />
        </>
      )}
    </svg>
  );
}
