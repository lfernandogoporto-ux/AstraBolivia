// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const supa = vi.hoisted(() => ({ sesion: false, creado: 0, temporal: false }));

vi.mock("@supabase/ssr", () => ({
  createServerClient: () => {
    supa.creado++;
    return { auth: { getClaims: async () => ({ data: supa.sesion ? { claims: { sub: "u-1", app_metadata: { clave_temporal: supa.temporal } } } : null }) } };
  },
}));

const { updateSession } = await import("@/lib/supabase/proxy");

const pedir = (ruta: string) => new NextRequest(`http://localhost:3000${ruta}`);

describe("proxy: quién pasa a cada página", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://prueba.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_prueba");
    supa.sesion = false;
    supa.temporal = false;
    supa.creado = 0;
  });
  afterEach(() => vi.unstubAllEnvs());

  it("manda a /entrar a quien no tiene sesión y pide /inicio", async () => {
    // Arrange
    const pedido = pedir("/inicio");

    // Act
    const respuesta = await updateSession(pedido);

    // Assert
    expect(respuesta.status).toBe(307);
    expect(new URL(respuesta.headers.get("location")!).pathname).toBe("/entrar");
  });

  it.each(["/", "/entrar", "/auth/callback"])("deja ver %s sin sesión", async (ruta) => {
    // Arrange
    const pedido = pedir(ruta);

    // Act
    const respuesta = await updateSession(pedido);

    // Assert
    expect(respuesta.headers.get("location")).toBeNull();
    expect(respuesta.headers.get("x-middleware-next")).toBe("1");
  });

  it("deja pasar a /inicio a quien tiene sesión", async () => {
    // Arrange
    supa.sesion = true;
    const pedido = pedir("/inicio");

    // Act
    const respuesta = await updateSession(pedido);

    // Assert
    expect(respuesta.headers.get("location")).toBeNull();
  });

  it("con clave temporal manda a crear la propia desde cualquier pantalla", async () => {
    supa.sesion = supa.temporal = true;
    for (const ruta of ["/inicio", "/inventario?p=X", "/personas"]) {
      const a = new URL((await updateSession(pedir(ruta))).headers.get("location")!);
      expect(a.pathname + a.search).toBe("/cuenta/clave?primera=1");
    }
  });

  it.each(["/cuenta/clave?primera=1", "/entrar", "/"])("con clave temporal no da vueltas en %s", async (ruta) => {
    supa.sesion = supa.temporal = true;
    expect((await updateSession(pedir(ruta))).headers.get("location")).toBeNull();
  });

  it("sin Supabase configurado no intenta conectarse", async () => {
    // Arrange
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    const pedido = pedir("/inicio");

    // Act
    const respuesta = await updateSession(pedido);

    // Assert
    expect(supa.creado).toBe(0);
    expect(respuesta.headers.get("location")).toBeNull();
  });
});
