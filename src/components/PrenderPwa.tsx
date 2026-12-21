"use client";

import { useEffect } from "react";
import { iniciarPwa } from "@/lib/pwa";

/** Va en todas las páginas, también en la portada y la entrada: así la app se prepara desde la primera visita. */
export function PrenderPwa() {
  useEffect(() => iniciarPwa(), []);
  return null;
}
