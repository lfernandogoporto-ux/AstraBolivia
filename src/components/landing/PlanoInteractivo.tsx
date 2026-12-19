"use client";

import { useState } from "react";
import { IconoProducto } from "@/components/app/iconos";
import { AX, CUARTOS_GEO } from "@/lib/plano";
import { Edificio3D } from "./Edificio3D";
import { codigosDe } from "./edificio-demo";

interface Cuarto { letra: string; nombre: string; para: string; /** Qué guarda: el texto y la subcategoría, para dibujarlo. */ hay: [string, string][] }

const CUARTOS: Cuarto[] = [
  { letra: "D", nombre: "Depósito", para: "Aquí se guarda casi todo el material de los talleres.", hay: [["Hojas y cartulinas", "PAP-HOJ"], ["Témperas y pinturas", "ART-PIN"], ["Tubos para cohetes", "AER-EST"]] },
  { letra: "M", nombre: "Maker Space", para: "Donde se diseña, se imprime en 3D y se arma.", hay: [["Impresoras 3D", "INF-PER"], ["Telescopios", "OPT-TEL"], ["Cables y componentes", "ELE-COM"]] },
  { letra: "C", nombre: "Carpintería", para: "Madera, metal y el tablero con cada herramienta en su gancho.", hay: [["Martillos y serruchos", "HER-MAN"], ["Destornilladores", "HER-MAN"], ["Mesa de trabajo", "MOB-MES"]] },
  { letra: "Q", nombre: "Química", para: "El laboratorio, con su vidriería en gabinetes cerrados.", hay: [["Vidriería", "QUI-VID"], ["Lentes de seguridad", "SEG-EPP"], ["Extintor", "SEG-EXT"]] },
  { letra: "A", nombre: "Aula grande", para: "Cursos y talleres con grupos grandes.", hay: [["Mesas", "MOB-MES"], ["Sillas", "MOB-SIL"]] },
  { letra: "R", nombre: "Sala de reuniones", para: "La mesa ovalada y las repisas con los adornos de ASTRA.", hay: [["Mesa ovalada", "MOB-MES"], ["Sillas", "MOB-SIL"], ["Televisor", "INF-AUD"]] },
  { letra: "G", nombre: "Dirección", para: "La oficina de la dirección general.", hay: [["Escritorios", "MOB-MES"], ["Monitores", "INF-AUD"], ["Sillas", "MOB-SIL"]] },
  { letra: "O", nombre: "Oficina", para: "Los escritorios de administración.", hay: [["Escritorios en L", "MOB-MES"], ["Impresora", "INF-PER"], ["Monitores", "INF-AUD"]] },
  { letra: "K", nombre: "Cocina", para: "Para el descanso del equipo.", hay: [] },
];

/** El edificio en 3D con sus cuartos: se toca uno, la cámara entra y al lado se ve qué guarda. */
export function PlanoInteractivo() {
  const [sel, setSel] = useState("M");
  // en 3D: null es todo el edificio; una letra es ese cuarto por dentro
  const [dentro, setDentro] = useState<string | null>(null);
  const elegir = (letra: string) => { setSel(letra); setDentro(letra); };
  const c = CUARTOS.find((x) => x.letra === sel)!;
  const codigos = codigosDe(sel);

  return (
    <div className="plano-vivo">
      <div className="plano-lado">
        {/* La maqueta (o el plano dibujado si no hay 3D) es para el mouse y el dedo; con teclado y lector de pantalla se usan los botones de abajo. */}
        <Edificio3D dentro={dentro} onCuarto={elegir} respaldo={
          <svg className="plano-respaldo" viewBox={`-1 -1 ${100 * AX + 2} 102`} aria-hidden="true">
            {CUARTOS_GEO.filter((g) => !g.patio).map((g, i) => (
              <g key={i} className={`cuarto${g.letra === sel ? " on" : ""}${g.letra ? "" : " apagado"}`} onClick={() => g.letra && elegir(g.letra)}>
                <rect x={g.x * AX} y={g.y} width={g.w * AX} height={g.h} />
                {g.letra && <text x={(g.x + g.w / 2) * AX} y={g.y + g.h / 2}>{g.letra}</text>}
              </g>
            ))}
          </svg>} />

        <div className="plano-botones" role="group" aria-label="Elige un cuarto">
          <button type="button" aria-pressed={dentro === null} onClick={() => setDentro(null)}>Todo el edificio</button>
          {CUARTOS.map((x) => <button key={x.letra} type="button" aria-pressed={x.letra === dentro} onClick={() => elegir(x.letra)}><b aria-hidden="true">{x.letra}</b>{x.nombre}</button>)}
        </div>
      </div>

      <aside className="ficha" aria-live="polite">
        <div key={c.letra} className="ficha-in">
          <header className="ficha-cab">
            <span className="ficha-letra" aria-hidden="true">{c.letra}</span>
            <h3>{c.nombre}</h3>
          </header>
          <p className="ficha-para">{c.para}</p>
          {c.hay.length > 0 && (
            <ul className="ficha-hay" aria-label="Qué guarda">
              {c.hay.map(([t, sub]) => <li key={t}><IconoProducto p={{ nombre: t, subcategoria: sub, foto_url: null }} tam={46} />{t}</li>)}
            </ul>
          )}
          {codigos.length > 0
            ? <div className="ficha-cod"><span>{codigos.length === 1 ? "Su mueble" : `Sus ${codigos.length} muebles`}</span><p>{codigos.map((k) => <code key={k} className="cifras">{k}</code>)}</p></div>
            : <p className="ficha-para">Todavía no tiene muebles cargados.</p>}
          <button type="button" className="ficha-ir" onClick={() => (dentro === c.letra ? setDentro(null) : elegir(c.letra))}>{dentro === c.letra ? "Volver al edificio" : "Verlo por dentro"}</button>
        </div>
      </aside>
    </div>
  );
}
