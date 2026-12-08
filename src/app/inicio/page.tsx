import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const ROL: Record<string, string> = {
  admin: "Administrador",
  directivo: "Directivo",
  staff: "Staff",
  mentor: "Mentor",
  consulta: "Solo consulta",
};

// La página queda lista al instante; lo que depende de la sesión llega dentro del Suspense.
export default function Inicio() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) redirect("/entrar");

  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "grid",
        placeItems: "center",
        padding: 24,
        color: "#eaf2ff",
        background: "radial-gradient(100% 80% at 20% 10%, #163a82 0%, #0b1f4b 36%, #050b1f 75%)",
      }}
    >
      <div style={{ maxWidth: 520 }}>
        <Suspense fallback={<p style={{ color: "rgba(234,242,255,.7)" }}>Cargando tu cuenta…</p>}>
          <Bienvenida />
        </Suspense>
      </div>
    </main>
  );
}

async function Bienvenida() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");

  const { data: persona } = await supabase.from("personas").select("nombre, rol").eq("user_id", data.claims.sub).maybeSingle();

  return persona ? (
    <>
      <h1 style={{ fontSize: 40 }}>Hola, {persona.nombre.split(" ")[0]}</h1>
      <p>Entraste como {ROL[persona.rol] ?? persona.rol}. El plano, el buscador y los préstamos llegan en los próximos pasos.</p>
    </>
  ) : (
    <>
      <h1 style={{ fontSize: 40 }}>Tu cuenta no tiene ficha todavía</h1>
      <p>Entraste, pero tu correo no está en la lista de personas de ASTRA. Pídele al administrador que te invite con este correo.</p>
    </>
  );
}
