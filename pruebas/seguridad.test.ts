import { describe, expect, it } from "vitest";
import { nuevoNonce, politicaContenido } from "@/lib/seguridad";

describe("política de contenido", () => {
  const scripts = (p: string) => p.split("; ").find((d) => d.startsWith("script-src "))!;

  it("en producción solo corren los scripts con el nonce de la visita", () => {
    const p = politicaContenido("abc123", false);
    expect(scripts(p)).toBe("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(p).not.toMatch(/unsafe-eval/);
    expect(p).toContain("upgrade-insecure-requests");
  });

  it("cierra lo que no se usa: plugins, marcos, base y quién puede incrustar la página", () => {
    const p = politicaContenido("x", false);
    for (const d of ["object-src 'none'", "frame-ancestors 'none'", "frame-src 'none'", "base-uri 'none'", "form-action 'self'", "default-src 'self'"]) expect(p).toContain(d);
  });

  it("en desarrollo deja eval para que React muestre los errores", () => {
    expect(scripts(politicaContenido("x", true))).toContain("'unsafe-eval'");
  });

  it("cada visita trae un nonce distinto", () => {
    const a = nuevoNonce(), b = nuevoNonce();
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThan(20);
  });
});
