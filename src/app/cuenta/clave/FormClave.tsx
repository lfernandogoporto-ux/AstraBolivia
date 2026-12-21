"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { claveLista } from "@/app/(app)/personas/acciones";

export function FormClave({ primera = false }: { primera?: boolean }) {
  const [a, setA] = useState(""), [b, setB] = useState(""), [error, setError] = useState(""), [cargando, setCargando] = useState(false);
  const [guardada, setGuardada] = useState(false); // ya se cambió: si falla lo que sigue, reintentar no la cambia otra vez
  const router = useRouter();

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (a.length < 8) return setError("Usa al menos 8 caracteres.");
    if (!/\p{L}/u.test(a) || !/\d/.test(a)) return setError("Usa letras y al menos un número.");
    if (a !== b) return setError("Las dos contraseñas no son iguales.");
    setCargando(true); setError("");
    const falla = await cambiar().catch(() => "No hay conexión con el inventario. Revisa tu internet y prueba de nuevo.");
    if (falla) { setCargando(false); return setError(falla); }
    router.replace("/inicio"); router.refresh();
  }

  async function cambiar(): Promise<string> {
    const auth = createClient().auth;
    if (!guardada) {
      const { error } = await auth.updateUser({ password: a });
      if (error) {
        if (error.status === 0) return "No hay conexión con el inventario. Revisa tu internet y prueba de nuevo.";
        if (error.code === "same_password") return "Elige una contraseña distinta a la anterior.";
        if (error.code === "weak_password") return "Esa contraseña es fácil de adivinar. Hazla más larga y mezcla mayúsculas, minúsculas y números.";
        return "No se pudo guardar. Sal, vuelve a entrar y prueba de nuevo.";
      }
      setGuardada(true);
      // si alguien más tenía la anterior, queda afuera: se cierra en los demás aparatos
      await auth.signOut({ scope: "others" }).catch(() => null);
    }
    const { data } = await auth.getClaims();
    if (!data?.claims.app_metadata?.clave_temporal) return "";
    if (!(await claveLista()).ok) return "Tu contraseña ya se guardó, pero faltó un paso. Toca el botón otra vez.";
    const { error } = await auth.refreshSession(); // la sesión todavía dice que la clave es temporal
    return error ? "Tu contraseña ya se guardó, pero faltó un paso. Toca el botón otra vez." : "";
  }

  return (
    <form onSubmit={guardar} className="clave-form" noValidate>
      <h1>{primera ? "Crea tu propia contraseña" : "Crea tu contraseña"}</h1>
      <p>{primera ? "La clave que te dieron era solo para esta primera vez. Desde ahora entras con la tuya." : "La usarás para entrar al inventario de ASTRA."}</p>
      <label>Contraseña nueva<input type="password" autoComplete="new-password" required minLength={8} value={a} onChange={(e) => setA(e.target.value)} /></label>
      <label>Repítela<input type="password" autoComplete="new-password" required minLength={8} value={b} onChange={(e) => setB(e.target.value)} /></label>
      <p className="clave-pista">Mínimo 8 caracteres, con letras y números. Se cierra la sesión en tus otros aparatos.</p>
      {error && <p role="alert" className="clave-error">{error}</p>}
      <button type="submit" disabled={cargando}>{cargando ? "Guardando…" : "Guardar y entrar"}</button>
    </form>
  );
}
