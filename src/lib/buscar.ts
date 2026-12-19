// Un solo buscador para todo el sistema. Entiende aunque se escriba mal:
//  1) sin tildes, en cualquier orden, en singular o plural, pegado o separado ("superglue")
//  2) como suena: b/v, s/c/z, ll/y, h muda, k/qu ("tijeraz", "cautin", "lyabe")
//  3) con otro nombre: "desarmador" encuentra el destornillador, "wincha" la cinta métrica
//  4) con letras cambiadas, de más o de menos ("pegameto", "osiloscopio")
// Lo parecido solo sale cuando no hay nada bien escrito, para no llenar la lista de cosas que no son.
import type { Api } from "./datos";
import type { Producto } from "./tipos";
import { plano } from "./util";

const VACIAS = new Set(["de", "del", "la", "el", "los", "las", "un", "una", "para", "con", "en", "y", "o", "a", "por"]);

/** Otros nombres con los que la gente pide las cosas → palabras que sí están en el inventario. */
const OTROS: Record<string, string[]> = {
  desarmador: ["destornillador"], atornillador: ["destornillador"], plumon: ["marcador"], rotulador: ["marcador"], pilot: ["marcador"],
  wincha: ["metrica", "flexometro"], huincha: ["metrica", "flexometro"], metro: ["metrica", "flexometro"], vernier: ["calibre"], calibrador: ["calibre"],
  tester: ["multimetro"], voltimetro: ["multimetro"], soldador: ["cautin"], estano: ["soldar"], tele: ["televisor", "tv"], television: ["televisor", "tv"], pantalla: ["televisor", "tv", "monitor"],
  gotita: ["glue"], pegaloca: ["glue"], cola: ["pegamento"], carpicola: ["pegamento"], uhu: ["pegamento"], goma: ["pegamento"], adhesivo: ["pegamento", "glue"],
  gafas: ["lentes"], anteojos: ["lentes"], barbijo: ["mascara"], mascarilla: ["mascara"], respirador: ["mascara"], brillantina: ["purpurina"], escarcha: ["purpurina"], diamantina: ["purpurina"],
  perno: ["tornillo"], rosca: ["tuerca"], sierra: ["serrucho"], cincel: ["formon"], gubia: ["formon"], prensa: ["sargento"], matafuego: ["extintor"], extinguidor: ["extintor"],
  hexagonal: ["allen"], nozzle: ["boquilla"], beaker: ["precipitado"], libreta: ["cuaderno"], folio: ["hoja"], resma: ["hoja"], asiento: ["silla"], repisa: ["estante"], anaquel: ["estante"],
  drone: ["dji"], dron: ["dji"], pinza: ["alicate"], tenaza: ["alicate"], cordon: ["cable"], cargador: ["cable"], chinche: ["alfiler"], tachuela: ["alfiler"], inyeccion: ["jeringa"], acrilico: ["acrilex"], pintura: ["acrilex", "tempera"],
};

/** Escribe la palabra como suena en español. */
function sonido(p: string) {
  return p.replace(/ch/g, "1").replace(/ph/g, "f").replace(/h/g, "").replace(/qu(?=[ei])/g, "k").replace(/gu(?=[ei])/g, "2").replace(/g(?=[ei])/g, "j").replace(/2/g, "g")
    .replace(/c(?=[ei])/g, "s").replace(/[cq]/g, "k").replace(/ll/g, "y").replace(/v/g, "b").replace(/z/g, "s").replace(/x/g, "s").replace(/([a-z])\1+/g, "$1");
}
/** Sin la marca de plural. */
const singulares = (p: string) => [p, ...(p.length >= 4 && p.endsWith("s") ? [p.slice(0, -1)] : []), ...(p.length >= 6 && p.endsWith("es") ? [p.slice(0, -2)] : [])];

const partir = (t: string) => plano(t).replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);

interface Ficha { palabras: string[]; sonidos: string[]; junto: string }
const memoria = new Map<string, Ficha>();
function ficha(texto: string): Ficha {
  const ya = memoria.get(texto);
  if (ya) return ya;
  const palabras = partir(texto);
  // "CJ-0011" también se encuentra como "cj11"
  for (const m of plano(texto).matchAll(/\b([a-z]+(?:-[a-z]+)*)-0*(\d+)\b/g)) palabras.push(m[1]!.replace(/-/g, "") + m[2]!);
  const f = { palabras, sonidos: palabras.map(sonido), junto: partir(texto).join("") };
  if (memoria.size > 6000) memoria.clear();
  memoria.set(texto, f);
  return f;
}

/** Cuántas letras hay que cambiar, poner, quitar o intercambiar para ir de una palabra a otra (hasta `tope`). */
export function distancia(a: string, b: string, tope = 3): number {
  if (Math.abs(a.length - b.length) > tope) return tope + 1;
  let antes: number[] = [], fila = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const nueva = [i];
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(fila[j]! + 1, nueva[j - 1]! + 1, fila[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, antes[j - 2]! + 1);
      nueva.push(v);
    }
    antes = fila; fila = nueva;
  }
  return fila[b.length]!;
}

interface Pedida { t: string; formas: string[]; sonidos: string[]; otros: string[]; casi: string[]; errores: number }
function pedida(escrita: string): Pedida {
  // "multimetr0": un número metido en una palabra larga es un dedazo, no un código
  const t = /^[a-z0-9]{6,}$/.test(escrita) && escrita.replace(/\D/g, "").length === 1 ? escrita.replace(/[0135]/, (n) => ({ 0: "o", 1: "i", 3: "e", 5: "s" })[n]!) : escrita;
  const formas = singulares(t), s = sonido(t), sonidos = singulares(s);
  const conNumero = /\d/.test(t);
  const errores = conNumero || s.length < 4 ? 0 : s.length <= 5 ? 1 : s.length <= 9 ? 2 : 3;
  const claves = Object.keys(OTROS);
  const otros = claves.filter((k) => sonidos.includes(sonido(k))).flatMap((k) => OTROS[k]!);
  const casi = errores && s.length >= 5 ? claves.filter((k) => distancia(s, sonido(k), 1) <= 1).flatMap((k) => OTROS[k]!) : [];
  return { t, formas, sonidos, otros, casi, errores };
}

/** Qué tan bien calza una palabra en un texto: 0 es perfecto, null es que no está. */
function calza(p: Pedida, f: Ficha, perdona: boolean): number | null {
  let mejor = Infinity;
  const n = p.t.length;
  for (let i = 0; i < f.palabras.length; i++) {
    const w = f.palabras[i]!, s = f.sonidos[i]!;
    if (w === p.t) return 0;
    if (w.startsWith(p.t)) mejor = Math.min(mejor, 0.2);
    else if (p.formas.some((x) => x.length >= 3 && w.startsWith(x))) mejor = Math.min(mejor, 0.3);
    else if (n >= 3 && w.includes(p.t)) mejor = Math.min(mejor, 0.5);
    else if (p.sonidos.some((x) => x.length >= 3 && s.startsWith(x))) mejor = Math.min(mejor, 0.7);
    else if (p.sonidos.some((x) => x.length >= 4 && s.includes(x))) mejor = Math.min(mejor, 0.9);
    else if (p.otros.some((x) => w.startsWith(x))) mejor = Math.min(mejor, 1);
  }
  if (mejor > 0.6 && n >= 4 && f.junto.includes(p.t)) mejor = 0.6;
  if (mejor === Infinity && perdona) {
    for (let i = 0; i < f.palabras.length; i++) {
      const s = f.sonidos[i]!;
      if (p.casi.some((x) => f.palabras[i]!.startsWith(x))) mejor = Math.min(mejor, 2.6);
      if (!p.errores || s.length < 3 || /\d/.test(s)) continue;
      for (const x of p.sonidos) {
        // contra la palabra entera y contra su comienzo, porque quizá todavía está escribiendo
        for (const w of s.length > x.length + 1 ? [s, s.slice(0, x.length), s.slice(0, x.length + 1)] : [s]) {
          const d = distancia(x, w, p.errores);
          if (d > p.errores || (d > 1 && x[0] !== w[0])) continue;
          mejor = Math.min(mejor, 1.5 + d + (w === s ? 0 : 0.3));
        }
      }
    }
  }
  return mejor === Infinity ? null : mejor;
}

export interface Hallado<T> { lista: T[]; /** No estaba escrito así: es lo más parecido. */ parecido: boolean }

/**
 * Busca en una lista y la ordena por lo que mejor calza.
 * `campos` da los textos de cada cosa, del más importante (el nombre) al menos importante.
 */
export function buscar<T>(cosas: readonly T[], q: string, campos: (x: T) => (string | null | undefined)[]): Hallado<T> {
  const todas = partir(q);
  if (!todas.length) return { lista: q.trim() ? [] : [...cosas], parecido: false };
  const utiles = todas.filter((t) => !VACIAS.has(t));
  const pedidas = (utiles.length ? utiles : todas).slice(0, 8).map(pedida);
  const fichas = cosas.map((x) => campos(x).map((c) => (c ? ficha(c) : null)));

  const pasada = (perdona: boolean) => cosas.map((x, i) => {
    let suma = 0, hay = 0;
    for (const p of pedidas) {
      let m = Infinity;
      fichas[i]!.forEach((f, k) => { const c = f && calza(p, f, perdona); if (c != null) m = Math.min(m, c + Math.min(k, 3) * 0.3); });
      if (m < Infinity) { suma += m; hay++; }
    }
    return { x, i, suma, hay };
  });
  type Fila = ReturnType<typeof pasada>[number];
  const ordenar = (l: Fila[]) => l.sort((a, b) => b.hay - a.hay || a.suma - b.suma || a.i - b.i).map((r) => r.x);

  const bien = pasada(false).filter((r) => r.hay === pedidas.length);
  if (bien.length) return { lista: ordenar(bien), parecido: false };

  const flojas = pasada(true);
  const casi = flojas.filter((r) => r.hay === pedidas.length);
  if (casi.length) {
    const tope = Math.min(...casi.map((r) => r.suma)) + 1;
    return { lista: ordenar(casi.filter((r) => r.suma <= tope)), parecido: true };
  }
  // ninguna tiene todas las palabras: se muestran las que tienen más
  const max = Math.max(0, ...flojas.map((r) => r.hay));
  if (pedidas.length > 1 && max > 0) return { lista: ordenar(flojas.filter((r) => r.hay === max)).slice(0, 12), parecido: true };
  return { lista: [], parecido: false };
}

const CLASE = { consumible: "se gasta consumible", reutilizable: "se reutiliza reutilizable", activo: "equipo con código activo" } as const;

/** Por todo lo que se puede encontrar un producto: nombre, descripción, código, categoría, área y dónde está. */
export function camposProducto(api: Api, p: Producto): (string | null | undefined)[] {
  const sub = api.subcategorias.find((s) => s.codigo === p.subcategoria);
  const muebles = p.tipo_bien === "activo" ? (api.activosDeProducto.get(p.codigo) ?? []).map((a) => ({ m: a.mueble_id, caja: null as string | null, cod: a.codigo }))
    : (api.stockDeProducto.get(p.codigo) ?? []).map((s) => ({ m: s.mueble_id, caja: s.caja_id, cod: "" }));
  const lugares = muebles.map(({ m, caja, cod }) => {
    const mu = m ? api.mueble.get(m) : undefined;
    return [cod, mu?.codigo, mu ? api.ambiente.get(mu.ambiente)?.nombre : "", caja ? api.caja.get(caja)?.nombre : ""].filter(Boolean).join(" ");
  }).join(" ");
  return [p.nombre, `${p.especificacion ?? ""} ${p.codigo}`, `${sub?.nombre ?? ""} ${sub?.categoria ?? ""} ${CLASE[p.tipo_bien]} ${p.rama ? api.rama.get(p.rama)?.nombre ?? "" : ""}`, lugares];
}
