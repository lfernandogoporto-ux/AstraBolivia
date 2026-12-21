"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient, supabaseListo } from "@/lib/supabase/client";

// Por ahora se entra solo con correo y contraseña. Google se puede sumar después sin tocar la base.
type Modo = "correo" | "olvide" | "codigo";
const ESPERA = 60; // segundos entre un código y otro: lo pide Supabase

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
  const [error, setError] = useState(errorLink ? "Ese link ya venció o se usó. Pide un código nuevo." : "");
  const [cargando, setCargando] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [falta60, setFalta60] = useState(0);
  useEffect(() => { if (falta60 <= 0) return; const t = setTimeout(() => setFalta60(falta60 - 1), 1000); return () => clearTimeout(t); }, [falta60]);
  const ir = (m: Modo) => { setError(""); setCodigo(""); setModo(m); };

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

  // La recuperación va con un código y no con un link: el link abre el navegador en vez de la app instalada, y solo sirve
  // en el aparato donde se pidió. El código se escribe aquí mismo, en cualquiera.
  async function pedirCodigo() {
    setCargando(true);
    setError("");
    setCodigo("");
    const { error } = await createClient().auth.resetPasswordForEmail(correo.trim().toLowerCase(), {
      redirectTo: `${location.origin}/auth/callback?siguiente=/cuenta/clave`,
    });
    setCargando(false);
    if (error) return setError(error.code === "email_address_not_authorized" ? "La recuperación por correo todavía no está activada. Pídele una clave nueva al administrador de ASTRA." : error.status === 429 ? "Ya te mandamos un código hace poco. Revisa tu correo o espera un minuto." : error.status === 0 ? porQueNoEntra(error) : "No se pudo mandar el código. Revisa el correo.");
    setFalta60(ESPERA);
    setModo("codigo");
  }

  async function conCodigo(e: React.FormEvent) {
    e.preventDefault();
    if (sinConexion) return;
    if (codigo.length < 6) { (e.currentTarget as HTMLFormElement).querySelector("input")?.focus(); return setError("Escribe todos los números que te llegaron al correo."); }
    setCargando(true);
    setError("");
    const { error } = await createClient().auth.verifyOtp({ email: correo.trim().toLowerCase(), token: codigo, type: "recovery" });
    if (error) {
      setCargando(false); setCodigo("");
      return setError(error.status === 0 || (error.status ?? 0) >= 500 ? porQueNoEntra(error) : error.status === 429 ? "Probaste muchas veces seguidas. Espera un minuto y vuelve a intentar." : "Ese código no es, o ya venció. Revisa el último correo que te llegó o pide otro.");
    }
    router.replace("/cuenta/clave"); // el código ya abrió la sesión: falta crear la contraseña nueva
    router.refresh();
  }

  const aviso = error && <p className="en-error" role="alert">{error}</p>;
  return (
    <div className="panel-entrar" aria-live="polite">
      <h1>{modo === "correo" ? "Entra al inventario" : modo === "olvide" ? "Recupera tu contraseña" : "Escribe tu código"}</h1>
      {modo === "correo" && <p className="en-bajada">Usa la cuenta con la que te invitaron.</p>}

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
            <button type="button" className="en-enlace" onClick={() => ir("olvide")}>Olvidé mi contraseña</button>
          </div>
        </form>
      )}

      {modo === "olvide" && (
        <form className="en-acciones" noValidate onSubmit={(e) => { e.preventDefault(); if (sinConexion) return; const mal = falta(e.currentTarget, correo); if (mal) setError(mal); else void pedirCodigo(); }}>
          <p className="en-bajada">Te mandamos un código a tu correo para que crees una contraseña nueva.</p>
          <label className="en-campo">
            <span>Correo</span>
            <input type="email" autoComplete="email" required value={correo} onChange={(e) => setCorreo(e.target.value)} />
          </label>
          {aviso}
          <button type="submit" className="en-btn en-principal" disabled={!lista || cargando || sinConexion}>{cargando ? "Mandando…" : "Mandar código"}</button>
          <div className="en-enlaces">
            <button type="button" className="en-enlace" onClick={() => ir("correo")}>Volver</button>
            <button type="button" className="en-enlace" onClick={(e) => { const mal = falta(e.currentTarget.form!, correo); if (mal) setError(mal); else ir("codigo"); }}>Ya tengo un código</button>
          </div>
        </form>
      )}

      {modo === "codigo" && (
        <form className="en-acciones" onSubmit={conCodigo} noValidate>
          <p className="en-bajada">Lo mandamos a <b>{correo.trim().toLowerCase()}</b>. Vence pronto, y si no lo ves, mira en Spam.</p>
          <label className="en-campo en-codigo">
            <span>Código</span>
            {/* one-time-code: el iPhone y Android lo sugieren solos al llegar */}
            <input type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={8} autoFocus value={codigo} onChange={(e) => { setError(""); setCodigo(e.target.value.replace(/\D/g, "").slice(0, 8)); }} placeholder="00000000" />
          </label>
          {aviso}
          <button type="submit" className="en-btn en-principal" disabled={!lista || cargando || sinConexion}>{cargando ? "Revisando…" : "Continuar"}</button>
          <div className="en-enlaces">
            <button type="button" className="en-enlace" onClick={() => ir("olvide")}>Cambiar correo</button>
            <button type="button" className="en-enlace" disabled={falta60 > 0 || cargando} onClick={() => void pedirCodigo()}>{falta60 > 0 ? `Mandar otro en ${falta60} s` : "Mandar otro código"}</button>
          </div>
          <p className="en-nota">¿No te llega? El administrador también te puede dar una clave nueva.</p>
        </form>
      )}

      {modo === "correo" && aviso}

      <p className="en-pie">¿No tienes cuenta? Pídele una invitación al administrador de ASTRA.</p>
    </div>
  );
}
