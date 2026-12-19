// Los muebles del edificio para la portada. Es una copia fija con cosas de muestra: la página pública
// no lee la base ni muestra el inventario real.
import type { Datos3D, Item, MuebleDatos } from "@/lib/motor3d";
import type { Caja, TipoMueble } from "@/lib/tipos";

type Extra = { forma?: string; esquina?: string; angulo?: number; niveles?: number[]; dos?: boolean };
type Corto = [codigo: string, tipo: TipoMueble, x: number, y: number, ancho: number, fondo: number, extra?: Extra];

const MUEBLES: Corto[] = [
  ["C-MS1", "mesa", 6, 14, 81, 30], ["C-TB1", "tablero", 93, 50, 5, 40, { niveles: [4, 4, 4] }],
  ["D-M1", "repisa", 4, 7, 12, 26, { niveles: [3, 3, 3, 2], dos: true }], ["D-R1", "repisa_colgada", 19, 2, 20, 6, { niveles: [2, 1, 3] }], ["D-R2", "repisa_colgada", 39.6, 2, 18, 6, { niveles: [2, 1, 3] }], ["D-R3", "repisa_colgada", 58.2, 2, 20, 6, { niveles: [2, 1, 3] }],
  ["D-R4", "repisa_colgada", 48, 92, 15, 6, { niveles: [2, 2, 2], dos: true }], ["D-R5", "repisa_colgada", 64, 92, 15, 6, { niveles: [2, 2, 2], dos: true }], ["D-R6", "repisa_colgada", 80, 92, 15, 6, { niveles: [2, 2, 2], dos: true }], ["D-R7", "repisa_colgada", 18, 92, 14, 6, { niveles: [2, 2, 2] }], ["D-R8", "repisa_colgada", 33, 92, 14, 6, { niveles: [2, 2, 2] }], ["D-Z1", "zona_piso", 5, 39, 10, 26],
  ["G-CJ1", "cajonera", 3, 8, 9, 12, { niveles: [1, 1, 1] }], ["G-MS1", "mesa", 10, 28, 20, 46, { forma: "L", esquina: "tl" }], ["G-MS2", "mesa", 51, 41, 24, 31], ["G-RC1", "repisa_colgada", 91, 20, 7, 50, { niveles: [2] }], ["G-RC2", "repisa_colgada", 3, 62, 7, 24, { niveles: [1] }], ["G-S1", "silla", 13, 45, 3.8, 6], ["G-S2", "silla", 59, 77, 3.8, 6], ["G-TV1", "tv", 24, 44, 2, 9], ["G-TV2", "tv", 71, 50, 2, 11], ["G-TV3", "tv", 94, 74, 3, 18],
  ["M-E1", "estante", 11.7, 11.1, 45, 20, { niveles: [2, 2] }], ["M-E2", "estante", 39.1, 78, 13, 17, { niveles: [2, 2, 1] }], ["M-M1", "mueble", 3, 53, 4, 25, { niveles: [1] }], ["M-MS1", "mesa", 60, 8, 32, 25], ["M-MS2", "mesa", 56, 72, 36, 22], ["M-PZ1", "pizarra", 95, 53, 1.6, 25], ["M-TV1", "tv", 3.5, 58, 3, 15],
  ["O-M1", "mueble", 40, 84, 24, 13, { niveles: [1, 1] }], ["O-MS1", "mesa", 3, 3, 45, 32, { forma: "L", esquina: "br" }], ["O-MS2", "mesa", 52, 3, 45, 32, { forma: "L", esquina: "bl" }], ["O-S1", "silla", 30, 22, 5, 5], ["O-S2", "silla", 47, 42, 5, 5], ["O-S3", "silla", 66, 22, 5, 5], ["O-TV1", "tv", 12, 5, 10, 2], ["O-TV2", "tv", 80, 5, 10, 2],
  ["Q-MS1", "mesa", 33, 17, 30, 61], ["Q-R1", "repisa_colgada", 2, 17, 6, 44, { forma: "gabinete", niveles: [2, 2, 2] }], ["Q-R2", "repisa_colgada", 70, 2, 20, 6, { forma: "gabinete", niveles: [1, 1] }], ["Q-R3", "repisa_colgada", 93, 30, 6, 20, { forma: "gabinete", niveles: [1, 1] }], ["Q-R4", "repisa_colgada", 93, 56, 6, 20, { forma: "gabinete", niveles: [1, 1] }],
  ["R-E1", "repisa_colgada", 4, 1.5, 40, 6, { forma: "V", niveles: [2, 2, 2] }], ["R-MS1", "mesa", 23, 21, 20, 65, { forma: "oval" }], ["R-PZ1", "pizarra", 93, 42, 1.6, 28], ["R-TV1", "tv", 80, 77, 16, 2.5, { angulo: -35 }],
  ...([[13, 33], [13, 49], [14, 65], [31, 14], [28, 80], [44, 35], [44, 51], [59, 30]] as const).map(([x, y], i): Corto => [`R-S${i + 1}`, "silla", x, y, 4.2, 6]),
];

/** Cosas de muestra para que los muebles no se vean vacíos. */
const COSAS: Record<string, string[]> = {
  D: ["Hojas blancas", "Cartulina", "Témpera", "Pegamento en barra", "Tijera", "Marcador", "Papel crepé", "Cuaderno"],
  C: ["Martillo", "Serrucho", "Destornillador", "Alicate", "Llave inglesa", "Escuadra", "Flexómetro", "Formón", "Nivel", "Destornillador plano"],
  Q: ["Probeta", "Vaso de precipitado", "Frasco", "Jeringa", "Lentes de seguridad"],
  M: ["Multímetro", "Telescopio", "Impresora 3D", "Cables", "Osciloscopio"],
};
const COLORES = ["#c8a06a", "#2f6bff", "#dfe9f7", "#2ea84a"];

const caja = (i: number, mueble: string, nombre: string, pos_x: number, pos_y: number): Caja => ({
  id: `demo-caja-${mueble}-${i}`, codigo: `CJ-000${i}`, nombre, tipo: "caja", tamano: "M", medidas: null, color: COLORES[i % COLORES.length]!, foto_url: null, mueble_id: mueble,
  lado: 1, nivel: 1, posicion: i, pos_x, pos_y, fuera_con: null, fuera_desde: null, fuera_vuelve_el: null, ejemplo: true,
});

const TODOS: MuebleDatos[] = MUEBLES.map(([codigo, tipo, x, y, ancho, fondo, e = {}], k) => {
  const letra = codigo[0]!, niveles = e.niveles ?? [], cosas = COSAS[letra];
  const items: Item[] = [];
  if (cosas && ["repisa_colgada", "repisa", "estante", "tablero"].includes(tipo)) {
    niveles.forEach((lugares, n) => { for (let p = 1; p <= lugares; p++) { const i = (k * 3 + n * 2 + p) % cosas.length; items.push({ producto: `demo-${letra}-${i}`, nombre: cosas[i]!, cant: 2 + ((k + p) % 4), nivel: n + 1, pos: p }); } });
  }
  const cajas = codigo === "M-MS1" ? [caja(1, codigo, "Instrumentos", 24, 34), caja(2, codigo, "Tornillos M3", 66, 60)] : codigo === "Q-MS1" ? [caja(1, codigo, "Vidriería", 40, 28)] : codigo === "D-Z1" ? [caja(1, codigo, "Cohetes", 50, 30), caja(2, codigo, "Banners", 50, 70)] : [];
  return {
    m: { id: `demo-${codigo}`, ambiente: letra, codigo, tipo, nombre: null, x, y, ancho, fondo, angulo: e.angulo ?? null, niveles, dos_lados: !!e.dos, forma: e.forma ?? null, esquina: e.esquina ?? null, activo_codigo: null, ejemplo: true },
    unidades: items.reduce((n, i) => n + i.cant, 0), items, alerta: false, cajas, activos: [],
  };
});

/** Todo el edificio, o un cuarto por dentro. */
export function datosDemo(letra: string | null): Datos3D {
  return { modo: letra ? "cuarto" : "edificio", letra: letra ?? undefined, muebles: letra ? TODOS.filter((x) => x.m.ambiente === letra) : TODOS, resumen: {}, selId: null, diseno: false, publico: true };
}

/** Códigos de los muebles de un cuarto donde se guarda algo. */
export const codigosDe = (letra: string) => MUEBLES.filter(([c, tipo]) => c[0] === letra && !["silla", "tv", "pizarra"].includes(tipo)).map(([c]) => c);
