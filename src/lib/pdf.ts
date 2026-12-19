// PDF que se descargan directo (sin pasar por la ventana de imprimir): hojas de etiquetas QR y el reporte del mes.
// jsPDF se carga solo cuando alguien aprieta el botón, para no hacer más pesada la app.
import type { jsPDF } from "jspdf";
import qrcode from "qrcode-generator";

type RGB = [number, number, number];
const C = {
  tinta: [13, 21, 48] as RGB,
  suave: [90, 99, 128] as RGB,
  linea: [221, 226, 238] as RGB,
  tiza: [243, 245, 250] as RGB,
  orbita: [47, 107, 255] as RGB,
  orbitaSuave: [230, 238, 255] as RGB,
  mal: [196, 43, 43] as RGB,
  aviso: [154, 91, 0] as RGB,
  corte: [190, 196, 212] as RGB,
  rojo: [213, 43, 30] as RGB,
  amarillo: [244, 205, 0] as RGB,
  verde: [0, 121, 52] as RGB,
};
const PT = 0.3528; // mm por punto

/** Las letras base del PDF solo traen Latin-1: cambia lo demás por algo parecido para que no salgan símbolos raros. */
export function limpio(t: string) {
  return String(t ?? "")
    .replace(/[\u00a0\u2007\u202f]/g, " ")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[^\x20-\x7e\u00a1-\u00ff]/g, "");
}

async function nuevoDoc(titulo: string, horizontal = false) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: horizontal ? "landscape" : "portrait", compress: true });
  doc.setProperties({ title: limpio(titulo), author: "ASTRA Bolivia", creator: "ASTRA Bolivia · Inventario" });
  return doc;
}

type Logo = { data: string; ancho: number; alto: number };
async function logoPng(): Promise<Logo | null> {
  try {
    const img = new Image();
    img.src = "/logo-astra.webp";
    await img.decode();
    const lienzo = document.createElement("canvas");
    lienzo.width = img.naturalWidth; lienzo.height = img.naturalHeight;
    lienzo.getContext("2d")!.drawImage(img, 0, 0);
    return { data: lienzo.toDataURL("image/png"), ancho: img.naturalWidth, alto: img.naturalHeight };
  } catch { return null; }
}

const relleno = (d: jsPDF, c: RGB) => d.setFillColor(c[0], c[1], c[2]);
const trazo = (d: jsPDF, c: RGB) => d.setDrawColor(c[0], c[1], c[2]);
const letra = (d: jsPDF, c: RGB, tam: number, estilo: "normal" | "bold" = "normal") => { d.setTextColor(c[0], c[1], c[2]); d.setFontSize(tam); d.setFont("helvetica", estilo); };

/** QR dibujado con cuadritos (vector): sale nítido a cualquier tamaño y en cualquier impresora. */
function qr(d: jsPDF, texto: string, x: number, y: number, lado: number) {
  const q = qrcode(0, "M"); q.addData(texto); q.make();
  const n = q.getModuleCount(), m = lado / n;
  d.setFillColor(0, 0, 0);
  for (let f = 0; f < n; f++) {
    let c = 0;
    while (c < n) {
      if (!q.isDark(f, c)) { c++; continue; }
      let fin = c;
      while (fin < n && q.isDark(f, fin)) fin++;
      d.rect(x + c * m, y + f * m, (fin - c) * m + 0.02, m + 0.02, "F");
      c = fin;
    }
  }
}

function tricolor(d: jsPDF, x: number, y: number, ancho: number, alto: number) {
  const t = ancho / 3;
  relleno(d, C.rojo); d.rect(x, y, t, alto, "F");
  relleno(d, C.amarillo); d.rect(x + t, y, t, alto, "F");
  relleno(d, C.verde); d.rect(x + 2 * t, y, ancho - 2 * t, alto, "F");
}

/** Parte el texto en líneas que caben y corta con "..." si no entra. */
function lineas(d: jsPDF, t: string, ancho: number, max: number): string[] {
  const ls: string[] = d.splitTextToSize(limpio(t), ancho);
  if (ls.length <= max) return ls;
  const out = ls.slice(0, max);
  let u = out[max - 1]!;
  while (u.length && d.getTextWidth(u + "...") > ancho) u = u.slice(0, -1);
  out[max - 1] = u.trimEnd() + "...";
  return out;
}
const corto = (d: jsPDF, t: string, ancho: number) => lineas(d, t, ancho, 1)[0] ?? "";

/** Achica la letra hasta que el texto quepa en una línea. */
function ajustar(d: jsPDF, t: string, ancho: number, tam: number, min: number) {
  let s = tam;
  d.setFontSize(s);
  while (s > min && d.getTextWidth(t) > ancho) { s -= 0.5; d.setFontSize(s); }
  return s;
}

/* ---------------------------------------------------------------- etiquetas */

export type Etiqueta = { codigo: string; titulo: string; lugar?: string; url: string };
export type TamEtiqueta = "chica" | "grande";
export const HOJA: Record<TamEtiqueta, { cols: number; filas: number; texto: string }> = {
  chica: { cols: 3, filas: 8, texto: "24 por hoja" },
  grande: { cols: 2, filas: 5, texto: "10 por hoja" },
};

export async function pdfEtiquetas(items: Etiqueta[], tam: TamEtiqueta, nombre: string, titulo = "Etiquetas ASTRA") {
  const d = await nuevoDoc(titulo);
  const { cols, filas } = HOJA[tam];
  const mx = 8, my = 10, W = 210, H = 297;
  const cw = (W - mx * 2) / cols, ch = (H - my * 2) / filas, porHoja = cols * filas;
  const hojas = Math.ceil(items.length / porHoja);
  items.forEach((e, i) => {
    if (i && i % porHoja === 0) d.addPage();
    const k = i % porHoja;
    etiqueta(d, e, mx + (k % cols) * cw, my + Math.floor(k / cols) * ch, cw, ch, tam);
    if (k === porHoja - 1 || i === items.length - 1) {
      letra(d, C.suave, 6.5);
      d.text(limpio(`${titulo} · hoja ${Math.floor(i / porHoja) + 1} de ${hojas} · corta por las líneas punteadas`), W / 2, H - 4, { align: "center" });
    }
  });
  d.save(nombre);
}

function etiqueta(d: jsPDF, e: Etiqueta, x: number, y: number, w: number, h: number, tam: TamEtiqueta) {
  const g = tam === "grande";
  const pad = g ? 4.5 : 3;
  // línea de corte
  d.setLineDashPattern([1.2, 1.2], 0); d.setLineWidth(0.2); trazo(d, C.corte);
  d.rect(x, y, w, h, "S");
  d.setLineDashPattern([], 0);

  const lado = Math.min(h - pad * 2, w * (g ? 0.44 : 0.45));
  qr(d, e.url, x + pad, y + (h - lado) / 2, lado);

  const tx = x + pad + lado + pad * 0.9, tw = x + w - pad - tx;
  let ty = y + pad + (g ? 2.6 : 1.9);
  // marca
  letra(d, C.orbita, g ? 7 : 5.5, "bold"); d.setCharSpace(g ? 0.35 : 0.25);
  d.text("ASTRA BOLIVIA", tx, ty);
  d.setCharSpace(0);
  tricolor(d, tx, ty + (g ? 1.4 : 1.0), g ? 12 : 8, g ? 0.9 : 0.7);
  ty += g ? 8 : 5.6;
  // código
  letra(d, C.tinta, 0, "bold");
  const tc = ajustar(d, limpio(e.codigo), tw, g ? 16 : 10.5, 6);
  d.text(limpio(e.codigo), tx, ty);
  ty += tc * PT * 0.5 + (g ? 3.4 : 2.4);
  // nombre
  const tn = g ? 10.5 : 7.4;
  letra(d, C.tinta, tn);
  const ln = lineas(d, e.titulo, tw, 3);
  d.text(ln, tx, ty, { lineHeightFactor: 1.15 });
  // dónde va, abajo
  if (e.lugar) {
    const tl = g ? 7.8 : 6;
    letra(d, C.suave, tl);
    const ll = lineas(d, e.lugar, tw, 2);
    d.text(ll, tx, y + h - pad - (ll.length - 1) * tl * PT * 1.15, { lineHeightFactor: 1.15 });
  }
}

/* ---------------------------------------------------------------- reporte */

export type DatosReporte = {
  titulo: string;
  hecho: string;
  dinero: { etiqueta: string; valor: string; nota: string }[];
  numeros: { etiqueta: string; valor: number; mal?: boolean }[];
  areas: { nombre: string; n: number; bs?: string }[];
  top: { nombre: string; codigo: string; n: number }[];
  quienes: { nombre: string; n: number }[];
  compras: { fecha: string; producto: string; detalle: string; total: string }[];
  gastado: string;
  movimientos: { fecha: string; tipo: string; producto: string; cantidad: number; para: string; area: string }[];
  vacio: boolean;
};

/** Celda de tabla: texto solo, o con color y negrita. */
export type Celda = string | { t: string; color?: RGB; negrita?: boolean; casilla?: boolean };
type Col = { t: string; w: number; al?: "left" | "right" | "center" };
const textoDe = (c: Celda | undefined) => (c == null ? "" : typeof c === "string" ? c : c.t);

/** Hoja A4 con la marca de ASTRA: cabecera, secciones, tablas que siguen en la hoja siguiente y pie con páginas. */
class Maqueta {
  y = 0;
  readonly M = 16; readonly PIE = 16; readonly W: number; readonly H: number; readonly A: number;
  constructor(readonly d: jsPDF, readonly titulo: string, readonly logo: Logo | null, horizontal = false) {
    this.W = horizontal ? 297 : 210; this.H = horizontal ? 210 : 297; this.A = this.W - this.M * 2;
  }

  nuevaHoja() {
    const { d } = this;
    d.addPage();
    tricolor(d, 0, 0, this.W, 1.6);
    letra(d, C.suave, 8); d.text(limpio(`${this.titulo} (sigue)`), this.M, 11);
    this.y = 18;
  }
  espacio(alto: number) { if (this.y + alto > this.H - this.PIE) this.nuevaHoja(); }

  /** Franja tricolor, logo y nombre; a la derecha, hasta dos líneas (fecha, número). */
  cabecera(derecha: string[]) {
    const { d, M, W } = this;
    tricolor(d, 0, 0, W, 2.6);
    const y = 12;
    let bx = M;
    if (this.logo) { const alto = 13, ancho = (this.logo.ancho / this.logo.alto) * alto; d.addImage(this.logo.data, "PNG", M, y - 1, ancho, alto); bx = M + ancho + 3.5; }
    letra(d, C.orbita, 9, "bold"); d.setCharSpace(0.4); d.text("ASTRA BOLIVIA", bx, y + 4.5); d.setCharSpace(0);
    letra(d, C.suave, 8.5); d.text("Maker Space · Academy · Rocket Lab · Observatorio", bx, y + 9.3);
    derecha.forEach((t, i) => { letra(d, i ? C.suave : C.tinta, i ? 8.5 : 9, i ? "normal" : "bold"); d.text(limpio(t), W - M, y + 4.5 + i * 4.8, { align: "right" }); });
    this.y = y + 22;
  }

  titular(titulo: string, bajada?: string) {
    const { d, M } = this;
    letra(d, C.tinta, 22, "bold"); d.text(limpio(titulo), M, this.y);
    this.y += 6.5;
    if (bajada) { letra(d, C.suave, 9.5); const ls = lineas(d, bajada, this.A, 3); d.text(ls, M, this.y, { lineHeightFactor: 1.35 }); this.y += ls.length * 4.6; }
    this.y += 3.5;
  }

  seccion(titulo: string, nota = "", alto = 30) {
    const { d, M, W } = this;
    this.espacio(alto + 12);
    letra(d, C.tinta, 12, "bold"); d.text(limpio(titulo), M, this.y + 4);
    if (nota) { letra(d, C.suave, 8.5); d.text(limpio(nota), W - M, this.y + 4, { align: "right" }); }
    trazo(d, C.linea); d.setLineWidth(0.3); d.line(M, this.y + 6.5, W - M, this.y + 6.5);
    this.y += 10;
  }

  /** Recuadros grandes con una cifra (plata, conteos). */
  recuadros(items: { etiqueta: string; valor: string; nota: string; color?: RGB }[]) {
    const { d, M, A } = this;
    const n = items.length, gap = 4, bw = (A - gap * (n - 1)) / n, bh = 23, y = this.y;
    items.forEach((x, i) => {
      const px = M + i * (bw + gap), col = x.color ?? C.orbita;
      relleno(d, C.tiza); trazo(d, C.linea); d.setLineWidth(0.3); d.roundedRect(px, y, bw, bh, 2.2, 2.2, "FD");
      relleno(d, col); d.roundedRect(px, y, 1.4, bh, 0.7, 0.7, "F");
      letra(d, C.suave, 7.5, "bold"); d.text(corto(d, x.etiqueta.toUpperCase(), bw - 8), px + 5, y + 6.5);
      letra(d, x.color ?? C.tinta, 0, "bold"); ajustar(d, limpio(x.valor), bw - 8, 16, 9); d.text(limpio(x.valor), px + 5, y + 14.5);
      letra(d, C.suave, 7.5); d.text(corto(d, x.nota, bw - 8), px + 5, y + 19.8);
    });
    this.y += bh + 5;
  }

  /** Tira de números chicos lado a lado. */
  numeros(items: { etiqueta: string; valor: number; mal?: boolean }[]) {
    const { d, M, A } = this;
    const n = items.length, cw = A / n, nh = 17, y = this.y;
    trazo(d, C.linea); d.setLineWidth(0.3); d.roundedRect(M, y, A, nh, 2.2, 2.2, "S");
    items.forEach((x, i) => {
      const cx = M + i * cw;
      if (i) d.line(cx, y + 3, cx, y + nh - 3);
      letra(d, x.mal ? C.mal : C.tinta, 15, "bold"); d.text(String(x.valor), cx + cw / 2, y + 8.6, { align: "center" });
      letra(d, x.mal ? C.mal : C.suave, 7); d.text(lineas(d, x.etiqueta, cw - 4, 2), cx + cw / 2, y + 12.6, { align: "center", lineHeightFactor: 1.1 });
    });
    this.y += nh + 9;
  }

  /** Recuadro gris con un mensaje centrado (para cuando no hay nada). */
  vacio(titulo: string, texto: string) {
    const { d, M, A, W } = this;
    this.espacio(24);
    relleno(d, C.tiza); d.roundedRect(M, this.y, A, 20, 2.2, 2.2, "F");
    letra(d, C.tinta, 11, "bold"); d.text(limpio(titulo), W / 2, this.y + 9, { align: "center" });
    letra(d, C.suave, 8.5); d.text(limpio(texto), W / 2, this.y + 14.5, { align: "center" });
    this.y += 26;
  }

  tabla(cols: Col[], filas: Celda[][], o: { x?: number; ancho?: number; alto?: number; pie?: string[] } = {}) {
    const { d } = this;
    const x = o.x ?? this.M, ancho = o.ancho ?? this.A, alto = o.alto ?? 6.4, pie = o.pie;
    const total = cols.reduce((n, c) => n + c.w, 0);
    const ws = cols.map((c) => (c.w / total) * ancho);
    const px = (c: Col, cx: number, w: number) => (c.al === "right" ? cx + w - 2 : c.al === "center" ? cx + w / 2 : cx + 2);
    const cabecera = () => {
      relleno(d, C.orbitaSuave); d.roundedRect(x, this.y, ancho, alto, 1.2, 1.2, "F");
      letra(d, C.suave, 7.5, "bold");
      let cx = x;
      cols.forEach((c, i) => { const w = ws[i]!; d.text(limpio(c.t).toUpperCase(), px(c, cx, w), this.y + alto * 0.66, { align: c.al ?? "left" }); cx += w; });
      this.y += alto;
    };
    cabecera();
    filas.forEach((f, fi) => {
      const ultima = pie && fi === filas.length - 1; // la última fila no se separa del total
      if (this.y + alto * (ultima ? 2 : 1) > this.H - this.PIE) { this.nuevaHoja(); cabecera(); }
      if (fi % 2 === 1) { relleno(d, C.tiza); d.rect(x, this.y, ancho, alto, "F"); }
      let cx = x;
      cols.forEach((c, i) => {
        const w = ws[i]!, celda = f[i], obj = typeof celda === "object" ? celda : undefined;
        if (obj?.casilla) { trazo(d, C.suave); d.setLineWidth(0.3); d.rect(cx + w / 2 - 1.7, this.y + alto / 2 - 1.7, 3.4, 3.4, "S"); cx += w; return; }
        letra(d, obj?.color ?? C.tinta, 8.5, obj?.negrita ?? c.al === "right" ? "bold" : "normal");
        d.text(corto(d, textoDe(celda), w - 4), px(c, cx, w), this.y + alto * 0.66, { align: c.al ?? "left" });
        cx += w;
      });
      this.y += alto;
    });
    trazo(d, C.linea); d.setLineWidth(0.2); d.line(x, this.y, x + ancho, this.y);
    if (pie) {
      let cx = x;
      letra(d, C.tinta, 9, "bold");
      cols.forEach((c, i) => { const w = ws[i]!; if (pie[i]) d.text(limpio(pie[i]!), c.al === "right" ? cx + w - 2 : cx + 2, this.y + alto * 0.7, { align: c.al === "right" ? "right" : "left" }); cx += w; });
      this.y += alto;
    }
  }

  pies(texto = `ASTRA Bolivia · ${this.titulo}`) {
    const { d, M, W, H } = this;
    const n = d.getNumberOfPages();
    for (let p = 1; p <= n; p++) {
      d.setPage(p);
      trazo(d, C.linea); d.setLineWidth(0.3); d.line(M, H - 11, W - M, H - 11);
      letra(d, C.suave, 7.5);
      d.text(limpio(texto), M, H - 6.5);
      d.text(`Página ${p} de ${n}`, W - M, H - 6.5, { align: "right" });
    }
  }
}

export async function pdfReporte(r: DatosReporte, nombre: string) {
  const d = await nuevoDoc(r.titulo);
  const m = new Maqueta(d, r.titulo, await logoPng());
  const { W, M, A } = m;
  m.cabecera([r.hecho]);
  m.titular(r.titulo, "Qué salió, para qué área, cuánto se gastó y cuánto vale lo que hay.");
  m.recuadros(r.dinero);
  m.numeros(r.numeros);

  if (r.vacio) m.vacio("No hubo movimientos este mes", "No se anotaron salidas, préstamos, devoluciones ni compras.");
  else {
    // ---- por área
    m.seccion("Por área", "cosas que salieron", Math.min(r.areas.length, 4) * 7.5);
    if (!r.areas.length) { letra(d, C.suave, 9); d.text("Nada salió este mes.", M, m.y + 3); m.y += 9; }
    const max = Math.max(1, ...r.areas.map((a) => a.n));
    const nomW = 46, numW = 34, barW = A - nomW - numW - 4;
    r.areas.forEach((a) => {
      m.espacio(7.5);
      letra(d, C.tinta, 9); d.text(corto(d, a.nombre, nomW - 2), M, m.y + 4);
      relleno(d, C.tiza); d.roundedRect(M + nomW, m.y + 1, barW, 4, 2, 2, "F");
      relleno(d, C.orbita); d.roundedRect(M + nomW, m.y + 1, Math.max(4, (a.n / max) * barW), 4, 2, 2, "F");
      letra(d, C.tinta, 9.5, "bold"); d.text(String(a.n), M + nomW + barW + 4, m.y + 4.3);
      if (a.bs) { letra(d, C.suave, 8); d.text(limpio(a.bs), W - M, m.y + 4.3, { align: "right" }); }
      m.y += 7.5;
    });
    m.y += 5;

    // ---- lo más usado + quién usó más, lado a lado
    const filasLado = Math.max(r.top.length, r.quienes.length, 1);
    m.espacio(14 + (filasLado + 1) * 6.4);
    const mitad = (A - 8) / 2, y0 = m.y;
    letra(d, C.tinta, 12, "bold"); d.text("Lo más usado", M, m.y + 4); d.text("Quién usó más", M + mitad + 8, m.y + 4);
    letra(d, C.suave, 8.5); d.text("top 10", M + mitad, m.y + 4, { align: "right" }); d.text("personas o actividades", W - M, m.y + 4, { align: "right" });
    trazo(d, C.linea); d.setLineWidth(0.3); d.line(M, m.y + 6.5, M + mitad, m.y + 6.5); d.line(M + mitad + 8, m.y + 6.5, W - M, m.y + 6.5);
    m.y += 10;
    const yT = m.y;
    if (r.top.length) m.tabla([{ t: "#", w: 9, al: "center" }, { t: "Producto", w: 47 }, { t: "Cant.", w: 14, al: "right" }], r.top.map((x, i) => [String(i + 1), x.nombre, String(x.n)]), { ancho: mitad });
    else { letra(d, C.suave, 9); d.text("Nada salió este mes.", M, m.y + 3); }
    const yFinT = m.y; m.y = yT;
    if (r.quienes.length) m.tabla([{ t: "Quién", w: 56 }, { t: "Cant.", w: 14, al: "right" }], r.quienes.map((x) => [x.nombre, String(x.n)]), { x: M + mitad + 8, ancho: mitad });
    else { letra(d, C.suave, 9); d.text("-", M + mitad + 8, m.y + 3); }
    m.y = Math.max(m.y, yFinT, y0 + 16) + 9;

    // ---- compras
    m.seccion("Compras del mes", r.gastado, 20);
    if (!r.compras.length) { letra(d, C.suave, 9); d.text("No se anotaron compras. Al reponer, anota el precio y aparece aquí.", M, m.y + 3); m.y += 11; }
    else {
      m.tabla([{ t: "Fecha", w: 14 }, { t: "Producto", w: 46 }, { t: "Cantidad × precio", w: 26 }, { t: "Total", w: 16, al: "right" }], r.compras.map((c) => [c.fecha, c.producto, c.detalle, c.total]), { pie: ["", "", "Total del mes", r.gastado] });
      m.y += 9;
    }

    // ---- detalle
    if (r.movimientos.length) {
      m.seccion("Todos los movimientos", `${r.movimientos.length} en el mes`, 20);
      m.tabla([{ t: "Fecha", w: 11 }, { t: "Tipo", w: 14 }, { t: "Producto", w: 36 }, { t: "Cant.", w: 9, al: "right" }, { t: "Para", w: 24 }, { t: "Área", w: 22 }],
        r.movimientos.map((x) => [x.fecha, x.tipo, x.producto, String(x.cantidad), x.para, x.area]));
    }
  }
  m.pies();
  d.save(nombre);
}

/* ---------------------------------------------------------------- acta de préstamo */

export type DatosActa = {
  numero: string;          // "00012"
  ciudad: string;          // "Cochabamba"
  fechaSalida: string;     // "jueves, 17 de diciembre de 2026"
  fechaVuelta: string;     // "lunes, 21 de diciembre de 2026"
  dias: number;
  recibe: string;
  institucion: string | null;
  entrega: string;
  autoriza: string | null;
  uso: string | null;
  items: { codigo: string; nombre: string; detalle: string; cantidad: number; estado: string }[];
  url: string;             // QR: abre este préstamo en el sistema
  hoy: string;
};

export async function pdfActa(a: DatosActa, nombre: string) {
  const titulo = `Acta de préstamo Nº ${a.numero}`;
  const d = await nuevoDoc(titulo);
  const m = new Maqueta(d, titulo, await logoPng());
  const { M, A, W } = m;
  m.cabecera([`ACTA Nº ${a.numero}`, `${a.ciudad}, ${a.hoy}`]);
  m.titular("Acta de préstamo de material",
    `En la ciudad de ${a.ciudad}, el ${a.fechaSalida}, ASTRA Bolivia entrega en calidad de préstamo el material que se detalla abajo, bajo las condiciones de esta acta.`);

  // ---- quiénes
  const col = (A - 6) / 2, alto = 33, y = m.y;
  const bloque = (x: number, rotulo: string, filas: [string, string][]) => {
    relleno(d, C.tiza); trazo(d, C.linea); d.setLineWidth(0.3); d.roundedRect(x, y, col, alto, 2.2, 2.2, "FD");
    letra(d, C.orbita, 7.5, "bold"); d.setCharSpace(0.3); d.text(rotulo, x + 5, y + 6.5); d.setCharSpace(0);
    filas.forEach(([k, v], i) => {
      const fy = y + 13 + i * 6.4;
      letra(d, C.suave, 8); d.text(k, x + 5, fy);
      if (v) { letra(d, C.tinta, 9.5, "bold"); d.text(corto(d, v, col - 32), x + 28, fy); }
      else { trazo(d, C.corte); d.setLineWidth(0.25); d.line(x + 28, fy + 0.8, x + col - 6, fy + 0.8); }
    });
  };
  bloque(M, "PRESTA", [["Institución", "ASTRA Bolivia"], ["Entrega", a.entrega], ["Autoriza", a.autoriza ?? ""]]);
  bloque(M + col + 6, "RECIBE", [["Nombre", a.recibe], ["Institución", a.institucion ?? "Particular"], ["CI / Celular", ""]]);
  m.y += alto + 8;

  // ---- material
  const total = a.items.reduce((n, x) => n + x.cantidad, 0);
  m.seccion("Material prestado", `${a.items.length === 1 ? "1 cosa" : `${a.items.length} cosas`} · ${total === 1 ? "1 unidad" : `${total} unidades`}`, (a.items.length + 1) * 7);
  m.tabla([{ t: "Nº", w: 6, al: "center" }, { t: "Código", w: 17 }, { t: "Descripción", w: 46 }, { t: "Cant.", w: 8, al: "right" }, { t: "Estado al salir", w: 18 }],
    a.items.map((x, i) => [String(i + 1), x.codigo, x.detalle ? `${x.nombre} · ${x.detalle}` : x.nombre, String(x.cantidad), x.estado]), { alto: 7 });
  m.y += 7;

  // ---- plazo
  m.espacio(24);
  const tres = (A - 8) / 3, yp = m.y;
  ([["SALE EL", a.fechaSalida, C.tinta], ["DEBE VOLVER EL", a.fechaVuelta, C.orbita], ["PLAZO", a.dias === 1 ? "1 día" : `${a.dias} días`, C.tinta]] as const).forEach(([k, v, c], i) => {
    const x = M + i * (tres + 4);
    trazo(d, i === 1 ? C.orbita : C.linea); d.setLineWidth(i === 1 ? 0.5 : 0.3); d.roundedRect(x, yp, tres, 16, 2, 2, "S");
    letra(d, C.suave, 7, "bold"); d.text(k, x + 4, yp + 5.5);
    letra(d, c, 9.5, "bold"); d.text(lineas(d, v, tres - 8, 2), x + 4, yp + 10.5, { lineHeightFactor: 1.1 });
  });
  m.y += 20;
  letra(d, C.suave, 8.5); d.text("Para qué:", M, m.y + 1);
  letra(d, C.tinta, 9.5); d.text(lineas(d, a.uso || "-", A - 18, 2), M + 16, m.y + 1);
  m.y += 9;

  // ---- condiciones
  const conds = [
    "El material se usará solo para lo indicado en esta acta y no se puede prestar a otras personas.",
    "Quien recibe cuida el material desde que lo recibe hasta que lo devuelve.",
    "Se devuelve en la fecha indicada, limpio, en el mismo estado y con todas sus piezas y accesorios.",
    "Si algo se daña, se pierde o no vuelve, quien recibe o su institución paga la reparación o la reposición al precio de hoy.",
    "Para pedir más días hay que avisar a ASTRA Bolivia antes de la fecha de devolución.",
  ];
  letra(d, C.tinta, 8.8);
  const lc = conds.map((c) => lineas(d, c, A - 8, 3));
  m.seccion("Condiciones", "", lc.reduce((n, l) => n + l.length * 4.1 + 1.6, 0));
  lc.forEach((ls, i) => {
    letra(d, C.orbita, 8.8, "bold"); d.text(`${i + 1}.`, M + 1, m.y + 1);
    letra(d, C.tinta, 8.8); d.text(ls, M + 7, m.y + 1, { lineHeightFactor: 1.32 });
    m.y += ls.length * 4.1 + 1.6;
  });
  m.y += 4;

  // ---- firmas
  m.espacio(36);
  m.y += 16;
  const fw = (A - 16) / 3;
  [["Entrega", a.entrega, "ASTRA Bolivia"], ["Recibe", a.recibe, a.institucion ?? "CI:"], ["Autoriza", a.autoriza ?? "", "ASTRA Bolivia"]].forEach(([rol, quien, sub], i) => {
    const x = M + i * (fw + 8);
    trazo(d, C.tinta); d.setLineWidth(0.35); d.line(x, m.y, x + fw, m.y);
    letra(d, C.suave, 7, "bold"); d.text(rol!.toUpperCase(), x, m.y + 4);
    letra(d, C.tinta, 9, "bold"); d.text(corto(d, quien || " ", fw), x, m.y + 8.5);
    letra(d, C.suave, 7.5); d.text(corto(d, sub!, fw), x, m.y + 12.4);
  });
  m.y += 20;

  // ---- devolución (se llena a mano al volver) + QR
  m.espacio(40);
  const qrL = 26, bw = A - qrL - 6, yd = m.y;
  trazo(d, C.corte); d.setLineWidth(0.3); d.setLineDashPattern([1.4, 1.2], 0); d.roundedRect(M, yd, bw, 36, 2.2, 2.2, "S"); d.setLineDashPattern([], 0);
  letra(d, C.orbita, 7.5, "bold"); d.setCharSpace(0.3); d.text("DEVOLUCIÓN · SE LLENA CUANDO VUELVE", M + 5, yd + 6.5); d.setCharSpace(0);
  letra(d, C.suave, 8); d.text("Fecha:", M + 5, yd + 14);
  trazo(d, C.corte); d.setLineWidth(0.25); d.line(M + 17, yd + 14.8, M + 55, yd + 14.8);
  const marca = (x: number, yy: number, t: string) => { trazo(d, C.suave); d.setLineWidth(0.3); d.rect(x, yy - 3, 3.4, 3.4, "S"); letra(d, C.tinta, 8.5); d.text(t, x + 5, yy); };
  marca(M + 62, yd + 14, "Completo y en buen estado"); marca(M + 62, yd + 20.5, "Con daños"); marca(M + 95, yd + 20.5, "Falta algo");
  letra(d, C.suave, 8); d.text("Notas:", M + 5, yd + 27);
  d.line(M + 17, yd + 27.8, M + bw - 5, yd + 27.8);
  letra(d, C.suave, 8); d.text("Recibe en ASTRA (firma):", M + 5, yd + 33.4);
  d.line(M + 44, yd + 34.2, M + bw - 5, yd + 34.2);
  qr(d, a.url, W - M - qrL, yd + 1, qrL);
  letra(d, C.suave, 6.5); d.text(["Escanea para ver", "este préstamo"], W - M - qrL / 2, yd + qrL + 4.5, { align: "center", lineHeightFactor: 1.15 });
  m.y = yd + 40;

  m.pies(`ASTRA Bolivia · ${titulo} · ${a.recibe}`);
  d.save(nombre);
}

/* ---------------------------------------------------------------- lista de préstamos */

export type DatosPrestamos = {
  hoy: string;
  resumen: { afuera: number; personas: number; atrasados: number; estaSemana: number };
  afuera: { quien: string; institucion: string; que: string; cantidad: number; salio: string; vuelve: string; atraso: number }[];
  devueltos: { quien: string; que: string; salio: string; volvio: string; quedo: string; tarde: boolean }[];
};

export async function pdfPrestamos(p: DatosPrestamos, nombre: string) {
  const titulo = "Préstamos de ASTRA";
  const d = await nuevoDoc(titulo);
  const m = new Maqueta(d, titulo, await logoPng());
  m.cabecera([p.hoy]);
  m.titular("Préstamos", "Qué está afuera, quién lo tiene, cuándo vuelve y qué ya volvió.");
  m.recuadros([
    { etiqueta: "Afuera", valor: String(p.resumen.afuera), nota: p.resumen.personas === 1 ? "en manos de 1 persona" : `en manos de ${p.resumen.personas} personas` },
    { etiqueta: "Atrasados", valor: String(p.resumen.atrasados), nota: p.resumen.atrasados ? "ya pasó su fecha" : "nadie debe nada", color: p.resumen.atrasados ? C.mal : undefined },
    { etiqueta: "Vuelven esta semana", valor: String(p.resumen.estaSemana), nota: "en los próximos 7 días" },
  ]);
  m.y += 3;

  m.seccion("Lo que está afuera", p.afuera.length ? "primero lo atrasado" : "", 20);
  if (!p.afuera.length) m.vacio("No hay nada prestado", "Cuando alguien se lleve algo con fecha de vuelta, aparece aquí.");
  else m.tabla([{ t: "Quién", w: 23 }, { t: "Institución", w: 17 }, { t: "Qué", w: 41 }, { t: "Cant.", w: 8, al: "right" }, { t: "Salió", w: 11 }, { t: "Vuelve", w: 11 }, { t: "Estado", w: 16 }],
    p.afuera.map((x) => [x.quien, x.institucion || "-", x.que, String(x.cantidad), x.salio, x.vuelve,
      x.atraso > 0 ? { t: x.atraso === 1 ? "1 día tarde" : `${x.atraso} días tarde`, color: C.mal, negrita: true } : { t: "A tiempo", color: C.verde }]));
  m.y += 9;

  if (p.devueltos.length) {
    m.seccion("Lo último que volvió", `${p.devueltos.length} devoluciones`, 20);
    m.tabla([{ t: "Quién", w: 26 }, { t: "Qué", w: 42 }, { t: "Salió", w: 12 }, { t: "Volvió", w: 12 }, { t: "Cómo volvió", w: 22 }],
      p.devueltos.map((x) => [x.quien, x.que, x.salio, x.tarde ? { t: `${x.volvio} (tarde)`, color: C.aviso } : x.volvio, x.quedo === "Bien" ? { t: "Bien", color: C.verde } : { t: x.quedo, color: C.mal, negrita: true }]));
  }
  m.pies();
  d.save(nombre);
}

/* ---------------------------------------------------------------- inventario */

export type DatosInventario = {
  hoy: string;
  filtro: string;          // "Todo el inventario" o lo que se filtró
  resumen: { productos: number; agotados: number; poco: number; valor?: string };
  filas: { codigo: string; nombre: string; categoria: string; enCasa: string; afuera: number; minimo: number; estado: "ok" | "bajo" | "agotado"; donde: string }[];
};

export async function pdfInventario(p: DatosInventario, nombre: string) {
  const titulo = "Inventario de ASTRA";
  const d = await nuevoDoc(titulo, true);
  const m = new Maqueta(d, titulo, await logoPng(), true);
  m.cabecera([p.hoy]);
  m.titular("Inventario", `${p.filtro}. Qué hay, cuánto queda, qué está afuera y dónde está guardado.`);
  m.recuadros([
    { etiqueta: "Productos", valor: String(p.resumen.productos), nota: "en esta lista" },
    { etiqueta: "Agotados", valor: String(p.resumen.agotados), nota: p.resumen.agotados ? "hay que reponer ya" : "nada agotado", color: p.resumen.agotados ? C.mal : undefined },
    { etiqueta: "Queda poco", valor: String(p.resumen.poco), nota: "bajo el mínimo", color: p.resumen.poco ? C.aviso : undefined },
    ...(p.resumen.valor ? [{ etiqueta: "Vale", valor: p.resumen.valor, nota: "a precio de compra" }] : []),
  ]);
  m.y += 3;
  const est = { ok: { t: "Bien", color: C.verde }, bajo: { t: "Poco", color: C.aviso, negrita: true }, agotado: { t: "Agotado", color: C.mal, negrita: true } };
  m.seccion("Productos", `${p.filas.length} en total`, 20);
  if (!p.filas.length) m.vacio("No hay productos con ese filtro", "Quita algún filtro y vuelve a descargar.");
  else m.tabla([{ t: "Código", w: 18 }, { t: "Producto", w: 45 }, { t: "Categoría", w: 23 }, { t: "En casa", w: 14, al: "right" }, { t: "Afuera", w: 9, al: "right" }, { t: "Mín.", w: 7, al: "right" }, { t: "Estado", w: 11 }, { t: "Dónde", w: 50 }],
    p.filas.map((x) => [x.codigo, x.nombre, x.categoria, x.enCasa, x.afuera ? String(x.afuera) : "-", String(x.minimo), est[x.estado], x.donde || "-"]));
  m.pies();
  d.save(nombre);
}

/* ---------------------------------------------------------------- lista de compras */

export type DatosCompras = {
  hoy: string;
  conPrecios: boolean;
  filas: { codigo: string; nombre: string; detalle: string; cantidad: string; hay: number; minimo: number; agotado: boolean; precio: string; subtotal: string }[];
  total: string;
  sinPrecio: number;
};

export async function pdfCompras(p: DatosCompras, nombre: string) {
  const titulo = "Lista de compras de ASTRA";
  const d = await nuevoDoc(titulo);
  const m = new Maqueta(d, titulo, await logoPng());
  m.cabecera([p.hoy]);
  m.titular("Lista de compras", "Lo que bajó del mínimo y cuánto conviene comprar. Marca cada cosa al comprarla.");
  const agotados = p.filas.filter((x) => x.agotado).length;
  m.recuadros([
    { etiqueta: "Para comprar", valor: String(p.filas.length), nota: p.filas.length === 1 ? "producto" : "productos" },
    { etiqueta: "Agotados", valor: String(agotados), nota: agotados ? "primero estos" : "ninguno agotado", color: agotados ? C.mal : undefined },
    ...(p.conPrecios ? [{ etiqueta: "Costaría", valor: p.total, nota: p.sinPrecio ? `${p.sinPrecio} sin precio anotado` : "con los últimos precios" }] : []),
  ]);
  m.y += 3;
  m.seccion("Qué comprar", "agotados primero", 20);
  const filas = p.filas.map((x) => [{ t: "", casilla: true }, x.codigo, x.detalle ? `${x.nombre} (${x.detalle})` : x.nombre, { t: x.cantidad, negrita: true }, x.agotado ? { t: "Agotado", color: C.mal, negrita: true } : `${x.hay} de ${x.minimo}`, ...(p.conPrecios ? [x.precio, x.subtotal] : [])] as Celda[]);
  m.tabla([{ t: "", w: 5, al: "center" }, { t: "Código", w: 17 }, { t: "Producto", w: p.conPrecios ? 44 : 60 }, { t: "Comprar", w: 14, al: "right" }, { t: "Hay", w: 11 }, ...(p.conPrecios ? [{ t: "Precio", w: 11, al: "right" as const }, { t: "Subtotal", w: 12, al: "right" as const }] : [])],
    filas, { alto: 7.2, pie: p.conPrecios ? ["", "", "", "", "", "Total", p.total] : undefined });
  m.pies();
  d.save(nombre);
}
