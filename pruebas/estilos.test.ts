import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Al pasar del login al sistema la página no se recarga y los estilos del login siguen cargados:
// si las dos zonas usan la misma clase, una deforma a la otra.
const ZONAS = ["(app)/app.css", "entrar/entrar.css", "cuenta/clave/clave.css", "perdido.css", "landing.css"];
// Piezas que varias zonas comparten a propósito; cada zona las ajusta dentro de su propia caja (y los estados `on` y `activo`).
const COMPARTIDAS = /^(fondo-espacio|andes|brilla|saludo-brazo|astronauta|nave-fuego|ico-prod|v3d-.+|on|activo)$/;

const clases = (zona: string) => {
  const css = readFileSync(join(process.cwd(), "src/app", zona), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/url\([^)]*\)/g, "");
  const selectores = [...css.matchAll(/([^{};]+)\{/g)].map((m) => m[1]).filter((s) => !s.trim().startsWith("@"));
  return new Set(selectores.flatMap((s) => [...s.matchAll(/\.([a-zA-Z][\w-]*)/g)].map((m) => m[1])));
};

describe("estilos por zona", () => {
  it.each(ZONAS.flatMap((a, i) => ZONAS.slice(i + 1).map((b) => [a, b] as const)))("%s y %s no repiten clases", (a, b) => {
    const deB = clases(b);
    expect(clases(a).size).toBeGreaterThan(0);
    expect([...clases(a)].filter((c) => deB.has(c) && !COMPARTIDAS.test(c))).toEqual([]);
  });
});
