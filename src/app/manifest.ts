import type { MetadataRoute } from "next";

// Esto hace que se pueda instalar como app en la tablet y el celular (PWA).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ASTRA Inventario",
    short_name: "Inventario",
    description: "Qué hay, dónde está y quién lo tiene en ASTRA Bolivia.",
    start_url: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#0b1f4b",
    theme_color: "#0b1f4b",
    lang: "es",
    icons: [
      { src: "/icono.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icono-maskable.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}
