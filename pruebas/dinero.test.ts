import { describe, expect, it } from "vitest";
import { bs } from "@/lib/util";

describe("bs: plata en formato de Bolivia", () => {
  it("sin centavos no muestra decimales", () => {
    expect(bs(1744)).toBe("Bs 1744".replace("1744", new Intl.NumberFormat("es-BO").format(1744)));
  });
  it("con centavos muestra dos decimales", () => {
    expect(bs(12.5)).toMatch(/^Bs 12[.,]50$/);
  });
  it("redondea a centavos y aguanta valores raros", () => {
    expect(bs(0.305)).toMatch(/^Bs 0[.,]3[01]$/);
    expect(bs(Number.NaN)).toBe("Bs 0");
  });
});
