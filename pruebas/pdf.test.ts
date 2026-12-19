import { describe, expect, it } from "vitest";
import { HOJA, limpio } from "@/lib/pdf";

describe("PDF", () => {
  it("deja las letras del español y cambia lo que el PDF no sabe dibujar", () => {
    expect(limpio("Préstamo · señal ¿sí? ¡ya! × 2")).toBe("Préstamo · señal ¿sí? ¡ya! × 2");
    expect(limpio("Bs\u00a01.234 — listo…")).toBe("Bs 1.234 - listo...");
    expect(limpio("Cohete 🚀 “nuevo”")).toBe('Cohete  "nuevo"');
  });

  it("las hojas de etiquetas llevan 24 chicas o 10 grandes", () => {
    expect(HOJA.chica.cols * HOJA.chica.filas).toBe(24);
    expect(HOJA.grande.cols * HOJA.grande.filas).toBe(10);
  });
});
