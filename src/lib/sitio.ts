/** La dirección pública de ASTRA Inventario. */
export const SITIO_PUBLICO = "https://astra-inventario.vercel.app";

/** El link que se manda a otras personas: aunque se invite desde la computadora donde se programa, tiene que abrirles. */
export const sitioParaCompartir = (origen: string) => (/^https?:\/\/(localhost|127\.|192\.168\.|10\.)/.test(origen) ? SITIO_PUBLICO : origen);

/** El mensaje para WhatsApp con el que entra una persona invitada. */
export function mensajeInvitacion(p: { nombre: string; correo: string; clave: string; origen: string }) {
  return `Hola ${p.nombre.trim().split(" ")[0]}, ya tienes acceso al inventario de ASTRA.

*1. Entra aquí:* ${sitioParaCompartir(p.origen)}/entrar
Correo: ${p.correo}
Clave temporal: ${p.clave}
La primera vez te va a pedir que crees tu propia contraseña.

*2. Tenla como app en tu celular*
Android: ábrela en Chrome, entra y toca "Instalar".
iPhone: ábrela en Safari, toca Compartir y luego "Agregar a inicio".

*3. Activa los avisos*
Dentro de la app toca la campana y luego "Activar". Te llegan aunque la app esté cerrada.`;
}
