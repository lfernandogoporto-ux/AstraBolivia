"use client";

import { useEffect, useRef, useState } from "react";

// Lectura tipo telemetría: el número sube una sola vez, cuando aparece en pantalla.
export function Contador({ valor }: { valor: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [n, setN] = useState(valor);

  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setN(0);
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        const t0 = performance.now();
        const dur = 1100;
        const paso = (t: number) => {
          const p = Math.min(1, (t - t0) / dur);
          setN(Math.round(valor * (1 - Math.pow(1 - p, 4))));
          if (p < 1) requestAnimationFrame(paso);
        };
        requestAnimationFrame(paso);
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [valor]);

  return (
    <span ref={ref} className="cifras">
      {n}
    </span>
  );
}
