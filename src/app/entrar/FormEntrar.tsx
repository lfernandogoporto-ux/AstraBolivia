"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient, supabaseListo } from "@/lib/supabase/client";

type Modo = "inicio" | "correo" | "olvide" | "enviado";

export function FormEntrar() {
  const errorLink = useSearchParams().get("error") === "link";
  const [modo, setModo] = useState<Modo>("inicio");
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [error, setError] = useState(errorLink ? "El link ya venció o se usó. Pide uno nuevo." : "");
  const [cargando, setCargando] = useState(false);

  const router = useRouter();
  const sinConexion = !supabaseListo;

  async function conGoogle() {
    if (sinConexion) return;
    setCargando(true);
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${location.origin}/auth/callback?siguiente=/inicio` },
    });
    if (error) {
      setError("No se pudo abrir Google. Intenta de nuevo.");
      setCargando(false);
    }
  }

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

      {modo === "inicio" && (
        <div className="acciones">
          <button type="button" className="btn google" onClick={conGoogle} disabled={cargando || sinConexion}>
            <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M45 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8c-.5 2.8-2.1 5.1-4.4 6.7v5.5h7.1c4.2-3.8 6.5-9.5 6.5-16.2Z"/><path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.3l-7.1-5.5c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.5-3.8-12.2-9H4.5v5.7C8.1 41.2 15.5 46 24 46Z"/><path fill="#FBBC05" d="M11.8 28.3c-.4-1.3-.7-2.7-.7-4.3s.3-3 .7-4.3v-5.7H4.5A22 22 0 0 0 2 24c0 3.5.8 6.9 2.5 9.9l7.3-5.6Z"/><path fill="#EA4335" d="M24 10.8c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3A22 22 0 0 0 4.5 14l7.3 5.7c1.7-5.1 6.5-8.9 12.2-8.9Z"/></svg>
            Entrar con Google
          </button>
          <button type="button" className="btn" onClick={() => setModo("correo")}>Entrar con correo y contraseña</button>
        </div>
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
            <button type="button" className="enlace" onClick={() => setModo("inicio")}>Volver</button>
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
