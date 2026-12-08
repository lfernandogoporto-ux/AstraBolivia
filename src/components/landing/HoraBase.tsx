"use client";

import { useEffect, useState } from "react";

// Reloj de la base en hora de Bolivia, como en una sala de control.
export function HoraBase() {
  const [hora, setHora] = useState<string | null>(null);

  useEffect(() => {
    const f = new Intl.DateTimeFormat("es-BO", {
      timeZone: "America/La_Paz",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    const tic = () => setHora(f.format(new Date()));
    const primero = setTimeout(tic, 0);
    const id = setInterval(tic, 1000);
    return () => {
      clearTimeout(primero);
      clearInterval(id);
    };
  }, []);

  return (
    <span>
      Hora en la base <span className="cifras">{hora ?? "--:--:--"}</span>
    </span>
  );
}
