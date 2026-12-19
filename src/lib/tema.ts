"use client";

import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

/** Tema de la app: "oscuro" (galaxia de noche) o "claro" (el mismo espacio de día). Se guarda en este equipo. */
export type Tema = "oscuro" | "claro";
const CLAVE = "astra-tema";
const oyentes = new Set<() => void>();

export function leerTema(): Tema {
  try { return localStorage.getItem(CLAVE) === "claro" ? "claro" : "oscuro"; } catch { return "oscuro"; }
}
export function ponerTema(t: Tema) {
  try { localStorage.setItem(CLAVE, t); } catch { /* sin almacenamiento: igual cambia en esta pestaña */ }
  const avisar = () => flushSync(() => oyentes.forEach((f) => f()));
  // fundido entre temas si el navegador lo permite y nadie pidió menos movimiento
  const doc = document as Document & { startViewTransition?: (f: () => void) => unknown };
  if (doc.startViewTransition && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) doc.startViewTransition(avisar);
  else avisar();
}
function suscribir(f: () => void) {
  oyentes.add(f);
  const alGuardar = (e: StorageEvent) => { if (e.key === CLAVE) f(); };
  window.addEventListener("storage", alGuardar);
  return () => { oyentes.delete(f); window.removeEventListener("storage", alGuardar); };
}
export function useTema(): Tema { return useSyncExternalStore(suscribir, leerTema, () => "oscuro"); }
