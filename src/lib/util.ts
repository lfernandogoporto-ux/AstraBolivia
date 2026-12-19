// Fechas y textos. Todo en hora de Bolivia (America/La_Paz) y en español.

const ZONA = "America/La_Paz";

export const hoyISO = () => new Intl.DateTimeFormat("sv-SE", { timeZone: ZONA }).format(new Date());

/** El día (en Bolivia) de una fecha con hora de la base: lo de las 9 de la noche sigue siendo de hoy. */
export const diaDe = (iso: string) => (iso.length <= 10 ? iso : new Intl.DateTimeFormat("sv-SE", { timeZone: ZONA }).format(new Date(iso)));

export function sumarDias(iso: string, dias: number) {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() + dias);
  return d.toISOString().slice(0, 10);
}

export const diasEntre = (desdeISO: string, hastaISO: string) =>
  Math.round((new Date(hastaISO + "T12:00:00").getTime() - new Date(desdeISO + "T12:00:00").getTime()) / 86400000);

export function fechaCorta(iso: string | null | undefined) {
  if (!iso) return "—";
  const d = new Date(iso.length <= 10 ? iso + "T12:00:00" : iso);
  return new Intl.DateTimeFormat("es-BO", { day: "numeric", month: "short", timeZone: ZONA }).format(d).replace(".", "");
}

/** "19 de diciembre de 2026" (con el día de la semana si se pide), para documentos. */
export function fechaDocumento(iso: string, conDia = false) {
  const d = new Date(iso.length <= 10 ? iso + "T12:00:00" : iso);
  return new Intl.DateTimeFormat("es-BO", { ...(conDia ? { weekday: "long" as const } : {}), day: "numeric", month: "long", year: "numeric", timeZone: ZONA }).format(d);
}

export function fechaLarga(iso: string) {
  const d = new Date(iso.length <= 10 ? iso + "T12:00:00" : iso);
  // sin coma: "sábado 19 de diciembre"
  return new Intl.DateTimeFormat("es-BO", { weekday: "long", day: "numeric", month: "long", timeZone: ZONA }).format(d).replace(",", "");
}

export function hora(iso: string) {
  return new Intl.DateTimeFormat("es-BO", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: ZONA }).format(new Date(iso));
}

/** "hace 3 h", "ayer", "hace 5 días" */
export function hace(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "ahora";
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  const d = Math.floor(s / 86400);
  if (d === 1) return "ayer";
  if (d < 30) return `hace ${d} días`;
  return fechaCorta(iso);
}

export function plural(n: number, uno: string, varios: string) {
  return `${n} ${n === 1 ? uno : varios}`;
}

/** La unidad en singular o plural según cuántos: "unidad", "unidades", "paquetes". */
export const unidades = (n: number, u: string | null | undefined) => {
  const t = (u || "unidad").trim();
  if (n === 1 || /s$/i.test(t) || t.includes(".")) return t;
  if (/z$/i.test(t)) return t.slice(0, -1) + "ces";
  return /[lrndj]$/i.test(t) ? t + "es" : t + "s"; // unidad → unidades, par → pares; caja → cajas, kit → kits
};

export const inicial = (nombre: string) =>
  nombre.split(/\s+/).filter((p) => /^[\p{L}\d]/u.test(p)).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");

/** Texto sin tildes y en minúscula para buscar. */
export const plano = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function csv(filas: (string | number | null | undefined)[][]) {
  const esc = (v: string | number | null | undefined) => {
    const s = v == null ? "" : String(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "﻿" + filas.map((f) => f.map(esc).join(",")).join("\r\n");
}

export function descargar(nombre: string, contenido: string, tipo = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const a = document.createElement("a");
  a.href = url; a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Lee un CSV con comillas. Detecta coma o punto y coma. */
export function leerCsv(texto: string): string[][] {
  const t = texto.replace(/^﻿/, "");
  const primera = t.split(/\r?\n/, 1)[0] ?? "";
  const sep = (primera.match(/;/g)?.length ?? 0) > (primera.match(/,/g)?.length ?? 0) ? ";" : ",";
  const filas: string[][] = [];
  let fila: string[] = [], celda = "", comillas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i]!;
    if (comillas) {
      if (c === '"' && t[i + 1] === '"') { celda += '"'; i++; }
      else if (c === '"') comillas = false;
      else celda += c;
    } else if (c === '"') comillas = true;
    else if (c === sep) { fila.push(celda); celda = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      fila.push(celda); celda = "";
      if (fila.some((x) => x.trim() !== "")) filas.push(fila);
      fila = [];
    } else celda += c;
  }
  fila.push(celda);
  if (fila.some((x) => x.trim() !== "")) filas.push(fila);
  return filas;
}

/** "Bs 1.250" o "Bs 12,50" (formato de Bolivia). */
export function bs(n: number) {
  const v = Math.round((Number(n) || 0) * 100) / 100;
  return "Bs " + new Intl.NumberFormat("es-BO", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(v);
}
