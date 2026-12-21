import type { NextConfig } from "next";

// La política de contenido (CSP) la pone src/proxy.ts en cada visita, con su nonce (src/lib/seguridad.ts).
// Aquí van las demás cabeceras, que son iguales para todo.
const cabeceras = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // La cámara queda permitida para este sitio (fotos de productos y etiquetas); lo demás, apagado.
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=(), bluetooth=(), serial=(), hid=(), midi=(), display-capture=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
  { key: "Origin-Agent-Cluster", value: "?1" },
];

const nextConfig: NextConfig = {
  // Cambia en cada publicación: así la app instalada sabe que hay una versión nueva (src/app/sw.js).
  env: { VERSION_APP: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ?? String(Date.now()) },
  // Las pantallas no traen datos (llegan aparte): lo ya bajado sirve por una hora y cambiar de pantalla es instantáneo.
  experimental: { staleTimes: { dynamic: 3600, static: 3600 } },
  // Sin páginas armadas de antemano: cada una lleva el nonce de su visita (ver src/lib/seguridad.ts).
  poweredByHeader: false,
  devIndicators: false, // el botón de Next tapaba el título en el celular
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/(.*)", headers: cabeceras },
      // El logo va en los correos de ASTRA: es lo único que otras páginas (Gmail, Outlook…) pueden mostrar.
      { source: "/icono-192.png", headers: [{ key: "Cross-Origin-Resource-Policy", value: "cross-origin" }] },
    ];
  },
};

export default nextConfig;
