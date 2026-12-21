"use client";

// Llamadas a la base. Las reglas (quién puede qué) viven en la base; aquí solo se llama y se explican los errores.
import { createClient } from "./supabase/client";

export type Resultado<T = unknown> = { ok: true; datos: T; enCola?: false } | { ok: true; datos: null; enCola?: boolean } | { ok: false; error: string };

const sb = () => createClient();

// Cada navegador lo dice a su manera (Safari: "Load failed"); también cuando el pedido se cuelga con mala señal.
const SIN_RED = /failed to fetch|load failed|networkerror|network|abort|timed out|timeout/i;

export function explicar(mensaje: string): string {
  if (/stock_cantidad_check/.test(mensaje)) return "No alcanza lo que hay en ese lugar.";
  if (/row-level security|permission denied/i.test(mensaje)) return "Tu rol no puede hacer esto.";
  if (/duplicate key|unique/i.test(mensaje)) return "Ya existe algo con ese código.";
  if (/violates foreign key/i.test(mensaje)) return "Eso está en uso en otro lugar y no se puede quitar.";
  if (SIN_RED.test(mensaje)) return "Sin conexión. Prueba de nuevo cuando vuelva la señal.";
  if (/jwt|token|not authenticated/i.test(mensaje)) return "Tu sesión venció. Vuelve a entrar.";
  if (/invalid input|value too long|violates check|out of range|violates not-null/i.test(mensaje)) return "Hay un dato que no es válido. Revísalo y prueba de nuevo.";
  return mensaje.replace(/^.*?:\s*(?=[A-ZÁÉÍÓÚ])/, "");
}

const CLAVE_COLA = "astra-cola";
/** Un movimiento hecho sin internet. `clave` es su sello: aunque se envíe dos veces, la base lo registra una sola. */
export interface Pendiente { clave: string; uid: string | null; rpc: string; args: Record<string, unknown>; en: number; texto: string; /** Por qué la base no lo aceptó. */ error?: string }
let usuario: string | null = null;
/** De quién es lo que se haga en este aparato: nadie envía con su nombre lo que dejó otro. */
export const fijarUsuario = (uid: string) => { usuario = uid; };
const nuevaClave = () => crypto.randomUUID?.() ?? "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0]! & (15 >> (+c / 4)))).toString(16));
const oyentes = new Set<() => void>();
const leerCola = (): Pendiente[] => { try { return JSON.parse(localStorage.getItem(CLAVE_COLA) ?? "[]"); } catch { return []; } };
const guardarCola = (c: Pendiente[]) => { localStorage.setItem(CLAVE_COLA, JSON.stringify(c)); oyentes.forEach((f) => f()); };
const COLA_VACIA = "[]";
export const colaTexto = () => { try { return localStorage.getItem(CLAVE_COLA) ?? COLA_VACIA; } catch { return COLA_VACIA; } };
export const esMio = (p: Pendiente) => !p.uid || p.uid === usuario;
export const descartarPendiente = (clave: string) => guardarCola(leerCola().filter((p) => p.clave !== clave));
/** Lo rechazado vuelve a la fila para probar de nuevo (por ejemplo, si ya repusieron). */
export const reintentarPendiente = (clave: string) => guardarCola(leerCola().map((p) => (p.clave === clave ? { ...p, error: undefined } : p)));
const encolar = (p: Pendiente): { ok: true; datos: null; enCola: true } | { ok: false; error: string } => {
  try { guardarCola([...leerCola(), p]); return { ok: true, datos: null, enCola: true }; } catch { return { ok: false, error: "No hay espacio en este aparato para guardarlo sin internet." }; }
};
const enviarSellado = async (p: Pendiente) => {
  const { error, status } = await sb().rpc("enviar_una_vez", { p_clave: p.clave, p_rpc: p.rpc, p_args: p.args }).abortSignal(AbortSignal.timeout(12000));
  return { error, sinRed: !!error && (status === 0 || status >= 502 || SIN_RED.test(error.message)), sinSesion: !!error && (status === 401 || /jwt/i.test(error.message)) };
};
export const alCambiarCola = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; };

/** Llama a una función de la base. Con `cola`, si no hay internet la guarda y la manda cuando vuelva. */
export async function llamar<T = unknown>(nombre: string, args: Record<string, unknown> = {}, opciones: { cola?: string } = {}): Promise<Resultado<T>> {
  if (opciones.cola) {
    const p: Pendiente = { clave: nuevaClave(), uid: usuario, rpc: nombre, args, en: Date.now(), texto: opciones.cola };
    if (!navigator.onLine) return encolar(p);
    const { error, sinRed } = await enviarSellado(p);
    // no se sabe si llegó: se guarda con el mismo sello, y si ya había llegado la base no lo repite
    if (error) return sinRed ? encolar(p) : { ok: false, error: explicar(error.message) };
    return { ok: true, datos: null };
  }
  try {
    const { data, error } = await sb().rpc(nombre, args);
    if (error) return { ok: false, error: explicar(error.message) };
    return { ok: true, datos: data as T };
  } catch (e) {
    return { ok: false, error: explicar(e instanceof Error ? e.message : "Error") };
  }
}

let vaciando = false;
/** Manda, en orden, lo que quedó guardado sin internet. Lo que la base rechaza se queda anotado con su motivo, no se pierde. */
export async function vaciarCola(): Promise<{ enviados: number; rechazados: string[] }> {
  if (vaciando) return { enviados: 0, rechazados: [] };
  vaciando = true;
  let enviados = 0; const rechazados: string[] = [];
  try {
    for (const p of leerCola().filter((x) => esMio(x) && !x.error)) {
      const { error, sinRed, sinSesion } = await enviarSellado(p);
      if (sinRed || sinSesion) break; // sigue esperando
      if (!error) { descartarPendiente(p.clave); enviados++; continue; }
      const motivo = explicar(error.message);
      guardarCola(leerCola().map((x) => (x.clave === p.clave ? { ...x, error: motivo } : x)));
      rechazados.push(p.texto);
    }
  } finally { vaciando = false; }
  return { enviados, rechazados };
}

// ---------- tablas (con permisos de la base) ----------
export async function insertar<T = unknown>(tabla: string, fila: Record<string, unknown> | Record<string, unknown>[]): Promise<Resultado<T[]>> {
  const { data, error } = await sb().from(tabla).insert(fila as never).select();
  return error ? { ok: false, error: explicar(error.message) } : { ok: true, datos: (data ?? []) as T[] };
}
export async function actualizar(tabla: string, cambios: Record<string, unknown>, donde: Record<string, unknown>): Promise<Resultado> {
  let q = sb().from(tabla).update(cambios as never);
  for (const [k, v] of Object.entries(donde)) q = q.eq(k, v as never);
  const { data, error } = await q.select();
  if (error) return { ok: false, error: explicar(error.message) };
  if (!data?.length) return { ok: false, error: "No se pudo guardar: tu rol no tiene permiso o ya no existe." };
  return { ok: true, datos: data };
}
export async function borrar(tabla: string, donde: Record<string, unknown>): Promise<Resultado> {
  let q = sb().from(tabla).delete();
  for (const [k, v] of Object.entries(donde)) q = q.eq(k, v as never);
  const { data, error } = await q.select();
  if (error) return { ok: false, error: explicar(error.message) };
  if (!data?.length) return { ok: false, error: "No se pudo borrar: tu rol no tiene permiso o ya no existe." };
  return { ok: true, datos: data };
}

/** Sube una foto (se achica en el celular antes de subir) y devuelve su dirección pública. */
export async function subirFoto(archivo: File, carpeta: string): Promise<Resultado<string>> {
  try {
    const bmp = await createImageBitmap(archivo);
    const lado = 1280, k = Math.min(1, lado / Math.max(bmp.width, bmp.height));
    const lienzo = new OffscreenCanvas(Math.round(bmp.width * k), Math.round(bmp.height * k));
    lienzo.getContext("2d")!.drawImage(bmp, 0, 0, lienzo.width, lienzo.height);
    const blob = await lienzo.convertToBlob({ type: "image/webp", quality: 0.82 });
    const ruta = `${carpeta}/${crypto.randomUUID()}.webp`;
    const { error } = await sb().storage.from("fotos").upload(ruta, blob, { contentType: "image/webp" });
    if (error) return { ok: false, error: explicar(error.message) };
    return { ok: true, datos: sb().storage.from("fotos").getPublicUrl(ruta).data.publicUrl };
  } catch {
    return { ok: false, error: "No se pudo preparar la foto." };
  }
}

export async function salir() {
  let mios = leerCola().filter(esMio);
  if (mios.length && navigator.onLine) { await vaciarCola(); mios = leerCola().filter(esMio); }
  if (mios.length && !window.confirm(`Tienes ${mios.length === 1 ? "1 movimiento que no se envió" : `${mios.length} movimientos que no se enviaron`}. Si sales ahora, se pierde${mios.length === 1 ? "" : "n"}. ¿Salir igual?`)) return;
  try { localStorage.removeItem("astra-copia"); guardarCola(leerCola().filter((p) => !esMio(p))); } catch { /* sin acceso */ }
  await (await import("./push")).soltarPush();
  await sb().auth.signOut({ scope: "local" }); // solo en este aparato: en los demás sigue abierta
  // Recarga completa a propósito: así no queda nada del usuario anterior en memoria.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.href = "/entrar";
}

/** Pone el costo por unidad de un producto (solo admin y directivos, lo revisa la base). */
export async function guardarCosto(producto: string, costo: number | null): Promise<Resultado> {
  const { error } = await sb().from("productos_costos").upsert({ producto, costo_referencia: costo } as never, { onConflict: "producto" });
  return error ? { ok: false, error: explicar(error.message) } : { ok: true, datos: null };
}
