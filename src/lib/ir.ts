"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";

/**
 * Cambiar de pantalla. Si solo cambia lo que va después del "?" (abrir una ficha, un mueble), no se le pregunta nada
 * al servidor: se abre al instante y también sin internet.
 */
export function useIr() {
  const router = useRouter();
  return useMemo(() => {
    const mover = (url: string, como: "push" | "replace") => {
      if (new URL(url, location.href).pathname === location.pathname) window.history[como === "push" ? "pushState" : "replaceState"](null, "", url);
      else router[como](url);
    };
    return { ir: (url: string) => mover(url, "push"), cambiar: (url: string) => mover(url, "replace") };
  }, [router]);
}
