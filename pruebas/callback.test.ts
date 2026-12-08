// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const supa = vi.hoisted(() => ({ falla: false, codigos: [] as string[] }));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      exchangeCodeForSession: async (code: string) => {
        supa.codigos.push(code);
        return { error: supa.falla ? new Error("vencido") : null };
      },
    },
  }),
}));

const { GET } = await import("@/app/auth/callback/route");

const volver = (consulta: string) => GET(new Request(`http://localhost:3000/auth/callback${consulta}`));

describe("vuelta de Google y de los links del correo", () => {
  beforeEach(() => {
    supa.falla = false;
    supa.codigos = [];
  });

  it("con un código válido entra y va a la página pedida", async () => {
    // Arrange
    const consulta = "?code=abc&siguiente=/inicio";

    // Act
    const respuesta = await volver(consulta);

    // Assert
    expect(supa.codigos).toEqual(["abc"]);
    expect(respuesta.headers.get("location")).toBe("http://localhost:3000/inicio");
  });

  it("no deja que el link lo mande a otro sitio", async () => {
    // Arrange
    const consulta = "?code=abc&siguiente=//otro.com/robar";

    // Act
    const respuesta = await volver(consulta);

    // Assert
    expect(respuesta.headers.get("location")).toBe("http://localhost:3000/inicio");
  });

  it("con un código vencido vuelve a /entrar avisando", async () => {
    // Arrange
    supa.falla = true;
    const consulta = "?code=viejo&siguiente=/inicio";

    // Act
    const respuesta = await volver(consulta);

    // Assert
    expect(respuesta.headers.get("location")).toBe("http://localhost:3000/entrar?error=link");
  });

  it("sin código no intenta entrar", async () => {
    // Arrange
    const consulta = "?siguiente=/inicio";

    // Act
    const respuesta = await volver(consulta);

    // Assert
    expect(supa.codigos).toHaveLength(0);
    expect(respuesta.headers.get("location")).toBe("http://localhost:3000/entrar?error=link");
  });
});
