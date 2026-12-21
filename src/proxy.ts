import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { nuevoNonce, politicaContenido } from "@/lib/seguridad";

export async function proxy(request: NextRequest) {
  const nonce = nuevoNonce();
  const politica = politicaContenido(nonce);
  // Next lee la política de la petición para ponerle el nonce a sus scripts; el navegador, de la respuesta.
  const extra = { "x-nonce": nonce, "Content-Security-Policy": politica };
  const response = await updateSession(request, extra);
  response.headers.set("Content-Security-Policy", politica);
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw\\.js|icono|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
