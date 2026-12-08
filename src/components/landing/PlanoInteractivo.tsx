"use client";

import { useState, type CSSProperties } from "react";

type Persona = { e: string; q: string };
type Cuarto = {
  letra: string;
  nombre: string;
  emoji: string;
  ambiente: string;
  color: string;
  x: number; y: number; w: number; h: number;
  poly?: number[][];
  /** Dónde va el emoji y dónde la gente, en % del cuarto */
  emo?: [number, number];
  fila?: [number, number];
  cargo?: string;
  gente?: Persona[];
  hay?: [string, string][];
  codigo?: string;
  estado?: [string, string];
};

// Datos de ejemplo para la portada: los de verdad salen de Supabase dentro de la app.
const CUARTOS: Cuarto[] = [
  {
    letra: "D", nombre: "Almacenes", emoji: "📦", ambiente: "Depósito", color: "#ffb547",
    x: 4, y: 9, w: 25, h: 14, poly: [[4.2, 1.3], [98.6, 3], [99, 100], [59.7, 100], [59.2, 68.3], [4.2, 69.6]],
    emo: [30, 38], fila: [79, 72],
    cargo: "Staff de almacén", gente: [{ e: "🧑‍🔧", q: "Staff" }],
    hay: [["📄", "Hojas y cartulinas"], ["🎨", "Cartones de decoración"], ["🚀", "Tubos para cohetes"]],
    codigo: "DNA-101", estado: ["🟡", "2 cosas por reponer"],
  },
  { letra: "", nombre: "Baño", emoji: "🚻", ambiente: "", color: "", x: 4, y: 23, w: 25, h: 15 },
  {
    letra: "R", nombre: "Sala de reuniones", emoji: "🤝", ambiente: "Por confirmar", color: "#a78bfa",
    x: 4, y: 38, w: 25, h: 18, emo: [28, 52], fila: [70, 56],
    cargo: "Dirección", gente: [{ e: "👩‍💼", q: "Directiva" }, { e: "🧑‍💼", q: "Directivo" }],
    hay: [["🪵", "Mesa ovalada"], ["🪑", "8 sillas"], ["📺", "TV empotrado"]],
    codigo: "RNA-101", estado: ["🟢", "Todo en orden"],
  },
  {
    letra: "G", nombre: "Oficina del director", emoji: "👔", ambiente: "Dirección General", color: "#60a5fa",
    x: 4, y: 57, w: 39, h: 15, emo: [24, 52], fila: [62, 56],
    cargo: "Director general", gente: [{ e: "🧑‍💼", q: "Director" }],
    hay: [["🗂️", "Escritorio en L"], ["🖥️", "Monitores"], ["🪑", "Sillas"]],
    codigo: "GOA-101", estado: ["🟢", "Todo en orden"],
  },
  {
    letra: "M", nombre: "Electrónica", emoji: "🤖", ambiente: "Maker Space", color: "#34d399",
    x: 30, y: 6, w: 21, h: 29, emo: [50, 40], fila: [50, 74],
    cargo: "Staff del Maker Space",
    gente: [{ e: "🧑‍🔬", q: "Mentor" }, { e: "👩‍🚀", q: "Estudiante" }, { e: "🧑‍🔧", q: "Staff" }],
    hay: [["🖨️", "Impresoras 3D"], ["🔭", "Telescopios"], ["🔌", "Componentes y cables"]],
    codigo: "MNA-101", estado: ["🔵", "1 préstamo afuera"],
  },
  {
    letra: "K", nombre: "Cocina", emoji: "☕", ambiente: "Cocina", color: "#fb923c",
    x: 51, y: 6, w: 20, h: 14, emo: [32, 54], fila: [72, 58],
    cargo: "Todo el equipo", gente: [{ e: "🙋‍♀️", q: "Mentora" }],
    hay: [["🫖", "Lo que es de ASTRA"]],
    codigo: "KNA-101", estado: ["🟢", "Todo en orden"],
  },
  {
    letra: "O", nombre: "Escritorios", emoji: "🖥️", ambiente: "Oficina Administrativos", color: "#22d3ee",
    x: 51, y: 20, w: 20, h: 25, emo: [50, 38], fila: [50, 74],
    cargo: "Administración", gente: [{ e: "👩‍💻", q: "Administración" }, { e: "🧑‍💻", q: "Administración" }],
    hay: [["🗂️", "Escritorios en L"], ["🖨️", "Impresora"], ["🖥️", "Monitores"]],
    codigo: "OSA-101", estado: ["🟢", "Todo en orden"],
  },
  {
    letra: "A", nombre: "Curso", emoji: "🎓", ambiente: "Aula Grande", color: "#facc15",
    x: 45, y: 45, w: 26, h: 46, emo: [50, 36], fila: [50, 62],
    cargo: "Mentor de turno",
    gente: [{ e: "🧑‍🏫", q: "Mentor" }, { e: "👧", q: "Estudiante" }, { e: "👦", q: "Estudiante" }, { e: "🧒", q: "Estudiante" }],
    hay: [["🪑", "Mesas y sillas"], ["📝", "Pizarra"], ["📽️", "Proyector"]],
    codigo: "ANA-101", estado: ["🟢", "Clase en curso"],
  },
  {
    letra: "C", nombre: "Taller de corte", emoji: "🪚", ambiente: "Carpintería y Cerrajería", color: "#d6a06b",
    x: 71, y: 3, w: 6, h: 17, emo: [50, 60],
    cargo: "Staff de taller", gente: [],
    hay: [["🔨", "Herramientas manuales"], ["⚙️", "Herramientas eléctricas"]],
    codigo: "CNA-101", estado: ["🔒", "Cerrado ahora"],
  },
  { letra: "", nombre: "Pasillo", emoji: "", ambiente: "", color: "", x: 71, y: 20, w: 6, h: 28 },
  {
    letra: "Q", nombre: "Química", emoji: "🧪", ambiente: "Taller Química", color: "#e879f9",
    x: 77, y: 9, w: 21, h: 39, poly: [[2, 2], [86, 0], [87, 28], [96, 30], [97, 98], [3, 100]],
    emo: [50, 42], fila: [50, 70],
    cargo: "Staff de química", gente: [{ e: "🧑‍🔬", q: "Staff" }],
    hay: [["⚗️", "Vidriería de laboratorio"], ["💉", "Jeringas"], ["🥽", "Equipo de protección"]],
    codigo: "QOA-101", estado: ["🟡", "Falta 1 par de guantes"],
  },
  { letra: "", nombre: "Entrada", emoji: "🚪", ambiente: "", color: "", x: 38, y: 73, w: 8, h: 22 },
];

const AX = 1.6;
const RADIO = 2.8;
const PASO = 6.4;

const pts = (c: Cuarto) =>
  (c.poly ?? [[0, 0], [100, 0], [100, 100], [0, 100]])
    .map(([px, py]) => `${((c.x + (px * c.w) / 100) * AX).toFixed(2)},${(c.y + (py * c.h) / 100).toFixed(2)}`)
    .join(" ");
const enX = (c: Cuarto, p: number) => (c.x + (p * c.w) / 100) * AX;
const enY = (c: Cuarto, p: number) => c.y + (p * c.h) / 100;
const tamEmoji = (c: Cuarto) => Math.max(4.4, Math.min(11, Math.min(c.w * AX, c.h) * 0.5));

const LETRAS = CUARTOS.filter((c) => c.letra);

export function PlanoInteractivo() {
  const [sel, setSel] = useState("M");
  const c = LETRAS.find((x) => x.letra === sel)!;
  const gente = c.gente ?? [];

  return (
    <div className="plano-vivo">
      <div className="plano-lado">
        {/* El dibujo es para el mouse y el dedo; con teclado y lector de pantalla se usan los botones de abajo. */}
        <svg viewBox={`-2 -2 ${100 * AX + 4} 102`} aria-hidden="true">
          {CUARTOS.map((x) =>
            x.letra ? (
              <g
                key={x.nombre}
                className={x.letra === sel ? "cuarto on" : "cuarto"}
                style={{ "--c": x.color } as CSSProperties}
                onClick={() => setSel(x.letra)}
              >
                <polygon points={pts(x)} />
                <text
                  className="emo"
                  x={enX(x, x.emo?.[0] ?? 50)}
                  y={enY(x, x.emo?.[1] ?? 45)}
                  fontSize={tamEmoji(x)}
                >
                  {x.emoji}
                </text>
                <rect className="placa" x={enX(x, 0) + 1.1} y={enY(x, 0) + 1.1} width={4.4} height={4.4} rx={1.2} />
                <text className="placa-l" x={enX(x, 0) + 3.3} y={enY(x, 0) + 3.45}>{x.letra}</text>
                {x.fila && x.gente?.length ? (
                  <g className="gente">
                    {x.gente.map((p, i) => {
                      const cx = enX(x, x.fila![0]) + (i - (x.gente!.length - 1) / 2) * PASO;
                      const cy = enY(x, x.fila![1]);
                      return (
                        <g key={i} className="alguien" style={{ animationDelay: `${i * -0.7}s` }}>
                          <circle cx={cx} cy={cy} r={RADIO} />
                          <text x={cx} y={cy + 0.15} fontSize={3.6}>{p.e}</text>
                        </g>
                      );
                    })}
                  </g>
                ) : null}
              </g>
            ) : (
              <g key={x.nombre} className="cuarto apagado">
                <polygon points={pts(x)} />
                {x.emoji ? (
                  <text className="emo" x={enX(x, 50)} y={enY(x, 38)} fontSize={4}>{x.emoji}</text>
                ) : null}
                <text className="chico" x={enX(x, 50)} y={enY(x, x.emoji ? 72 : 50)}>{x.nombre}</text>
              </g>
            ),
          )}
        </svg>

        <div className="plano-botones" role="group" aria-label="Elige un cuarto">
          {LETRAS.map((x) => (
            <button
              key={x.letra}
              type="button"
              aria-pressed={x.letra === sel}
              style={{ "--c": x.color } as CSSProperties}
              onClick={() => setSel(x.letra)}
            >
              <span aria-hidden="true">{x.emoji}</span>
              <b className="cifras">{x.letra}</b>
              <span className="sr">{x.nombre}</span>
            </button>
          ))}
        </div>
      </div>

      <aside className="ficha" aria-live="polite" style={{ "--c": c.color } as CSSProperties}>
        <div key={c.letra} className="ficha-in">
          <header className="ficha-cab">
            <span className="ficha-emo" aria-hidden="true">{c.emoji}</span>
            <div>
              <span className="ficha-letra cifras">Cuarto {c.letra}</span>
              <h3>{c.nombre}</h3>
              <p className="ficha-amb">En el Sheet: {c.ambiente}</p>
            </div>
          </header>

          <div className="ficha-gente">
            <div>
              <span className="ficha-rot">A cargo</span>
              <span className="ficha-val">{c.cargo}</span>
            </div>
            <div>
              <span className="ficha-rot">
                {gente.length ? <i className="vivo" aria-hidden="true" /> : null}
                {gente.length === 0 ? "Nadie adentro" : gente.length === 1 ? "1 persona adentro" : `${gente.length} personas adentro`}
              </span>
              {gente.length ? (
                <ul className="caras" aria-label="Quién está adentro">
                  {gente.map((p, i) => (
                    <li key={i} title={p.q} style={{ "--i": i } as CSSProperties}>
                      <span aria-hidden="true">{p.e}</span>
                      <span className="sr">{p.q}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>

          <ul className="ficha-hay" aria-label="Qué hay">
            {c.hay?.map(([e, t], i) => (
              <li key={t} style={{ "--i": i } as CSSProperties}>
                <span aria-hidden="true">{e}</span>
                {t}
              </li>
            ))}
          </ul>

          <footer className="ficha-pie">
            <span className="ficha-estado">
              <span aria-hidden="true">{c.estado?.[0]}</span> {c.estado?.[1]}
            </span>
            <span className="ficha-cod">
              Primer lugar <code className="cifras">{c.codigo}</code>
            </span>
          </footer>
        </div>
      </aside>
    </div>
  );
}
