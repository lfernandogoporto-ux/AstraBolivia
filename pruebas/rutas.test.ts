// @vitest-environment node
import { describe, expect, it } from "vitest";
import { destinoSeguro, esPublica } from "@/lib/rutas";

const ORIGEN = "http://localhost:3000";

describe("esPublica: qué páginas se ven sin sesión", () => {
  it.each(["/", "/entrar", "/auth", "/auth/callback"])("deja pasar %s", (ruta) => {
    // Arrange: la ruta viene del caso

    // Act
    const publica = esPublica(ruta);

    // Assert
    expect(publica).toBe(true);
  });

  it.each(["/inicio", "/entrarx", "/authx", "/admin", "/inicio/entrar"])("pide sesión en %s", (ruta) => {
    // Arrange: rutas privadas y rutas que solo se parecen a las públicas

    // Act
    const publica = esPublica(ruta);

    // Assert
    expect(publica).toBe(false);
  });
});

describe("destinoSeguro: a dónde vuelve después de entrar", () => {
  it("respeta una ruta del mismo sitio", () => {
    // Arrange
    const siguiente = "/inicio";

    // Act
    const destino = destinoSeguro(siguiente, ORIGEN);

    // Assert
    expect(destino).toBe("/inicio");
  });

  it("conserva los parámetros de la ruta", () => {
    // Arrange
    const siguiente = "/cuenta/clave?paso=2";

    // Act
    const destino = destinoSeguro(siguiente, ORIGEN);

    // Assert
    expect(destino).toBe("/cuenta/clave?paso=2");
  });

  it.each([
    ["vacío", null],
    ["sin barra", "inicio"],
    ["dirección completa", "https://otro.com/robar"],
    ["doble barra", "//otro.com"],
    ["barra invertida", "/\\otro.com"],
    ["javascript:", "javascript:alert(1)"],
  ])("manda a /inicio si el destino es %s", (_caso, siguiente) => {
    // Arrange: el destino viene del caso

    // Act
    const destino = destinoSeguro(siguiente, ORIGEN);

    // Assert
    expect(destino).toBe("/inicio");
  });
});
