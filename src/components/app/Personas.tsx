"use client";

import { useEffect, useState } from "react";
import { useDatos } from "@/lib/datos";
import { actualizar, borrar, insertar, llamar } from "@/lib/acciones";
import { createClient } from "@/lib/supabase/client";
import { ROLES, type Persona, type Rol } from "@/lib/tipos";
import { crearTablet } from "@/app/(app)/personas/acciones";
import { Icono } from "./iconos";
import { Avatar, Campo, Chips, Hoja, Insignia, Segmentado, Vacio, useAviso, useRevisar } from "./ui";
import { buscar } from "@/lib/buscar";
import { Parecido } from "./Elegir";

const EXPLICA: Record<Rol, string> = {
  admin: "Hace todo, incluso cambiar personas y borrar datos.",
  directivo: "Ve todo, autoriza bajas y préstamos a otras instituciones.",
  staff: "Cuida cuartos: mueve, cuenta y repone lo suyo.",
  mentor: "Saca y presta material; devuelve lo que se llevó.",
  consulta: "Solo mira. Es lo que usan las tablets.",
};

export function Personas() {
  const { api } = useDatos();
  const [vista, setVista] = useState<"personas" | "tablets">("personas");
  const [editar, setEditar] = useState<Persona | "nueva" | null>(null);
  const [tab, setTab] = useState(false);
  const [q, setQ] = useState("");
  if (!api.puede("admin", "directivo")) return <div className="pagina"><Vacio icono="candado" titulo="Esta pantalla es de la dirección" /></div>;
  const esAdmin = api.puede("admin");
  const gente = api.personas.filter((p) => p.rol !== "consulta" || !api.tablets.some((t) => t.user_id === p.user_id));
  const { lista: vistas, parecido } = buscar(gente, q, (p) => [p.nombre, `${p.codigo ?? ""} ${ROLES[p.rol]}`, `${p.rama ? api.rama.get(p.rama)?.nombre ?? "" : ""} ${api.cuartos.filter((c) => c.persona_id === p.id).map((c) => api.ambiente.get(c.ambiente)?.nombre ?? "").join(" ")}`]);
  const orden: Rol[] = ["admin", "directivo", "staff", "mentor", "consulta"];
  return (
    <div className="pagina">
      <div className="barra-filtros">
        <Segmentado etiqueta="Qué ver" valor={vista} onCambio={setVista} opciones={[{ v: "personas", l: `Personas (${gente.length})` }, { v: "tablets", l: `Tablets (${api.tablets.length})` }]} />
        {vista === "personas" && <div className="campo-buscar"><Icono n="buscar" s={18} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre, rol o cuarto que cuida" aria-label="Buscar personas" autoComplete="off" /></div>}
        {esAdmin && (vista === "personas" ? <button className="btn" onClick={() => setEditar("nueva")}><Icono n="mas" s={18} />Invitar persona</button> : <button className="btn" onClick={() => setTab(true)}><Icono n="mas" s={18} />Nueva tablet</button>)}
      </div>
      <Parecido q={q} hay={vista === "personas" && parecido} />
      {vista === "personas" && vistas.length === 0 && <section className="tarjeta"><Vacio icono="buscar" titulo={`No encontré a «${q.trim()}»`} /></section>}
      {vista === "personas" ? (
        <div className="rejilla-personas">
          {(q.trim() ? vistas : gente.slice().sort((a, b) => orden.indexOf(a.rol) - orden.indexOf(b.rol) || a.nombre.localeCompare(b.nombre, "es"))).map((p) => {
            const cuartos = api.cuartos.filter((c) => c.persona_id === p.id);
            return (
              <button key={p.id} type="button" className={`tarjeta persona${p.activo ? "" : " inactiva"}`} onClick={() => esAdmin && setEditar(p)}>
                <Avatar nombre={p.nombre} tam={52} foto={p.foto_url} />
                <div style={{ minWidth: 0, textAlign: "left" }}>
                  <b className="t-fuerte" style={{ maxWidth: "100%" }}>{p.nombre}</b>
                  <div className="fila junto" style={{ gap: 6, marginTop: 4 }}><Insignia tono={p.rol === "admin" ? "alerta" : p.rol === "directivo" ? "info" : "neutro"}>{ROLES[p.rol]}</Insignia>{p.puede_autorizar && <Insignia tono="aviso">Autoriza</Insignia>}{!p.activo && <Insignia>Inactiva</Insignia>}{!p.user_id && p.activo && <Insignia tono="aviso">Sin cuenta</Insignia>}</div>
                  {cuartos.length > 0 && <div className="sub" style={{ marginTop: 6 }}>Cuida: {cuartos.map((c) => `${c.ambiente}${c.cargo === "suplente" ? " (sup.)" : ""}`).join(", ")}</div>}
                </div>
                <span className="pin-ok" title={api.conPin.has(p.id) ? "Tiene PIN para la tablet" : "Sin PIN"}><Icono n={api.conPin.has(p.id) ? "llave" : "candado"} s={16} /></span>
              </button>
            );
          })}
        </div>
      ) : (
        <section className="tarjeta"><header><h2>Tablets de los cuartos</h2></header>
          {api.tablets.length === 0 ? <Vacio icono="tablet" titulo="Sin tablets" texto="Una tablet queda fija en un cuarto: la gente toca su nombre, pone su PIN y registra lo que saca." /> : (
            <div className="lista">{api.tablets.map((t) => <div key={t.id} className="fila-item" style={{ cursor: "default" }}><span className="cuarto-ficha">{t.ambiente}</span><div><span className="t">{t.nombre}</span><span className="s">{api.ambiente.get(t.ambiente)?.nombre}</span></div>{t.activa ? <Insignia tono="ok">Activa</Insignia> : <Insignia>Apagada</Insignia>}</div>)}</div>
          )}
        </section>
      )}
      {editar && <FormPersona persona={editar === "nueva" ? undefined : editar} onCerrar={() => setEditar(null)} />}
      {tab && <FormTablet onCerrar={() => setTab(false)} />}
    </div>
  );
}

function FormPersona({ persona, onCerrar }: { persona?: Persona; onCerrar: () => void }) {
  const { api, recargar } = useDatos();
  const aviso = useAviso();
  const [f, setF] = useState({ nombre: persona?.nombre ?? "", rol: (persona?.rol ?? "mentor") as Rol, rama: persona?.rama ?? "", puede_autorizar: persona?.puede_autorizar ?? false, activo: persona?.activo ?? true });
  const [correo, setCorreo] = useState(""); const [tel, setTel] = useState(""); const [pin, setPin] = useState("");
  const [cuartos, setCuartos] = useState<Record<string, "responsable" | "suplente" | "">>(() => Object.fromEntries(api.cuartos.filter((c) => c.persona_id === persona?.id).map((c) => [c.ambiente, c.cargo])));
  const [guardando, setGuardando] = useState(false);
  const poner = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    if (!persona) return;
    void createClient().from("personas_contacto").select("correo, telefono").eq("persona_id", persona.id).maybeSingle().then(({ data }) => { setCorreo(data?.correo ?? ""); setTel(data?.telefono ?? ""); });
  }, [persona]);

  const soyYo = !!persona && persona.id === api.yo?.id; // nadie se quita a sí mismo el rol: se quedaría sin poder entrar a arreglarlo
  const correoBien = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo.trim());
  const { error, intentar } = useRevisar({
    nombre: f.nombre.trim().length < 2 && "Escribe el nombre completo.",
    correo: correo.trim() ? !correoBien && "Revisa el correo: le falta la @ o el final, como .com." : !persona && "Escribe su correo: con él entra al inventario.",
    pin: pin !== "" && pin.length !== 4 && "El PIN tiene que ser de 4 números.",
  });
  const guardar = async () => {
    // solo administradores y directivos autorizan: si cambia de rol, se apaga
    const puede_autorizar = (f.rol === "admin" || f.rol === "directivo") && f.puede_autorizar;
    setGuardando(true);
    let id = persona?.id;
    if (persona) { const r = await actualizar("personas", { ...f, puede_autorizar, nombre: f.nombre.trim(), rama: f.rama || null }, { id: persona.id }); if (!r.ok) { setGuardando(false); return aviso(r.error, { tono: "error" }); } }
    else {
      const n = api.personas.reduce((a, p) => Math.max(a, Number((p.codigo ?? "").replace(/\D/g, "")) || 0), 0) + 1;
      const r = await insertar<{ id: string }>("personas", { ...f, puede_autorizar, nombre: f.nombre.trim(), rama: f.rama || null, codigo: `PER-${String(n).padStart(3, "0")}` });
      if (!r.ok) { setGuardando(false); return aviso(r.error, { tono: "error" }); } id = r.datos?.[0]?.id;
    }
    if (id) {
      const fallas: string[] = [];
      if (persona || correo.trim() || tel.trim()) {
        const { error } = await createClient().from("personas_contacto").upsert({ persona_id: id, correo: correo.trim().toLowerCase() || null, telefono: tel.trim() || null });
        if (error) fallas.push("el correo o el teléfono");
      }
      await borrar("cuartos_a_cargo", { persona_id: id }).catch(() => null);
      const filas = Object.entries(cuartos).filter(([, c]) => c).map(([ambiente, cargo]) => ({ persona_id: id, ambiente, cargo }));
      if (filas.length && (f.rol === "staff" || f.rol === "mentor")) { const c = await insertar("cuartos_a_cargo", filas); if (!c.ok) fallas.push("los cuartos"); }
      if (pin.trim()) { const r = await llamar("admin_poner_pin", { p_persona: id, p_pin: pin.trim() }); if (!r.ok) fallas.push("el PIN"); }
      if (fallas.length) aviso(`La ficha se guardó, pero faltó guardar ${fallas.join(" y ")}. Ábrela y prueba de nuevo.`, { tono: "error" });
    }
    setGuardando(false); aviso(persona ? "Persona guardada." : "Persona agregada."); await recargar(); onCerrar();
  };

  const linkMsg = `Hola ${f.nombre.split(" ")[0]}, ya estás en el inventario de ASTRA. Entra a ${typeof window !== "undefined" ? window.location.origin : ""}/entrar, toca “Olvidé mi contraseña”, escribe ${correo || "tu correo"} y crea tu clave desde el link que te llega.`;
  return (
    <Hoja abierta onCerrar={onCerrar} titulo={persona ? persona.nombre : "Invitar persona"} sub={persona?.codigo ?? undefined}
      pie={<><button className="btn sec" onClick={onCerrar}>Cancelar</button><button className="btn" disabled={guardando} aria-busy={guardando} onClick={intentar(guardar)}>{guardando ? "Guardando…" : "Guardar"}</button></>}>
      <Campo etiqueta="Nombre completo" error={error("nombre")}><input type="text" value={f.nombre} onChange={(e) => poner("nombre", e.target.value)} autoFocus={!persona} /></Campo>
      <Campo etiqueta="Correo" error={error("correo")} ayuda={persona?.user_id ? "Ya tiene cuenta." : "Con este correo se une a su ficha al entrar por primera vez."}><input type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} placeholder="nombre@correo.com" /></Campo>
      <Campo etiqueta="Teléfono (opcional)"><input type="text" value={tel} onChange={(e) => setTel(e.target.value)} /></Campo>
      <Campo etiqueta="Qué puede hacer" ayuda={soyYo ? "Tu propio rol lo tiene que cambiar otro administrador." : EXPLICA[f.rol]}>{soyYo ? <b>{ROLES[f.rol]}</b> : <Chips etiqueta="Rol" valor={f.rol} onCambio={(v) => poner("rol", v)} opciones={(Object.keys(ROLES) as Rol[]).map((r) => ({ v: r, l: ROLES[r] }))} />}</Campo>
      {(f.rol === "directivo" || f.rol === "admin") && <label className="interruptor"><input type="checkbox" checked={f.puede_autorizar} onChange={(e) => poner("puede_autorizar", e.target.checked)} /><span>Puede autorizar bajas y préstamos externos</span></label>}
      <Campo etiqueta="Área"><Chips etiqueta="Área" valor={f.rama} onCambio={(v) => poner("rama", f.rama === v ? "" : v)} opciones={api.ramas.filter((r) => r.activa).map((r) => ({ v: r.codigo, l: r.nombre }))} /></Campo>
      {(f.rol === "staff" || f.rol === "mentor") && (
        <Campo etiqueta="Cuartos que cuida">
          <div className="pila" style={{ gap: 6 }}>{api.ambientes.filter((a) => a.activo).map((a) => (
            <div key={a.letra} className="fila-cuarto"><span><b>{a.letra}</b> {a.nombre}</span>
              <Chips etiqueta={a.nombre} valor={cuartos[a.letra] ?? ""} onCambio={(v) => setCuartos({ ...cuartos, [a.letra]: cuartos[a.letra] === v ? "" : (v as "responsable" | "suplente") })} opciones={[{ v: "responsable", l: "Responsable" }, { v: "suplente", l: "Suplente" }]} /></div>))}
          </div>
        </Campo>
      )}
      <Campo etiqueta="PIN de la tablet (4 números)" error={error("pin")} ayuda={api.conPin.has(persona?.id ?? "") ? "Ya tiene PIN. Escribe uno nuevo solo si quieres cambiarlo." : "Con el PIN registra lo que saca en la tablet del cuarto."}><input type="text" inputMode="numeric" maxLength={4} autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} placeholder="••••" /></Campo>
      {persona && !soyYo && <label className="interruptor"><input type="checkbox" checked={!f.activo} onChange={(e) => poner("activo", !e.target.checked)} /><span>Ya no trabaja con ASTRA (se desactiva, la historia queda)</span></label>}
      {!persona && correoBien && <div className="tarjeta-int" style={{ display: "grid" }}><b>Mensaje para mandarle</b><p className="sub" style={{ margin: "4px 0 8px" }}>{linkMsg}</p><button className="btn sec chico" onClick={() => { void navigator.clipboard.writeText(linkMsg); aviso("Mensaje copiado."); }}><Icono n="copiar" s={16} />Copiar</button></div>}
    </Hoja>
  );
}

function FormTablet({ onCerrar }: { onCerrar: () => void }) {
  const { api, recargar } = useDatos();
  const aviso = useAviso();
  const [amb, setAmb] = useState("M"); const [nombre, setNombre] = useState(""); const [env, setEnv] = useState(false);
  const [res, setRes] = useState<{ correo: string; clave: string } | null>(null);
  const crear = async () => {
    setEnv(true);
    const r = await crearTablet(amb, nombre || api.ambiente.get(amb)?.nombre || amb);
    setEnv(false);
    if (!r.ok) return aviso(r.error, { tono: "error" });
    setRes({ correo: r.correo, clave: r.clave }); await recargar();
  };
  return (
    <Hoja abierta onCerrar={onCerrar} titulo="Nueva tablet" sub="Se queda fija en un cuarto"
      pie={res ? <button className="btn" onClick={onCerrar}>Listo, ya la anoté</button> : <><button className="btn sec" onClick={onCerrar}>Cancelar</button><button className="btn" disabled={env} aria-busy={env} onClick={() => void crear()}>{env ? "Creando…" : "Crear tablet"}</button></>}>
      {res ? (
        <div className="pila">
          <p style={{ margin: 0 }}>La cuenta está lista. <b>Anota estos datos ahora: la clave no se vuelve a mostrar.</b></p>
          <div className="tarjeta-int" style={{ display: "grid", gap: 6 }}><span className="sub">Correo</span><b>{res.correo}</b><span className="sub">Clave</span><b style={{ fontFamily: "ui-monospace, monospace", fontSize: 18 }}>{res.clave}</b></div>
          <p className="sub" style={{ margin: 0 }}>En la tablet abre {typeof window !== "undefined" ? window.location.origin : ""}/entrar, entra con estos datos y toca “Agregar a la pantalla de inicio”.</p>
        </div>
      ) : (
        <>
          <Campo etiqueta="Cuarto donde se queda"><select value={amb} onChange={(e) => setAmb(e.target.value)}>{api.ambientes.filter((a) => a.activo).map((a) => <option key={a.letra} value={a.letra}>{a.nombre}</option>)}</select></Campo>
          <Campo etiqueta="Nombre"><input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej.: Maker Space (mesa)" /></Campo>
        </>
      )}
    </Hoja>
  );
}
