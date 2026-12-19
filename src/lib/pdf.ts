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

async function nuevoDoc(titulo: string) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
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

type Col = { t: string; w: number; al?: "left" | "right" | "center" };

export async function pdfReporte(r: DatosReporte, nombre: string) {
  const d = await nuevoDoc(r.titulo);
  const logo = await logoPng();
  const W = 210, H = 297, M = 16, A = W - M * 2, PIE = 16;
  let y = 0;

  const nuevaHoja = () => {
    d.addPage();
    tricolor(d, 0, 0, W, 1.6);
    letra(d, C.suave, 8); d.text(limpio(`${r.titulo} (sigue)`), M, 11);
    y = 18;
  };
  const espacio = (alto: number) => { if (y + alto > H - PIE) nuevaHoja(); };

  const seccion = (titulo: string, nota = "", alto = 30) => {
    espacio(alto + 12);
    letra(d, C.tinta, 12, "bold"); d.text(limpio(titulo), M, y + 4);
    if (nota) { letra(d, C.suave, 8.5); d.text(limpio(nota), W - M, y + 4, { align: "right" }); }
    trazo(d, C.linea); d.setLineWidth(0.3); d.line(M, y + 6.5, W - M, y + 6.5);
    y += 10;
  };

  const tabla = (cols: Col[], filas: string[][], x = M, ancho = A, alto = 6.4, pie?: string[]) => {
    const total = cols.reduce((n, c) => n + c.w, 0);
    const ws = cols.map((c) => (c.w / total) * ancho);
    const cabecera = () => {
      relleno(d, C.orbitaSuave); d.roundedRect(x, y, ancho, alto, 1.2, 1.2, "F");
      letra(d, C.suave, 7.5, "bold");
      let cx = x;
      cols.forEach((c, i) => { const w = ws[i]!; d.text(limpio(c.t).toUpperCase(), c.al === "right" ? cx + w - 2 : c.al === "center" ? cx + w / 2 : cx + 2, y + alto * 0.66, { align: c.al ?? "left" }); cx += w; });
      y += alto;
    };
    cabecera();
    filas.forEach((f, fi) => {
      const ultima = pie && fi === filas.length - 1; // la última fila no se separa del total
      if (y + alto * (ultima ? 2 : 1) > H - PIE) { nuevaHoja(); cabecera(); }
      if (fi % 2 === 1) { relleno(d, C.tiza); d.rect(x, y, ancho, alto, "F"); }
      let cx = x;
      cols.forEach((c, i) => {
        const w = ws[i]!;
        letra(d, C.tinta, 8.5, c.al === "right" ? "bold" : "normal");
        const t = corto(d, f[i] ?? "", w - 4);
        d.text(t, c.al === "right" ? cx + w - 2 : c.al === "center" ? cx + w / 2 : cx + 2, y + alto * 0.66, { align: c.al ?? "left" });
        cx += w;
      });
      y += alto;
    });
    trazo(d, C.linea); d.setLineWidth(0.2); d.line(x, y, x + ancho, y);
    if (pie) {
      if (y + alto > H - PIE) { nuevaHoja(); cabecera(); }
      let cx = x;
      letra(d, C.tinta, 9, "bold");
      cols.forEach((c, i) => { const w = ws[i]!; if (pie[i]) d.text(limpio(pie[i]!), c.al === "right" ? cx + w - 2 : cx + 2, y + alto * 0.7, { align: c.al === "right" ? "right" : "left" }); cx += w; });
      y += alto;
    }
  };

  // ---- cabecera
  tricolor(d, 0, 0, W, 2.6);
  y = 12;
  let bx = M;
  if (logo) { const alto = 13, ancho = (logo.ancho / logo.alto) * alto; d.addImage(logo.data, "PNG", M, y - 1, ancho, alto); bx = M + ancho + 3.5; }
  letra(d, C.orbita, 9, "bold"); d.setCharSpace(0.4); d.text("ASTRA BOLIVIA", bx, y + 4.5); d.setCharSpace(0);
  letra(d, C.suave, 8.5); d.text("Inventario · Maker Space, Academy, Rocket Lab y Observatorio", bx, y + 9.3);
  letra(d, C.suave, 8.5); d.text(limpio(r.hecho), W - M, y + 4.5, { align: "right" });
  y += 22;
  letra(d, C.tinta, 22, "bold"); d.text(limpio(r.titulo), M, y);
  y += 6.5;
  letra(d, C.suave, 9.5); d.text("Qué salió, para qué área, cuánto se gastó y cuánto vale lo que hay.", M, y);
  y += 8;

  // ---- plata
  const nd = r.dinero.length, gap = 4, bw = (A - gap * (nd - 1)) / nd, bh = 23;
  r.dinero.forEach((x, i) => {
    const px = M + i * (bw + gap);
    relleno(d, C.tiza); trazo(d, C.linea); d.setLineWidth(0.3); d.roundedRect(px, y, bw, bh, 2.2, 2.2, "FD");
    relleno(d, C.orbita); d.roundedRect(px, y, 1.4, bh, 0.7, 0.7, "F");
    letra(d, C.suave, 7.5, "bold"); d.text(corto(d, x.etiqueta.toUpperCase(), bw - 8), px + 5, y + 6.5);
    letra(d, C.tinta, 0, "bold"); ajustar(d, limpio(x.valor), bw - 8, 16, 9); d.text(limpio(x.valor), px + 5, y + 14.5);
    letra(d, C.suave, 7.5); d.text(corto(d, x.nota, bw - 8), px + 5, y + 19.8);
  });
  y += bh + 5;

  // ---- números
  const nn = r.numeros.length, cw = A / nn, nh = 17;
  trazo(d, C.linea); d.setLineWidth(0.3); d.roundedRect(M, y, A, nh, 2.2, 2.2, "S");
  r.numeros.forEach((x, i) => {
    const cx = M + i * cw;
    if (i) { d.line(cx, y + 3, cx, y + nh - 3); }
    letra(d, x.mal ? C.mal : C.tinta, 15, "bold"); d.text(String(x.valor), cx + cw / 2, y + 8.6, { align: "center" });
    letra(d, x.mal ? C.mal : C.suave, 7); d.text(lineas(d, x.etiqueta, cw - 4, 2), cx + cw / 2, y + 12.6, { align: "center", lineHeightFactor: 1.1 });
  });
  y += nh + 9;

  if (r.vacio) {
    espacio(24);
    relleno(d, C.tiza); d.roundedRect(M, y, A, 20, 2.2, 2.2, "F");
    letra(d, C.tinta, 11, "bold"); d.text("No hubo movimientos este mes", W / 2, y + 9, { align: "center" });
    letra(d, C.suave, 8.5); d.text("No se anotaron salidas, préstamos, devoluciones ni compras.", W / 2, y + 14.5, { align: "center" });
    y += 26;
  } else {
    // ---- por área
    seccion("Por área", "cosas que salieron", Math.min(r.areas.length, 4) * 7.5);
    if (!r.areas.length) { letra(d, C.suave, 9); d.text("Nada salió este mes.", M, y + 3); y += 9; }
    const max = Math.max(1, ...r.areas.map((a) => a.n));
    const nomW = 46, numW = 34, barW = A - nomW - numW - 4;
    r.areas.forEach((a) => {
      espacio(7.5);
      letra(d, C.tinta, 9); d.text(corto(d, a.nombre, nomW - 2), M, y + 4);
      relleno(d, C.tiza); d.roundedRect(M + nomW, y + 1, barW, 4, 2, 2, "F");
      relleno(d, C.orbita); d.roundedRect(M + nomW, y + 1, Math.max(4, (a.n / max) * barW), 4, 2, 2, "F");
      letra(d, C.tinta, 9.5, "bold"); d.text(String(a.n), M + nomW + barW + 4, y + 4.3);
      if (a.bs) { letra(d, C.suave, 8); d.text(limpio(a.bs), W - M, y + 4.3, { align: "right" }); }
      y += 7.5;
    });
    y += 5;

    // ---- lo más usado + quién usó más, lado a lado
    const filasLado = Math.max(r.top.length, r.quienes.length, 1);
    espacio(14 + (filasLado + 1) * 6.4);
    const mitad = (A - 8) / 2, y0 = y;
    letra(d, C.tinta, 12, "bold"); d.text("Lo más usado", M, y + 4); d.text("Quién usó más", M + mitad + 8, y + 4);
    letra(d, C.suave, 8.5); d.text("top 10", M + mitad, y + 4, { align: "right" }); d.text("personas o actividades", W - M, y + 4, { align: "right" });
    trazo(d, C.linea); d.setLineWidth(0.3); d.line(M, y + 6.5, M + mitad, y + 6.5); d.line(M + mitad + 8, y + 6.5, W - M, y + 6.5);
    y += 10;
    const yT = y;
    if (r.top.length) tabla([{ t: "#", w: 9, al: "center" }, { t: "Producto", w: 47 }, { t: "Cant.", w: 14, al: "right" }], r.top.map((x, i) => [String(i + 1), x.nombre, String(x.n)]), M, mitad);
    else { letra(d, C.suave, 9); d.text("Nada salió este mes.", M, y + 3); }
    const yFinT = y; y = yT;
    if (r.quienes.length) tabla([{ t: "Quién", w: 56 }, { t: "Cant.", w: 14, al: "right" }], r.quienes.map((x) => [x.nombre, String(x.n)]), M + mitad + 8, mitad);
    else { letra(d, C.suave, 9); d.text("-", M + mitad + 8, y + 3); }
    y = Math.max(y, yFinT, y0 + 16) + 9;

    // ---- compras
    seccion("Compras del mes", r.gastado, 20);
    if (!r.compras.length) { letra(d, C.suave, 9); d.text("No se anotaron compras. Al reponer, anota el precio y aparece aquí.", M, y + 3); y += 11; }
    else {
      tabla([{ t: "Fecha", w: 14 }, { t: "Producto", w: 46 }, { t: "Cantidad × precio", w: 26 }, { t: "Total", w: 16, al: "right" }], r.compras.map((c) => [c.fecha, c.producto, c.detalle, c.total]), M, A, 6.4, ["", "", "Total del mes", r.gastado]);
      y += 9;
    }

    // ---- detalle
    if (r.movimientos.length) {
      seccion("Todos los movimientos", `${r.movimientos.length} en el mes`, 20);
      tabla([{ t: "Fecha", w: 11 }, { t: "Tipo", w: 14 }, { t: "Producto", w: 36 }, { t: "Cant.", w: 9, al: "right" }, { t: "Para", w: 24 }, { t: "Área", w: 22 }],
        r.movimientos.map((m) => [m.fecha, m.tipo, m.producto, String(m.cantidad), m.para, m.area]));
    }
  }

  // ---- pie en todas las hojas
  const n = d.getNumberOfPages();
  for (let p = 1; p <= n; p++) {
    d.setPage(p);
    trazo(d, C.linea); d.setLineWidth(0.3); d.line(M, H - 11, W - M, H - 11);
    letra(d, C.suave, 7.5);
    d.text(limpio(`ASTRA Bolivia · ${r.titulo}`), M, H - 6.5);
    d.text(`Página ${p} de ${n}`, W - M, H - 6.5, { align: "right" });
  }
  d.save(nombre);
}
