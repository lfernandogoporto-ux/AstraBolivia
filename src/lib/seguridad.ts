// Política de contenido estricta: cada visita trae un número de un solo uso (nonce) y solo corren
// los scripts que lo llevan. Así un script colado en la página no se ejecuta aunque alguien logre meterlo.
// Next pone el nonce solo en sus scripts al leer esta cabecera (guía "Content Security Policy").

const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://*.supabase.co";
const supabaseWs = supabase.replace(/^https:/, "wss:");

/** Un número al azar distinto en cada visita, en base64. */
export const nuevoNonce = () => btoa(crypto.randomUUID());

export function politicaContenido(nonce: string, desarrollo = process.env.NODE_ENV === "development") {
  return [
    "default-src 'self'",
    // 'strict-dynamic': lo que carga un script con nonce también puede correr (los trozos de Next).
    // En desarrollo React necesita eval para mostrar los errores; en producción no.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${desarrollo ? " 'unsafe-eval'" : ""}`,
    // Los estilos en línea de React (style={…}) no ejecutan código: se permiten.
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${supabase}`,
    "font-src 'self'",
    `connect-src 'self' ${supabase} ${supabaseWs}`,
    "media-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "frame-src 'none'",
    "manifest-src 'self'",
    "worker-src 'self' blob:",
    ...(desarrollo ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}
