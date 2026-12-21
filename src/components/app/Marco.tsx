"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ProveedorDatos, useDatos } from "@/lib/datos";
import { salir, vaciarCola } from "@/lib/acciones";
import { prepararSinConexion } from "@/lib/pwa";
import { Icono, type NombreIcono } from "./iconos";
import { Avatar, ProveedorAvisos, useAviso } from "./ui";
import { CargaNave } from "./CargaNave";
import { EstadoRed, useCola, VersionNueva } from "./Conexion";
import { BotonInstalar } from "./Instalar";
import { Buscador } from "./Buscador";
import { Escaner } from "./Escaner";
import { ProveedorOperar } from "./Operar";
import { ProveedorCarrito } from "./Carrito";
import { Campana } from "./Notificaciones";
import { ROLES, type Rol } from "@/lib/tipos";
import { ponerTema, useTema } from "@/lib/tema";

interface Enlace { href: string; texto: string; icono: NombreIcono; roles?: Rol[] }
const ENLACES: Enlace[] = [
  { href: "/inicio", texto: "Panel", icono: "panel" },
  { href: "/plano", texto: "Plano", icono: "plano" },
  { href: "/inventario", texto: "Inventario", icono: "inventario" },
  { href: "/prestamos", texto: "Préstamos", icono: "prestamos", roles: ["admin", "directivo", "staff", "mentor"] },
  { href: "/reservas", texto: "Reservas", icono: "calendario" },
  { href: "/reponer", texto: "Reponer", icono: "reponer", roles: ["admin", "directivo", "staff"] },
  { href: "/kits", texto: "Kits", icono: "kits" },
  { href: "/reporte", texto: "Reporte", icono: "reporte", roles: ["admin", "directivo", "staff"] },
  { href: "/etiquetas", texto: "Etiquetas", icono: "etiquetas", roles: ["admin", "directivo", "staff"] },
  { href: "/personas", texto: "Personas", icono: "personas", roles: ["admin", "directivo"] },
  { href: "/ajustes", texto: "Ajustes", icono: "ajustes", roles: ["admin", "directivo", "staff"] },
];

export function Marco({ children }: { children: ReactNode }) {
  return (
    <ProveedorDatos>
      <ProveedorAvisos>
        <ProveedorOperar>
          <ProveedorCarrito><Casco>{children}</Casco></ProveedorCarrito>
        </ProveedorOperar>
      </ProveedorAvisos>
    </ProveedorDatos>
  );
}

function Casco({ children }: { children: ReactNode }) {
  const { api, cargando, error, enLinea, recargar } = useDatos();
  const ruta = usePathname();
  const aviso = useAviso();
  const router = useRouter();
  const [buscando, setBuscando] = useState(false);
  const [mas, setMas] = useState(false);
  const tema = useTema();
  const otroTema = tema === "oscuro" ? "claro" : "oscuro";
  useEffect(() => { if (!mas) return; const k = (e: KeyboardEvent) => { if (e.key === "Escape") setMas(false); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [mas]);
  const [escaneando, setEscaneando] = useState(false);
  const cola = useCola().espera.length;

  useEffect(() => {
    if (error === "Sin sesión") router.replace(`/entrar?siguiente=${encodeURIComponent(ruta)}`);
  }, [error, ruta, router]);

  // Con todo cargado y sin estorbar, se guardan las pantallas de este rol para que abran sin internet.
  const paraGuardar = cargando || !enLinea || !api.yo ? "" : (api.tablet ? ["/tablet"] : ["/", ...ENLACES.filter((e) => !e.roles || e.roles.includes(api.yo!.rol)).map((e) => e.href), ...api.ambientes.filter((a) => a.activo).map((a) => `/plano/${a.letra}`)]).join(" ");
  useEffect(() => {
    if (!paraGuardar) return;
    const t = setTimeout(() => prepararSinConexion(paraGuardar.split(" ")), 3000);
    return () => clearTimeout(t);
  }, [paraGuardar]);

  useEffect(() => {
    if (!enLinea || !cola) return;
    const enviar = () => void vaciarCola().then((r) => {
      if (r.enviados) aviso(r.enviados === 1 ? "Se envió 1 movimiento que esperaba internet." : `Se enviaron ${r.enviados} movimientos que esperaban internet.`);
      if (r.enviados) void recargar();
      if (r.rechazados.length) aviso(r.rechazados.length === 1 ? `No se pudo registrar: ${r.rechazados[0]}. Mira por qué arriba.` : `${r.rechazados.length} movimientos no se pudieron registrar. Mira por qué arriba.`, { tono: "error" });
    });
    enviar();
    const i = setInterval(enviar, 15000); // si se corta a medio enviar, insiste
    return () => clearInterval(i);
  }, [enLinea, cola, aviso, recargar]);

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName))) {
        e.preventDefault(); setBuscando(true);
      }
    };
    document.addEventListener("keydown", f);
    return () => document.removeEventListener("keydown", f);
  }, []);

  const enlaces = useMemo(() => ENLACES.filter((e) => !e.roles || (api.rol && e.roles.includes(api.rol))), [api.rol]);
  const esTablet = !!api.tablet;
  const contadores: Record<string, number> = {
    "/prestamos": api.atrasados.length,
    "/reponer": api.productos.filter((p) => p.activo && api.estado(p) !== "ok").length,
  };
  const titulo = ENLACES.find((e) => ruta === e.href || ruta.startsWith(e.href + "/"))?.texto ?? "ASTRA";

  useEffect(() => { if (!cargando && esTablet && !ruta.startsWith("/tablet")) router.replace("/tablet"); }, [cargando, esTablet, ruta, router]);

  if (!cargando && esTablet) return <div className="tablet-marco">{children}</div>;
  if (!cargando && error && error !== "Sin sesión") {
    return (
      <div className="pagina">
        <section className="tarjeta falla" role="alert">
          <span className="falla-ico"><Icono n={enLinea ? "alerta" : "sinred"} s={28} /></span>
          <h2>{enLinea ? "No se pudo abrir el inventario" : "No hay internet"}</h2>
          <p className="sub">{enLinea ? "La base de datos no respondió como debía. Lo que guardaste está a salvo: prueba de nuevo en un momento." : "Conéctate a una red y prueba de nuevo. Lo que guardaste está a salvo."}</p>
          <button type="button" className="btn" onClick={() => location.reload()}>Probar de nuevo</button>
        </section>
      </div>
    );
  }
  if (!cargando && !api.yo) {
    return (
      <div className="pagina" style={{ maxWidth: 560, marginTop: 60 }}>
        <div className="tarjeta pila">
          <h2>Tu cuenta no tiene ficha todavía</h2>
          <p className="sub">Entraste, pero tu correo no está en la lista de personas de ASTRA. Pídele al administrador que te invite con este correo.</p>
          <button className="btn sec" onClick={() => void salir()}>Salir</button>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <a href="#contenido" className="saltar">Saltar al contenido</a>
      <aside className="riel" aria-label="Menú principal">
        <div className="riel-logo"><Image src="/logo-astra.webp" alt="ASTRA" width={30} height={30} priority /></div>
        <nav>
          {enlaces.map((e) => {
            const activo = ruta === e.href || ruta.startsWith(e.href + "/");
            const n = contadores[e.href] ?? 0;
            return (
              <Link key={e.href} href={e.href} prefetch aria-current={activo ? "page" : undefined}>
                <Icono n={e.icono} s={22} />
                <span>{e.texto}</span>
                {n > 0 && <span className="contador">{n > 99 ? "99+" : n}</span>}
              </Link>
            );
          })}
        </nav>
        <button type="button" className="riel-mas" onClick={() => setMas(true)} aria-label="Más opciones" aria-expanded={mas}><Icono n="menu" s={22} /><span>Más</span></button>
        <div className="riel-pie">
          {esTablet && <Link href="/tablet"><Icono n="tablet" s={22} /><span>Tablet</span></Link>}
          <div className="yo" title={api.yo ? `${api.yo.nombre} · ${ROLES[api.yo.rol]}` : ""}>{api.yo && <Avatar nombre={api.yo.nombre} tam={36} />}</div>
          <button type="button" onClick={() => void salir()}><Icono n="salir" s={22} /><span>Salir</span></button>
        </div>
      </aside>
      <div className="principal">
        <header className="cabecera">
          <h1>{titulo}{api.yo && <small>{ROLES[api.yo.rol]}</small>}</h1>
          <div className="acciones">
            <EstadoRed />
            <Campana />
            <button type="button" className="btn-icono tema-boton" onClick={() => ponerTema(otroTema)} aria-label={tema === "oscuro" ? "Cambiar a fondo claro" : "Cambiar a fondo oscuro"} title={tema === "oscuro" ? "Fondo claro" : "Fondo oscuro"}><Icono n={tema === "oscuro" ? "sol" : "luna"} s={22} /></button>
            <button type="button" className="btn-icono" onClick={() => setEscaneando(true)} aria-label="Escanear etiqueta QR"><Icono n="etiquetas" s={22} /></button>
            <button type="button" className="buscador-boton" onClick={() => setBuscando(true)} aria-label="Buscar"><Icono n="buscar" s={18} /><span>¿Qué buscas?</span><kbd>Ctrl K</kbd></button>
          </div>
        </header>
        <VersionNueva />
        {cargando && <div className="pagina" aria-busy="true"><CargaNave /></div>}
        <main id="contenido" tabIndex={-1} hidden={cargando} style={{ display: cargando ? "none" : "contents" }}>{children}</main>
      </div>
      {mas && (
        <div className="menu-mas-fondo" onClick={() => setMas(false)}>
          <div className="menu-mas" role="dialog" aria-label="Más opciones" onClick={(e) => e.stopPropagation()}>
            <span className="hoja-asa" aria-hidden="true" />
            {api.yo && <div className="menu-mas-yo"><Avatar nombre={api.yo.nombre} tam={44} /><div><b>{api.yo.nombre}</b><small>{ROLES[api.yo.rol]}</small></div></div>}
            <nav className="menu-mas-enlaces">
              {enlaces.slice(4).map((e) => <Link key={e.href} href={e.href} prefetch onClick={() => setMas(false)} aria-current={ruta.startsWith(e.href) ? "page" : undefined}><Icono n={e.icono} s={22} /><span>{e.texto}</span>{(contadores[e.href] ?? 0) > 0 && <b className="contador">{contadores[e.href]}</b>}</Link>)}
              <Link href="/cuenta/clave" onClick={() => setMas(false)}><Icono n="candado" s={22} /><span>Cambiar contraseña</span></Link>
              <button type="button" onClick={() => ponerTema(otroTema)}><Icono n={tema === "oscuro" ? "sol" : "luna"} s={22} /><span>{tema === "oscuro" ? "Fondo claro" : "Fondo oscuro"}</span></button>
              <BotonInstalar alTocar={() => setMas(false)}><Icono n="descargar" s={22} /><span>Instalar la app</span></BotonInstalar>
            </nav>
            <button type="button" className="btn sec menu-mas-salir" onClick={() => void salir()}><Icono n="salir" s={20} />Salir</button>
          </div>
        </div>
      )}
      {buscando && <Buscador abierto onCerrar={() => setBuscando(false)} />}
      {escaneando && <Escaner abierto onCerrar={() => setEscaneando(false)} />}
    </div>
  );
}
