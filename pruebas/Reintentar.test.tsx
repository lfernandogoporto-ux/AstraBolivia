import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Reintentar } from "@/app/sin-conexion/Reintentar";

describe("aviso de sin conexión", () => {
  const ir = vi.fn(); let linea = false;
  beforeEach(() => {
    vi.useFakeTimers(); ir.mockReset(); linea = false;
    vi.stubGlobal("navigator", { get onLine() { return linea; } });
    vi.stubGlobal("location", { search: "?de=%2Fplano%2FD", origin: "http://localhost:3000", replace: ir });
    render(<Reintentar />);
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  const vuelve = () => { window.dispatchEvent(new Event("online")); vi.advanceTimersByTime(1000); };

  it("cuando vuelve la señal abre lo que se había pedido", () => { linea = true; vuelve(); expect(ir).toHaveBeenCalledExactlyOnceWith("/plano/D"); });
  it("si el navegador lo anuncia sin ser cierto, no se mueve", () => { vuelve(); expect(ir).not.toHaveBeenCalled(); });
  it("no interrumpe a quien ya tocó otro enlace", () => { linea = true; window.dispatchEvent(new Event("beforeunload")); vuelve(); expect(ir).not.toHaveBeenCalled(); });
  it("el botón prueba de nuevo", () => { screen.getByRole("button").click(); expect(ir).toHaveBeenCalledWith("/plano/D"); });
});
