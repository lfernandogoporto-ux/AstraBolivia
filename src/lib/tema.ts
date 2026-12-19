"use client";

import { useSyncExternalStore } from "react";

/** Tema de la app: "oscuro" (galaxia de noche) o "claro" (el mismo espacio de día). Se guarda en este equipo. */
export type Tema = "oscuro" | "claro";
const CLAVE = "astra-tema";
const oyentes = new Set<() => void>();

export function leerTema(): Tema {
  try { return localStorage.getItem(CLAVE) === "claro" ? "claro" : "oscuro"; } catch { return "oscuro"; }
}
export function ponerTema(t: Tema) {
  try { localStorage.setItem(CLAVE, t); } catch { /* sin almacenamiento: igual cambia en esta pestaña */ }
  oyentes.forEach((f) => f());
}
function suscribir(f: () => void) {
  oyentes.add(f);
  const alGuardar = (e: StorageEvent) => { if (e.key === CLAVE) f(); };
  window.addEventListener("storage", alGuardar);
  return () => { oyentes.delete(f); window.removeEventListener("storage", alGuardar); };
}
export function useTema(): Tema { return useSyncExternalStore(suscribir, leerTema, () => "oscuro"); }
