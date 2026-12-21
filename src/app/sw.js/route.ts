import { readFileSync } from "node:fs";
import { join } from "node:path";

// El navegador compara este archivo en cada visita: si cambió la versión, prepara la nueva y la app ofrece actualizar.
export const dynamic = "force-static";

export function GET() {
  const codigo = readFileSync(join(process.cwd(), "src/pwa/trabajador.js"), "utf8").replace("__VERSION__", process.env.VERSION_APP ?? "local");
  const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  return new Response(codigo, {
    headers: {
      "Content-Type": "text/javascript; charset=utf-8",
      "Cache-Control": "no-cache, no-store, must-revalidate",
      "Content-Security-Policy": `default-src 'none'; script-src 'self'; connect-src 'self' ${supabase}`.trim(),
    },
  });
}
