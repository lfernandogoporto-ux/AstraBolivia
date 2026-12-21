import type { MetadataRoute } from "next";

// Esto hace que se pueda instalar como app en la tablet, el celular y la computadora (PWA).
// El ícono del iPhone (apple-icon.png) y el de la pestaña (icon.png, favicon.ico) los toma Next de esta carpeta.
const acceso = { sizes: "192x192", type: "image/png", src: "/icono-192.png" };

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "ASTRA Inventario",
    short_name: "ASTRA",
    description: "Qué hay, dónde está y quién lo tiene en ASTRA Bolivia.",
    start_url: "/inicio", // la app instalada abre el inventario, no la portada (sin sesión lleva a entrar)
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#0b1f4b",
    theme_color: "#0b1f4b",
    lang: "es",
    categories: ["business", "productivity"],
    icons: [
      { src: "/icono-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icono-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      // Android recorta el ícono en círculo, gota o cuadrado: en estos el logo va más al centro.
      { src: "/icono-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icono-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Lo que se ve antes de instalar.
    screenshots: [
      { src: "/portada/inventario.webp", sizes: "1920x1200", type: "image/webp", form_factor: "wide", label: "El inventario en la computadora" },
      { src: "/portada/reservas.webp", sizes: "780x1688", type: "image/webp", form_factor: "narrow", label: "Las reservas en el celular" },
    ],
    // Al dejar apretado el ícono.
    shortcuts: [
      { name: "Buscar en el inventario", short_name: "Inventario", url: "/inventario", icons: [acceso] },
      { name: "Plano del edificio", short_name: "Plano", url: "/plano", icons: [acceso] },
      { name: "Préstamos", url: "/prestamos", icons: [acceso] },
    ],
  };
}
