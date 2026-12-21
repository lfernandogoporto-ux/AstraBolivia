"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function FormClave() {
  const [a, setA] = useState(""), [b, setB] = useState(""), [error, setError] = useState(""), [cargando, setCargando] = useState(false);
  const router = useRouter();
  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (a.length < 8) return setError("Usa al menos 8 caracteres.");
    if (a !== b) return setError("Las dos contraseñas no son iguales.");
    setCargando(true); setError("");
    const { error } = await createClient().auth.updateUser({ password: a });
    setCargando(false);
    if (error) return setError(/same/i.test(error.message) ? "Elige una contraseña distinta a la anterior." : "No se pudo guardar. Pide un link nuevo desde “Olvidé mi contraseña”.");
    router.replace("/inicio"); router.refresh();
  }
  return (
    <form onSubmit={guardar} className="clave-form" noValidate>
      <h1>Crea tu contraseña</h1>
      <p>La usarás para entrar al inventario de ASTRA.</p>
      <label>Contraseña nueva<input type="password" autoComplete="new-password" required minLength={8} value={a} onChange={(e) => setA(e.target.value)} /></label>
      <label>Repítela<input type="password" autoComplete="new-password" required minLength={8} value={b} onChange={(e) => setB(e.target.value)} /></label>
      {error && <p role="alert" className="clave-error">{error}</p>}
      <button type="submit" disabled={cargando}>{cargando ? "Guardando…" : "Guardar y entrar"}</button>
    </form>
  );
}
