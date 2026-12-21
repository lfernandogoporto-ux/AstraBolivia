// @vitest-environment node
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { beforeEach, describe, expect, it } from "vitest";

const SITIO = "https://astra.test", codigo = readFileSync("src/pwa/trabajador.js", "utf8");
type Oyente = (e: Record<string, unknown>) => void;

/** Un navegador de mentira con su caché y una red que se puede cortar, para correr el trabajador de verdad. */
function navegador(red: Record<string, { html?: string; tipo?: string; estado?: number; redirige?: boolean }>) {
  const cajas = new Map<string, Map<string, Response>>(), oyentes: Record<string, Oyente> = {}, n = { cortada: false, pedidos: [] as string[] };
  const abs = (k: string | { url: string }) => new URL(typeof k === "string" ? k : k.url, SITIO).href;
  const abrir = (nombre: string) => { const m = cajas.get(nombre) ?? new Map<string, Response>(); cajas.set(nombre, m); return { match: async (k: string) => m.get(abs(k))?.clone(), put: async (k: string, r: Response) => void m.set(abs(k), r), keys: async () => [...m.keys()].map((url) => ({ url })), delete: async (k: string) => m.delete(abs(k)) }; };
  const fetchar = async (k: string | { url: string }) => {
    const u = new URL(abs(k)); n.pedidos.push(u.pathname); if (n.cortada) throw new TypeError("Failed to fetch");
    const p = red[u.pathname]; const r = new Response(p?.html ?? "", { status: p ? p.estado ?? 200 : 404, headers: { "content-type": p?.tipo ?? "text/html" } });
    Object.defineProperty(r, "type", { value: "basic" }); if (p?.redirige) Object.defineProperty(r, "redirected", { value: true }); return r;
  };
  const self = { addEventListener: (t: string, f: Oyente) => { oyentes[t] = f; }, clients: { claim: async () => {} }, skipWaiting: () => {} };
  runInNewContext(codigo.replace("__VERSION__", "v1"), { self, caches: { open: async (x: string) => abrir(x), keys: async () => [...cajas.keys()], delete: async (x: string) => cajas.delete(x) }, fetch: fetchar, location: { origin: SITIO }, URL, Response, Set, Promise, Error, setTimeout });
  const dispara = async (t: string, e: Record<string, unknown> = {}) => { const esperas: Promise<unknown>[] = []; let r: Promise<Response> | undefined; oyentes[t]!({ ...e, waitUntil: (p: Promise<unknown>) => esperas.push(p), respondWith: (p: Promise<Response>) => { r = p; } }); const res = await r; await Promise.all(esperas); return res; };
  return Object.assign(n, { dispara, caja: (x: string) => [...(cajas.get(`astra-${x}-v1`)?.keys() ?? [])].map((u) => u.replace(SITIO, "")), abre: (ruta: string) => dispara("fetch", { request: { url: SITIO + ruta, method: "GET", mode: "navigate" } }) });
}

const pagina = (dir: string) => `<script src="${dir}/chunks/a1.js" nonce="x"></script><link href="${dir}/chunks/b2.css"><script>self.__next_f.push([1,"[\\"${dir}/chunks/c3.js\\",\\"async\\"]"])</script>`;

describe.each([["en Vercel", "/_next/static/immutable"], ["en la computadora", "/_next/static"]])("el trabajador %s", (_, dir) => {
  let n: ReturnType<typeof navegador>;
  beforeEach(async () => {
    const js = { tipo: "text/javascript" };
    n = navegador({
      "/sin-conexion": { html: pagina(dir) + "sin señal" }, "/inicio": { html: pagina(dir) + "panel" }, "/personas": { html: pagina(dir), redirige: true }, "/rota": { html: "sin piezas" },
      [`${dir}/chunks/a1.js`]: js, [`${dir}/chunks/c3.js`]: js, [`${dir}/chunks/b2.css`]: { html: "@font-face{src:url(../media/l.woff2)}", tipo: "text/css" }, [`${dir}/media/l.woff2`]: { tipo: "font/woff2" }, "/logo-astra.webp": js, "/icono-192.png": js,
    });
    await n.dispara("install");
  });

  it("guarda el aviso de sin conexión con todas sus piezas: código, estilos y letras", () => {
    expect(n.caja("paginas")).toEqual(["/sin-conexion"]);
    expect(n.caja("piezas")).toEqual(expect.arrayContaining([`${dir}/chunks/a1.js`, `${dir}/chunks/b2.css`, `${dir}/chunks/c3.js`, `${dir}/media/l.woff2`]));
  });

  it("prepara las pantallas; no guarda las que mandan a entrar ni las que quedarían rotas", async () => {
    await n.dispara("message", { data: { tipo: "preparar", rutas: ["/inicio", "/personas", "/rota"] } });
    expect(n.caja("paginas")).toEqual(["/sin-conexion", "/inicio"]);
  });

  it("sin señal abre lo guardado, y si no está lleva al aviso recordando qué se pidió", async () => {
    await n.dispara("message", { data: { tipo: "preparar", rutas: ["/inicio"] } });
    n.cortada = true;
    expect(await (await n.abre("/inicio?x=1"))!.text()).toContain("panel");
    expect((await n.abre("/inventario?p=A"))!.headers.get("location")).toBe(SITIO + "/sin-conexion?de=%2Finventario%3Fp%3DA");
    expect(await (await n.abre("/sin-conexion?de=%2Finicio"))!.text()).toContain("sin señal");
  });

  it("al visitar una pantalla con internet la deja guardada", async () => {
    expect(await (await n.abre("/inicio"))!.text()).toContain("panel");
    expect(n.caja("paginas")).toContain("/inicio");
  });
});
