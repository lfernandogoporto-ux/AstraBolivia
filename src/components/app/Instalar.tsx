"use client";

import { useState, useSyncExternalStore } from "react";
import { instalarApp, usePwa } from "@/lib/pwa";
import { Hoja } from "./ui";

const VISTO = "astra-instalar-visto";
const oyentes = new Set<() => void>();
const suscribir = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; };
const visto = () => { try { return localStorage.getItem(VISTO) === "1"; } catch { return true; } };

/** Botón para instalar ASTRA en este aparato. No sale si ya está instalada o si el navegador no lo permite. */
export function BotonInstalar({ className, children, alTocar }: { className?: string; children: React.ReactNode; alTocar?: () => void }) {
  const { instalar } = usePwa();
  const [pasos, setPasos] = useState(false);
  if (instalar === "no") return null;
  return (
    <>
      <button type="button" className={className} onClick={() => { if (instalar === "boton") { void instalarApp(); alTocar?.(); } else setPasos(true); }}>{children}</button>
      {pasos && (
        <Hoja abierta onCerrar={() => { setPasos(false); alTocar?.(); }} titulo="Instalar en tu iPhone" sub="Son tres toques, en Safari">
          <ol className="pasos-instalar">
            <li><b>1</b><span>Toca <strong>Compartir</strong>, el cuadrito con una flecha hacia arriba.</span></li>
            <li><b>2</b><span>Baja y elige <strong>Agregar a inicio</strong>.</span></li>
            <li><b>3</b><span>Toca <strong>Agregar</strong>. ASTRA queda entre tus apps.</span></li>
          </ol>
          <p className="sub" style={{ margin: 0 }}>La primera vez que la abras desde ahí te pide entrar otra vez. Es normal.</p>
        </Hoja>
      )}
    </>
  );
}

/** Invitación a instalarla, en el panel. Si la persona dice que no, no vuelve a salir. */
export function TarjetaInstalar() {
  const { instalar } = usePwa();
  const oculta = useSyncExternalStore(suscribir, visto, () => true);
  if (instalar === "no" || oculta) return null;
  const cerrar = () => { try { localStorage.setItem(VISTO, "1"); } catch { /* sin acceso */ } oyentes.forEach((f) => f()); };
  return (
    <section className="tarjeta tarjeta-instalar" aria-label="Instalar la app">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icono-192.png" alt="" width={52} height={52} />
      <div><b>Ten ASTRA como app en este aparato</b><p className="sub">Se abre con un toque, a pantalla completa y también sin internet.</p></div>
      <div className="fila junto"><button type="button" className="btn fantasma chico" onClick={cerrar}>Ahora no</button><BotonInstalar className="btn chico" alTocar={cerrar}>Instalar</BotonInstalar></div>
    </section>
  );
}
