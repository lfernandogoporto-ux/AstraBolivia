"use client";

import { useState, useSyncExternalStore } from "react";
import { llamar } from "@/lib/acciones";
import { useDatos } from "@/lib/datos";
import { activarPush, apagarPush, usePush } from "@/lib/push";
import { instalada } from "@/lib/pwa";
import { BotonInstalar } from "./Instalar";
import { Icono } from "./iconos";
import { useAviso } from "./ui";

/** Prender, probar y apagar las notificaciones de este aparato. Va en la hoja de la campana. */
export function ActivarAvisos() {
  const { api } = useDatos();
  const cuida = api.puede("admin", "directivo", "staff"); // a los demás solo les llega lo suyo
  const estado = usePush();
  const aviso = useAviso();
  const [ocupado, setOcupado] = useState(false);
  const [falla, setFalla] = useState("");
  const hacer = async (f: () => Promise<void>) => { setOcupado(true); setFalla(""); try { await f(); } finally { setOcupado(false); } };
  if (estado === "mirando" || estado === "no-hay") return null;
  if (estado === "prendido") return (
    <div className="aviso-permiso">
      <Icono n="check" s={20} />
      <div><b>Te aviso en este aparato</b><span>También con la app cerrada: {cuida ? "cuando algo se acaba o vuelve dañado, y cada mañana lo que te toca" : "cada mañana, lo que tienes que devolver y tus cursos"}.</span></div>
      <div className="fila junto">
        <button type="button" className="btn fantasma chico" disabled={ocupado} onClick={() => void hacer(apagarPush)}>Apagar</button>
        <button type="button" className="btn sec chico" disabled={ocupado} aria-busy={ocupado} onClick={() => void hacer(async () => { const r = await llamar("push_probar"); aviso(r.ok ? "Va en camino. Cierra la app y mira si llega." : r.error, { tono: r.ok ? "ok" : "error" }); })}>Probar</button>
      </div>
    </div>
  );
  if (estado === "instalar") return (
    <div className="aviso-permiso">
      <Icono n="campana" s={20} />
      <div><b>En iPhone, primero instala la app</b><span>Apple solo deja avisar a las apps que están en la pantalla de inicio.</span></div>
      <BotonInstalar className="btn chico">Ver cómo</BotonInstalar>
    </div>
  );
  if (estado === "bloqueado") return (
    <div className="aviso-permiso">
      <Icono n="alerta" s={20} />
      <div><b>Los avisos están bloqueados</b><span>{instalada() ? "Entra a los ajustes de tu celular, busca ASTRA en Notificaciones y permítelas." : "Toca el candado junto a la dirección, busca Notificaciones y elige Permitir."}</span></div>
    </div>
  );
  return (
    <div className="aviso-permiso">
      <Icono n="campana" s={20} />
      <div><b>¿Te aviso en este aparato?</b><span>Te llega aunque la app esté cerrada: {cuida ? "cuando algo se acaba o vuelve dañado, y lo que te toca devolver" : "lo que tienes que devolver y tus cursos"}.</span>{falla && <span className="aviso-falla" role="alert">{falla}</span>}</div>
      <button type="button" className="btn chico" disabled={ocupado} aria-busy={ocupado} onClick={() => void hacer(async () => { const r = await activarPush(); if (r.ok) aviso("Listo. Te aviso en este aparato."); else setFalla(r.error); })}>Activar</button>
    </div>
  );
}

const VISTO = "astra-avisar-visto";
const oyentes = new Set<() => void>();
const suscribir = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; };
const visto = () => { try { return localStorage.getItem(VISTO) === "1" || !instalada(); } catch { return true; } };

/** Con la app ya instalada, invita una vez a prender los avisos. */
export function TarjetaAvisos() {
  const estado = usePush();
  const oculta = useSyncExternalStore(suscribir, visto, () => true);
  if (estado !== "apagado" || oculta) return null;
  const cerrar = () => { try { localStorage.setItem(VISTO, "1"); } catch { /* sin acceso */ } oyentes.forEach((f) => f()); };
  return <section className="tarjeta tarjeta-avisar" aria-label="Activar avisos"><ActivarAvisos /><button type="button" className="btn fantasma chico" onClick={cerrar}>Ahora no</button></section>;
}
