// @vitest-environment node
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";

/** Ancho, alto y tipo de color de un PNG, leídos de su cabecera (6 = con transparencia, 2 = sin ella). */
const png = (ruta: string) => { const b = readFileSync(ruta); return { medida: `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`, color: b[25] }; };

describe("instalar la app", () => {
  const m = manifest();

  it("cada ícono existe y mide lo que dice", () => {
    for (const i of m.icons!) expect(png(`public${i.src}`).medida, i.src).toBe(i.sizes);
  });

  it("trae los tamaños que pide Android, también los recortables, que van sin transparencia", () => {
    for (const proposito of ["any", "maskable"]) expect(m.icons!.filter((i) => i.purpose === proposito).map((i) => i.sizes)).toEqual(["192x192", "512x512"]);
    for (const i of m.icons!.filter((x) => x.purpose === "maskable")) expect(png(`public${i.src}`).color).toBe(2);
  });

  it("el del iPhone mide 180 y no tiene transparencia (saldría negro)", () => {
    expect(png("src/app/apple-icon.png")).toEqual({ medida: "180x180", color: 2 });
  });

  it("el de los avisos (junto a la hora) mide 96 y tiene transparencia: Android solo pinta su silueta", () => {
    expect(png("public/icono-aviso.png")).toEqual({ medida: "96x96", color: 6 });
  });

  it("las capturas y los accesos rápidos apuntan a cosas que existen", () => {
    for (const c of m.screenshots!) expect(existsSync(`public${c.src}`), c.src).toBe(true);
    for (const s of [m.start_url!, ...m.shortcuts!.map((x) => x.url)]) expect(existsSync(`src/app/(app)${s}/page.tsx`), s).toBe(true);
  });
});
