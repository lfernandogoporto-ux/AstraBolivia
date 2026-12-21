import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { esPublica } from "@/lib/rutas";

/** Renueva la sesión. `extra` son cabeceras que también se pasan a la página (la política de contenido y su nonce). */
export async function updateSession(request: NextRequest, extra: Record<string, string> = {}) {
  const seguir = () => {
    const headers = new Headers(request.headers);
    for (const [k, v] of Object.entries(extra)) headers.set(k, v);
    return NextResponse.next({ request: { headers } });
  };
  let response = seguir();

  // Sin Supabase conectado todavía, solo se muestra la pantalla de entrada.
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    return response;
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = seguir();
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    },
  );

  // No poner código entre createServerClient y getClaims (lo pide Supabase).
  const { data } = await supabase.auth.getClaims();

  const ruta = request.nextUrl.pathname;
  if (!data?.claims && !esPublica(ruta)) {
    const url = request.nextUrl.clone();
    url.pathname = "/entrar";
    return NextResponse.redirect(url);
  }

  // Quien entra con la clave temporal que le dio el administrador primero crea la suya.
  if (data?.claims?.app_metadata?.clave_temporal && !esPublica(ruta) && ruta !== "/cuenta/clave") {
    const url = request.nextUrl.clone();
    url.pathname = "/cuenta/clave";
    url.search = "?primera=1";
    const desvio = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => desvio.cookies.set(c)); // si la sesión se renovó, no se pierde en el desvío
    return desvio;
  }

  return response;
}
