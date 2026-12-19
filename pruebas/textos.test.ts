import { describe, expect, it } from "vitest";
import { porQueNoEntra } from "@/app/entrar/FormEntrar";
import { explicar } from "@/lib/acciones";
import { diaDe, fechaLarga, inicial, unidades } from "@/lib/util";

describe("textos del sistema", () => {
  it("pone la unidad en singular o plural según cuántos", () => {
    expect(unidades(1, "unidad")).toBe("unidad");
    expect(unidades(5, "unidad")).toBe("unidades");
    expect(unidades(3, "paquete")).toBe("paquetes");
    expect(unidades(0, null)).toBe("unidades");
    expect(unidades(4, "pares")).toBe("pares");
    expect(unidades(2, "kit")).toBe("kits");
    expect(unidades(2, "par")).toBe("pares");
  });

  it("lo que pasa de noche en Bolivia sigue siendo del mismo día", () => {
    // 21:30 del 19 en Bolivia ya es 20 en la hora universal que guarda la base
    expect(diaDe("2026-12-20T01:30:00+00:00")).toBe("2026-12-19");
    expect(diaDe("2026-12-19")).toBe("2026-12-19");
  });

  it("escribe la fecha larga sin coma", () => {
    expect(fechaLarga("2026-12-20")).toBe("domingo 20 de diciembre");
  });

  it("saca iniciales solo de letras", () => {
    expect(inicial("Ana Flores")).toBe("AF");
    expect(inicial("Visita (solo consulta)")).toBe("VC");
  });

  it("explica los errores de la base en español", () => {
    expect(explicar('invalid input syntax for type integer: "2.5"')).toMatch(/no es válido/);
    expect(explicar("value too long for type character(1)")).toMatch(/no es válido/);
    expect(explicar("Solo quedan 3 en ese lugar")).toBe("Solo quedan 3 en ese lugar");
  });

  it("distingue clave mala de quedarse sin internet al entrar", () => {
    expect(porQueNoEntra({ status: 400, message: "Invalid login credentials" })).toMatch(/no coinciden/);
    expect(porQueNoEntra({ status: 0, message: "Failed to fetch" })).toMatch(/No hay conexión/);
    expect(porQueNoEntra({ status: 429, message: "rate limit" })).toMatch(/Espera un minuto/);
  });
});
