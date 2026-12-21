// Reglas de rutas que comparten el proxy y la vuelta de inicio de sesión. Viven aquí para poder probarlas solas.

const PUBLICAS = ["/entrar", "/auth", "/sin-conexion"];

/** Páginas que se ven sin sesión: la portada, la entrada, la vuelta de los links del correo y el aviso de que no hay internet. */
export const esPublica = (ruta: string) =>
  ruta === "/" || PUBLICAS.some((p) => ruta === p || ruta.startsWith(`${p}/`));

/** Solo se vuelve a una ruta de este mismo sitio: nada de "//otro.com", "/\otro.com" ni direcciones completas. */
export function destinoSeguro(siguiente: string | null, origen: string) {
  if (!siguiente || !siguiente.startsWith("/") || siguiente.startsWith("//") || siguiente.includes("\\")) return "/inicio";
  try {
    const url = new URL(siguiente, origen);
    return url.origin === origen ? `${url.pathname}${url.search}` : "/inicio";
  } catch {
    return "/inicio";
  }
}
