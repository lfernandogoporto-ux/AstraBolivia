"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { useDatos } from "@/lib/datos";
import { alCambiarCola, colaTexto, descartarPendiente, esMio, reintentarPendiente, type Pendiente } from "@/lib/acciones";
import { actualizar, usePwa } from "@/lib/pwa";
import { Hoja } from "./ui";
import { Icono } from "./iconos";

const hora = (ms: number) => new Intl.DateTimeFormat("es-BO", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/La_Paz" }).format(ms).replace(".", "");

/** Lo que esta persona hizo sin internet en este aparato: lo que espera y lo que la base no aceptó. */
export function useCola() {
  const { api } = useDatos();
  const texto = useSyncExternalStore(alCambiarCola, colaTexto, () => "[]");
  return useMemo(() => {
    let todos: Pendiente[] = [];
    try { todos = (JSON.parse(texto) as Pendiente[]).filter(esMio); } catch { /* dañada */ }
    return { espera: todos.filter((p) => !p.error), rechazados: todos.filter((p) => p.error), de: api.yo?.id };
  }, [texto, api.yo?.id]);
}

/** Va en la barra de arriba: solo aparece cuando hay algo que saber. */
export function EstadoRed() {
  const { enLinea, copiaDe } = useDatos();
  const { espera, rechazados } = useCola();
  const [abierta, setAbierta] = useState(false);
  if (enLinea && !espera.length && !rechazados.length) return null;
  const n = espera.length;
  return (
    <>
      <button type="button" className={`estado-red${rechazados.length ? " mal" : ""}`} onClick={() => setAbierta(true)} aria-label={!enLinea ? `Sin internet${n ? `, ${n} por enviar` : ""}` : rechazados.length ? `${rechazados.length} sin registrar` : `Enviando ${n}`}>
        <Icono n={enLinea ? (rechazados.length ? "alerta" : "reloj") : "sinred"} s={15} />
        <span>{!enLinea ? "Sin internet" : rechazados.length ? "No se envió" : "Enviando"}</span>{(n > 0 || rechazados.length > 0) && <b>{rechazados.length || n}</b>}
      </button>
      {abierta && (
        <Hoja abierta onCerrar={() => setAbierta(false)} titulo={enLinea ? "Movimientos por enviar" : "Estás sin internet"}
          sub={enLinea ? undefined : copiaDe ? `Ves el inventario como estaba el ${hora(copiaDe)}` : "Puedes seguir mirando lo que ya cargó"}>
          {!enLinea && <p style={{ margin: 0 }}>Puedes sacar, prestar, devolver y llevarte cajas: queda guardado en este aparato y <b>se envía solo</b> cuando vuelva la señal. No cierres sesión hasta entonces.</p>}
          {rechazados.length > 0 && (
            <section className="pila" style={{ gap: 8 }}><h3 className="sec-t">No se pudieron registrar</h3>
              {rechazados.map((p) => (
                <div key={p.clave} className="pend mal"><div><b>{p.texto}</b><small>{hora(p.en)}</small><p>{p.error}</p></div>
                  <div className="fila junto"><button type="button" className="btn fantasma chico" onClick={() => descartarPendiente(p.clave)}>Descartar</button><button type="button" className="btn sec chico" onClick={() => reintentarPendiente(p.clave)}>Probar de nuevo</button></div>
                </div>))}
            </section>
          )}
          {n > 0 && (
            <section className="pila" style={{ gap: 8 }}><h3 className="sec-t">Esperando internet</h3>
              {espera.map((p) => <div key={p.clave} className="pend"><Icono n="reloj" s={18} /><div><b>{p.texto}</b><small>{hora(p.en)}</small></div></div>)}
            </section>
          )}
          {!enLinea && n === 0 && rechazados.length === 0 && <p className="sub" style={{ margin: 0 }}>No tienes nada esperando.</p>}
        </Hoja>
      )}
    </>
  );
}

/** Franja que avisa que salió una versión nueva. Actualiza la persona, para no cortarle algo a medias. */
export function VersionNueva() {
  const { nueva } = usePwa();
  if (!nueva) return null;
  return <div className="version-nueva" role="status"><Icono n="info" s={18} /><span>Hay una versión nueva de ASTRA.</span><button type="button" className="btn chico" onClick={actualizar}>Actualizar</button></div>;
}
