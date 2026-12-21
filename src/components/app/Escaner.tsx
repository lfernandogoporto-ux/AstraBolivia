"use client";

import { useEffect, useRef, useState } from "react";
import { useIr } from "@/lib/ir";
import { useDatos } from "@/lib/datos";
import { destinoDe } from "./Resolver";
import { Hoja } from "./ui";
import { Icono } from "./iconos";

/** Lee las etiquetas QR con la cámara. Si no hay cámara o permiso, se escribe el código a mano. */
export function Escaner({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const { ir: irA } = useIr();
  const { api } = useDatos();
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState("");
  const [codigo, setCodigo] = useState("");

  const ir = (texto: string) => {
    const m = texto.match(/\/q\/([^/?#\s]+)/);
    const c = decodeURIComponent(m ? m[1]! : texto.trim());
    if (!c) return;
    onCerrar(); irA(destinoDe(api, c) ?? `/q/${encodeURIComponent(c)}`); // directo a lo que es: más rápido, y también sin internet
  };

  useEffect(() => {
    if (!abierto) return;
    let flujo: MediaStream | undefined, parar = false, timer: ReturnType<typeof setTimeout>;
    (async () => {
      try {
        // la librería que lee QR se baja recién ahora, al mismo tiempo que se pide la cámara
        const [{ default: jsQR }, cam] = await Promise.all([import("jsqr"), navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false })]);
        flujo = cam;
        if (parar) { cam.getTracks().forEach((t) => t.stop()); return; }
        const v = video.current; if (!v) return;
        v.srcObject = flujo; await v.play();
        const lienzo = document.createElement("canvas"), ctx = lienzo.getContext("2d", { willReadFrequently: true })!;
        const leer = () => {
          if (parar) return;
          if (v.videoWidth) {
            const k = Math.min(1, 640 / v.videoWidth); lienzo.width = v.videoWidth * k; lienzo.height = v.videoHeight * k;
            ctx.drawImage(v, 0, 0, lienzo.width, lienzo.height);
            const r = jsQR(ctx.getImageData(0, 0, lienzo.width, lienzo.height).data, lienzo.width, lienzo.height);
            if (r?.data) { parar = true; ir(r.data); return; }
          }
          timer = setTimeout(leer, 160);
        };
        leer();
      } catch { setError("No pude abrir la cámara. Escribe el código de la etiqueta abajo."); }
    })();
    return () => { parar = true; clearTimeout(timer); flujo?.getTracks().forEach((t) => t.stop()); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto]);

  return (
    <Hoja abierta={abierto} onCerrar={onCerrar} titulo="Escanear etiqueta" sub="Apunta la cámara al QR de la caja, mueble o equipo">
      <div className="escaner"><video ref={video} muted playsInline aria-label="Cámara" /><span className="escaner-marco" aria-hidden="true" /></div>
      {error && <p role="alert" className="sub" style={{ color: "var(--senal-txt)", margin: 0 }}>{error}</p>}
      <form onSubmit={(e) => { e.preventDefault(); ir(codigo); }} className="fila" style={{ flexWrap: "nowrap" }}>
        <input type="text" value={codigo} onChange={(e) => setCodigo(e.target.value)} placeholder="O escribe el código (CJ-0011, AST-00007…)" aria-label="Código" />
        <button className="btn" type="submit" disabled={!codigo.trim()} aria-label="Buscar ese código"><Icono n="der" s={18} /></button>
      </form>
    </Hoja>
  );
}
