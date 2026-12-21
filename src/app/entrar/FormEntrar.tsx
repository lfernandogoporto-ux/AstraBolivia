"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient, supabaseListo } from "@/lib/supabase/client";

// Por ahora se entra solo con correo y contraseña. Google se puede sumar después sin tocar la base.
type Modo = "correo" | "olvide" | "enviado";

const nada = () => () => {};
const correoBien = (c: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c.trim());

/** Qué falta antes de mandar; el navegador no lo dice (sus globitos salen en otro idioma y se ven distintos en cada celular). */
function falta(form: HTMLFormElement, correo: string, clave?: string) {
  const mal = !correo.trim() ? "Escribe tu correo." : !correoBien(correo) ? "Revisa el correo: le falta la @ o el final, como .com." : clave === "" ? "Escribe tu contraseña." : "";
  if (mal) form.querySelector<HTMLInputElement>(mal.includes("contraseña") ? "input[type=password]" : "input[type=email]")?.focus();
  return mal;
}

/** Qué decir cuando no se pudo entrar: no es lo mismo la clave mala que quedarse sin internet. */
export function porQueNoEntra(e: { status?: number; message: string }) {
  if (e.status === 0 || /fetch|network/i.test(e.message)) return "No hay conexión con el inventario. Revisa tu internet y prueba de nuevo.";
  if (e.status === 429) return "Probaste muchas veces seguidas. Espera un minuto y vuelve a intentar.";
  if ((e.status ?? 0) >= 500) return "El inventario no responde ahora mismo. Prueba en un momento.";
  return "El correo o la contraseña no coinciden.";
}

/** Le avisa al cohete de la escena: prende motores, se apaga o despega (entrar.css). */
const cohete = (estado?: "enciende" | "despega") => {
  const e = document.querySelector<HTMLElement>(".entrar");
  if (!e) return false;
  if (estado) e.dataset.estado = estado; else delete e.dataset.estado;
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
};

export function FormEntrar() {
  const errorLink = useSearchParams().get("error") === "link";
  const [modo, setModo] = useState<Modo>("correo");
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [error, setError] = useState(errorLink ? "El link ya venció o se usó. Pide uno nuevo." : "");
  const [cargando, setCargando] = useState(false);

  const router = useRouter();
  const sinConexion = !supabaseListo;
  // El botón espera a que la página termine de cargar: antes de eso, tocarlo solo la recargaba.
  const lista = useSyncExternalStore(nada, () => true, () => false);

  async function conCorreo(e: React.FormEvent) {
    e.preventDefault();
    if (sinConexion) return;
    const mal = falta(e.currentTarget as HTMLFormElement, correo, clave);
    if (mal) return setError(mal);
    setCargando(true);
    setError("");
    cohete("enciende");
    const { error } = await createClient().auth.signInWithPassword({ email: correo.trim().toLowerCase(), password: clave });
    if (error) { setCargando(false); cohete(); setError(porQueNoEntra(error)); }
    else {
      // el botón queda ocupado y el cohete despega mientras se abre el inventario
      if (cohete("despega")) await new Promise((r) => setTimeout(r, 750));
      router.replace("/inicio");
      router.refresh();
    }
  }

  async function mandarLink(e: React.FormEvent) {
    e.preventDefault();
    if (sinConexion) return;
    const mal = falta(e.currentTarget as HTMLFormElement, correo);
    if (mal) return setError(mal);
    setCargando(true);
    setError("");
    const { error } = await createClient().auth.resetPasswordForEmail(correo.trim().toLowerCase(), {
      redirectTo: `${location.origin}/auth/callback?siguiente=/cuenta/clave`,
    });
    setCargando(false);
    if (error) setError(error.code === "email_address_not_authorized" ? "La recuperación por correo todavía no está activada. Pídele una clave nueva al administrador de ASTRA." : error.status === 429 ? "Ya te mandamos un link hace poco. Espera un minuto y revisa tu correo." : error.status === 0 ? porQueNoEntra(error) : "No se pudo mandar el link. Revisa el correo.");
    else setModo("enviado");
  }

  return (
    <div className="panel-entrar" aria-live="polite">
      <h1>Entra al inventario</h1>
      <p className="en-bajada">Usa la cuenta con la que te invitaron.</p>

      {sinConexion && (
        <p className="en-aviso" role="status">
          Falta conectar la base de datos de ASTRA. La pantalla ya funciona, pero entrar se activa cuando exista el proyecto en Supabase.
        </p>
      )}

      {modo === "correo" && (
        <form className="en-acciones" onSubmit={conCorreo} noValidate>
          <label className="en-campo">
            <span>Correo</span>
            <input type="email" autoComplete="email" required value={correo} onChange={(e) => setCorreo(e.target.value)} />
          </label>
          <label className="en-campo">
            <span>Contraseña</span>
            <input type="password" autoComplete="current-password" required value={clave} onChange={(e) => setClave(e.target.value)} />
          </label>
          <button type="submit" className="en-btn en-principal" disabled={!lista || cargando || sinConexion}>{cargando ? "Entrando…" : "Entrar"}</button>
          <div className="en-enlaces">
            <button type="button" className="en-enlace" onClick={() => { setError(""); setModo("olvide"); }}>Olvidé mi contraseña</button>
          </div>
        </form>
      )}

      {modo === "olvide" && (
        <form className="en-acciones" onSubmit={mandarLink} noValidate>
          <p className="en-bajada">Te mandamos un link a tu correo para que crees una contraseña nueva.</p>
          <label className="en-campo">
            <span>Correo</span>
            <input type="email" autoComplete="email" required value={correo} onChange={(e) => setCorreo(e.target.value)} />
          </label>
          <button type="submit" className="en-btn en-principal" disabled={!lista || cargando || sinConexion}>{cargando ? "Mandando…" : "Mandar link"}</button>
          <div className="en-enlaces"><button type="button" className="en-enlace" onClick={() => { setError(""); setModo("correo"); }}>Volver</button></div>
        </form>
      )}

      {modo === "enviado" && (
        <div className="en-acciones">
          <p className="en-ok">Listo. Revisa tu correo y toca el link para crear tu contraseña nueva. Si no llega, pídele una clave nueva al administrador.</p>
          <button type="button" className="en-btn" onClick={() => setModo("correo")}>Volver a entrar</button>
        </div>
      )}

      {error && <p className="en-error" role="alert">{error}</p>}

      <p className="en-pie">¿No tienes cuenta? Pídele una invitación al administrador de ASTRA.</p>
    </div>
  );
}
