"use client";

// Llamadas a la base. Las reglas (quién puede qué) viven en la base; aquí solo se llama y se explican los errores.
import { createClient } from "./supabase/client";

export type Resultado<T = unknown> = { ok: true; datos: T; enCola?: false } | { ok: true; datos: null; enCola: true } | { ok: false; error: string };

const sb = () => createClient();

export function explicar(mensaje: string): string {
  if (/stock_cantidad_check/.test(mensaje)) return "No alcanza lo que hay en ese lugar.";
  if (/row-level security|permission denied/i.test(mensaje)) return "Tu rol no puede hacer esto.";
  if (/duplicate key|unique/i.test(mensaje)) return "Ya existe algo con ese código.";
  if (/violates foreign key/i.test(mensaje)) return "Eso está en uso en otro lugar y no se puede quitar.";
  if (/Failed to fetch|NetworkError|network/i.test(mensaje)) return "Sin conexión.";
  if (/jwt|token|not authenticated/i.test(mensaje)) return "Tu sesión venció. Vuelve a entrar.";
  if (/invalid input|value too long|violates check|out of range|violates not-null/i.test(mensaje)) return "Hay un dato que no es válido. Revísalo y prueba de nuevo.";
  return mensaje.replace(/^.*?:\s*(?=[A-ZÁÉÍÓÚ])/, "");
}

const CLAVE_COLA = "astra-cola";
interface Pendiente { rpc: string; args: Record<string, unknown>; en: number; texto: string }
const oyentes = new Set<() => void>();
const leerCola = (): Pendiente[] => { try { return JSON.parse(localStorage.getItem(CLAVE_COLA) ?? "[]"); } catch { return []; } };
const guardarCola = (c: Pendiente[]) => { localStorage.setItem(CLAVE_COLA, JSON.stringify(c)); oyentes.forEach((f) => f()); };
export const pendientes = () => (typeof localStorage === "undefined" ? 0 : leerCola().length);
export const alCambiarCola = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; };

/** Llama a una función de la base. Con `cola`, si no hay internet la guarda y la manda cuando vuelva. */
export async function llamar<T = unknown>(nombre: string, args: Record<string, unknown> = {}, opciones: { cola?: string } = {}): Promise<Resultado<T>> {
  if (opciones.cola && typeof navigator !== "undefined" && !navigator.onLine) {
    guardarCola([...leerCola(), { rpc: nombre, args, en: Date.now(), texto: opciones.cola }]);
    return { ok: true, datos: null, enCola: true };
  }
  try {
    const { data, error } = await sb().rpc(nombre, args);
    if (error) return { ok: false, error: explicar(error.message) };
    return { ok: true, datos: data as T };
  } catch (e) {
    if (opciones.cola) {
      guardarCola([...leerCola(), { rpc: nombre, args, en: Date.now(), texto: opciones.cola }]);
      return { ok: true, datos: null, enCola: true };
    }
    return { ok: false, error: explicar(e instanceof Error ? e.message : "Error") };
  }
}

let vaciando = false;
/** Manda lo que quedó guardado sin internet. Lo que la base rechaza se descarta y se avisa. */
export async function vaciarCola(): Promise<{ enviados: number; rechazados: string[] }> {
  if (vaciando) return { enviados: 0, rechazados: [] };
  vaciando = true;
  let enviados = 0; const rechazados: string[] = [];
  try {
    for (const p of leerCola()) {
      const { error } = await sb().rpc(p.rpc, p.args);
      const sinRed = error && /Failed to fetch|network/i.test(error.message);
      if (sinRed) break;
      guardarCola(leerCola().filter((x) => x.en !== p.en));
      if (error) rechazados.push(`${p.texto}: ${explicar(error.message)}`); else enviados++;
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
  try { localStorage.removeItem("astra-copia"); localStorage.removeItem("astra-cola"); } catch { /* sin acceso */ }
  await sb().auth.signOut();
  // Recarga completa a propósito: así no queda nada del usuario anterior en memoria.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.href = "/entrar";
}

/** Pone el costo por unidad de un producto (solo admin y directivos, lo revisa la base). */
export async function guardarCosto(producto: string, costo: number | null): Promise<Resultado> {
  const { error } = await sb().from("productos_costos").upsert({ producto, costo_referencia: costo } as never, { onConflict: "producto" });
  return error ? { ok: false, error: explicar(error.message) } : { ok: true, datos: null };
}
