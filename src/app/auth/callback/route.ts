import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Solo se vuelve a una ruta de este mismo sitio: nada de "//otro.com", "/\otro.com" ni direcciones completas.
function destinoSeguro(siguiente: string | null, origen: string) {
  if (!siguiente || !siguiente.startsWith("/") || siguiente.startsWith("//") || siguiente.includes("\\")) return "/inicio";
  try {
    const url = new URL(siguiente, origen);
    return url.origin === origen ? `${url.pathname}${url.search}` : "/inicio";
  } catch {
    return "/inicio";
  }
}

// Vuelta de "Entrar con Google" y de los links del correo (invitación, nueva contraseña).
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const destino = destinoSeguro(searchParams.get("siguiente"), origin);

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${destino}`);
  }

  return NextResponse.redirect(`${origin}/entrar?error=link`);
}
