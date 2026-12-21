"use client";

// Notificaciones con la app cerrada. El navegador da una dirección para este aparato; la base la guarda y manda ahí.
import { useSyncExternalStore } from "react";
import { llamar, type Resultado } from "./acciones";
import { esIphone, instalada } from "./pwa";

export type EstadoPush =
  | "mirando" | "prendido" | "apagado"
  /** iPhone: Apple solo los deja en la app instalada. */
  | "instalar"
  /** La persona dijo que no: solo se cambia en los ajustes del aparato. */
  | "bloqueado" | "no-hay";

const APAGADO = "astra-push-no"; // lo apagó a propósito: no se vuelve a prender solo
let estado: EstadoPush = "mirando";
const oyentes = new Set<() => void>();
const poner = (e: EstadoPush) => { estado = e; oyentes.forEach((f) => f()); };
export const usePush = () => useSyncExternalStore((f) => { oyentes.add(f); return () => { oyentes.delete(f); }; }, () => estado, () => "mirando" as EstadoPush);

const nombreAparato = () => {
  const u = navigator.userAgent, que = /iPad/.test(u) || (esIphone() && u.includes("Macintosh")) ? "iPad" : /iPhone/.test(u) ? "iPhone" : /Android/.test(u) ? "Android" : /Windows/.test(u) ? "Windows" : /Mac/.test(u) ? "Mac" : "Otro";
  return `${que}${instalada() ? " · app" : ""}`;
};
const registro = () => navigator.serviceWorker.getRegistration("/");
const aBytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const guardar = (s: PushSubscription) => {
  const j = s.toJSON();
  return llamar("push_activar", { p_endpoint: s.endpoint, p_p256dh: j.keys?.p256dh, p_auth: j.keys?.auth, p_aparato: nombreAparato() });
};

async function suscribir(): Promise<Resultado> {
  const r = await navigator.serviceWorker.ready, k = await llamar<string>("push_llave");
  if (!k.ok) return k;
  if (!k.datos) return { ok: false, error: "Los avisos todavía no están listos en el servidor. Prueba más tarde." };
  const llave = aBytes(k.datos);
  let s = await r.pushManager.getSubscription();
  const vieja = s?.options.applicationServerKey;
  if (s && vieja && new Uint8Array(vieja).join() !== llave.join()) { await s.unsubscribe(); s = null; }
  s ??= await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: llave });
  return guardar(s);
}

/** Al abrir la app: mira cómo está este aparato y, si ya había dicho que sí, renueva su dirección (puede cambiar sola). */
export async function mirarPush() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || typeof Notification === "undefined") return poner(esIphone() && !instalada() ? "instalar" : "no-hay");
  if (Notification.permission === "denied") return poner("bloqueado");
  const r = await registro().catch(() => undefined);
  if (!r) return poner(process.env.NODE_ENV === "production" ? "apagado" : "no-hay");
  let no = false; try { no = localStorage.getItem(APAGADO) === "1"; } catch { /* sin acceso */ }
  if (Notification.permission !== "granted" || no) return poner("apagado");
  if (!navigator.onLine) return poner((await r.pushManager.getSubscription()) ? "prendido" : "apagado");
  const x = await suscribir().catch(() => ({ ok: false as const, error: "" }));
  poner(x.ok ? "prendido" : "apagado");
}

/** Pide permiso y activa. Tiene que salir de un toque: si no, iPhone y Android ni preguntan. */
export async function activarPush(): Promise<Resultado> {
  const p = await Notification.requestPermission();
  if (p === "denied") { poner("bloqueado"); return { ok: false, error: "Este aparato tiene bloqueados los avisos de ASTRA." }; }
  if (p !== "granted") return { ok: false, error: "Para avisarte, tienes que tocar «Permitir»." };
  try {
    const r = await suscribir();
    if (r.ok) { try { localStorage.removeItem(APAGADO); } catch { /* sin acceso */ } poner("prendido"); }
    return r;
  } catch (e) {
    const brave = "brave" in navigator;
    console.error("push", e);
    return { ok: false, error: brave ? "Brave los trae apagados. Entra a brave://settings/privacy, prende «Usar los servicios de Google para la mensajería push» y vuelve a abrir Brave." : "Este navegador no pudo activar los avisos. Prueba con Chrome, o Safari si es iPhone." };
  }
}

export async function apagarPush() {
  try { localStorage.setItem(APAGADO, "1"); } catch { /* sin acceso */ }
  await soltarPush(); poner("apagado");
}

/** Este aparato deja de recibir. También al cerrar sesión: el siguiente que entre no tiene que ver avisos ajenos. */
export async function soltarPush() {
  try {
    const s = await (await registro())?.pushManager.getSubscription();
    if (!s) return;
    await Promise.race([llamar("push_quitar", { p_endpoint: s.endpoint }), new Promise((r) => setTimeout(r, 3000))]);
    await s.unsubscribe(); // aunque la base no se entere: esa dirección muere y se borra al primer intento
  } catch { /* sin servicio de avisos */ }
}
