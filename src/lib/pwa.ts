"use client";

// Lo que hace de ASTRA una app: instalarse, actualizarse y prepararse para abrir sin internet.
import { useSyncExternalStore } from "react";

interface EventoInstalar extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> }
export interface EstadoPwa {
  /** "boton": el navegador deja instalar con un toque. "iphone": hay que hacerlo desde Compartir. */
  instalar: "no" | "boton" | "iphone";
  /** Hay una versión nueva lista, esperando. */
  nueva: boolean;
}

const INICIAL: EstadoPwa = { instalar: "no", nueva: false };
let estado = INICIAL, evento: EventoInstalar | null = null, registro: ServiceWorkerRegistration | undefined, empezo = false, pidio = false;
const oyentes = new Set<() => void>();
const poner = (c: Partial<EstadoPwa>) => { estado = { ...estado, ...c }; oyentes.forEach((f) => f()); };
export const usePwa = () => useSyncExternalStore((f) => { oyentes.add(f); return () => { oyentes.delete(f); }; }, () => estado, () => INICIAL);

export const instalada = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
// el iPad se presenta como Mac, pero con pantalla táctil
export const esIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);

/** Se llama una vez al abrir cualquier página. */
export function iniciarPwa() {
  if (empezo) return;
  empezo = true;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); evento = e as EventoInstalar; poner({ instalar: "boton" }); });
  window.addEventListener("appinstalled", () => { evento = null; poner({ instalar: "no" }); });
  if (esIphone() && !instalada()) poner({ instalar: "iphone" });
  if (instalada()) void navigator.storage?.persist?.().catch(() => false); // que el aparato no borre lo guardado para hacer espacio

  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
  const sw = navigator.serviceWorker;
  sw.addEventListener("controllerchange", () => { if (pidio) location.reload(); });
  void sw.register("/sw.js", { updateViaCache: "none" }).then((r) => {
    registro = r;
    const mirar = () => { if (r.waiting && sw.controller) poner({ nueva: true }); };
    mirar();
    r.addEventListener("updatefound", () => { const w = r.installing; w?.addEventListener("statechange", () => { if (w.state === "installed") mirar(); }); });
    // una app instalada puede quedar abierta días: se pregunta si hay versión nueva al volver a ella y cada hora
    let ultima = Date.now();
    const buscar = () => { if (document.visibilityState === "visible" && navigator.onLine && Date.now() - ultima > 600_000) { ultima = Date.now(); void r.update().catch(() => null); } };
    document.addEventListener("visibilitychange", buscar);
    setInterval(buscar, 3_600_000);
  }).catch(() => null);
}

/** Pasa a la versión nueva y recarga. */
export function actualizar() {
  if (!registro?.waiting) return location.reload();
  pidio = true;
  registro.waiting.postMessage({ tipo: "actualizar" });
}

/** Muestra el cuadro del navegador para instalar. */
export async function instalarApp() {
  if (!evento) return;
  const e = evento; evento = null;
  await e.prompt();
  await e.userChoice;
  poner({ instalar: "no" });
}

/** Guarda estas pantallas para que abran sin internet aunque nunca se hayan visitado. */
export function prepararSinConexion(rutas: string[]) {
  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
  void navigator.serviceWorker.ready.then((r) => {
    r.active?.postMessage({ tipo: "preparar", rutas });
    // lo que se baja recién al usarlo: leer QR, los PDF y el 3D
    return Promise.all([import("jsqr"), import("jspdf"), import("./motor3d")]);
  }).catch(() => null);
}

/** Notificación del sistema. En Android solo se puede desde el trabajador; en la computadora, de las dos formas. */
export async function notificar(titulo: string, texto: string, id: string, url: string) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  const opciones = { body: texto, icon: "/icono-192.png", badge: "/icono-aviso.png", tag: id, data: { url } };
  try {
    const r = await navigator.serviceWorker?.getRegistration();
    if (r?.active) await r.showNotification(titulo, opciones); else new Notification(titulo, opciones);
  } catch { /* el navegador no deja */ }
}
