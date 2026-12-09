"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient, supabaseListo } from "@/lib/supabase/client";

// Por ahora se entra solo con correo y contraseña. Google se puede sumar después sin tocar la base.
type Modo = "correo" | "olvide" | "enviado";

export function FormEntrar() {
  const errorLink = useSearchParams().get("error") === "link";
  const [modo, setModo] = useState<Modo>("correo");
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [error, setError] = useState(errorLink ? "El link ya venció o se usó. Pide uno nuevo." : "");
  const [cargando, setCargando] = useState(false);

  const router = useRouter();
  const sinConexion = !supabaseListo;

  async function conCorreo(e: React.FormEvent) {
    e.preventDefault();
    if (sinConexion) return;
    setCargando(true);
    setError("");
    const { error } = await createClient().auth.signInWithPassword({ email: correo.trim().toLowerCase(), password: clave });
    setCargando(false);
    if (error) setError("El correo o la contraseña no coinciden.");
    else {
      router.replace("/inicio");
      router.refresh();
    }
  }

  async function mandarLink(e: React.FormEvent) {
    e.preventDefault();
    if (sinConexion) return;
    setCargando(true);
    setError("");
    const { error } = await createClient().auth.resetPasswordForEmail(correo.trim().toLowerCase(), {
      redirectTo: `${location.origin}/auth/callback?siguiente=/cuenta/clave`,
    });
    setCargando(false);
    if (error) setError("No se pudo mandar el link. Revisa el correo.");
    else setModo("enviado");
  }

  return (
    <div className="panel-entrar" aria-live="polite">
      <h1>Entra al inventario</h1>
      <p className="bajada">Usa la cuenta con la que te invitaron.</p>

      {sinConexion && (
        <p className="aviso" role="status">
          Falta conectar la base de datos de ASTRA. La pantalla ya funciona, pero entrar se activa cuando exista el proyecto en Supabase.
        </p>
      )}

      {modo === "correo" && (
        <form className="acciones" onSubmit={conCorreo}>
          <label className="campo">
            <span>Correo</span>
            <input type="email" autoComplete="email" required value={correo} onChange={(e) => setCorreo(e.target.value)} />
          </label>
          <label className="campo">
            <span>Contraseña</span>
            <input type="password" autoComplete="current-password" required value={clave} onChange={(e) => setClave(e.target.value)} />
          </label>
          <button type="submit" className="btn principal" disabled={cargando || sinConexion}>{cargando ? "Entrando…" : "Entrar"}</button>
          <div className="enlaces">
            <button type="button" className="enlace" onClick={() => setModo("olvide")}>Olvidé mi contraseña</button>
          </div>
        </form>
      )}

      {modo === "olvide" && (
        <form className="acciones" onSubmit={mandarLink}>
          <p className="bajada">Te mandamos un link a tu correo para que crees una contraseña nueva.</p>
          <label className="campo">
            <span>Correo</span>
            <input type="email" autoComplete="email" required value={correo} onChange={(e) => setCorreo(e.target.value)} />
          </label>
          <button type="submit" className="btn principal" disabled={cargando || sinConexion}>{cargando ? "Mandando…" : "Mandar link"}</button>
          <div className="enlaces"><button type="button" className="enlace" onClick={() => setModo("correo")}>Volver</button></div>
        </form>
      )}

      {modo === "enviado" && (
        <div className="acciones">
          <p className="ok">Listo. Revisa tu correo y toca el link para crear tu contraseña nueva.</p>
          <button type="button" className="btn" onClick={() => setModo("correo")}>Volver a entrar</button>
        </div>
      )}

      {error && <p className="error" role="alert">{error}</p>}

      <p className="pie">¿No tienes cuenta? Pídele una invitación al administrador de ASTRA.</p>
    </div>
  );
}
