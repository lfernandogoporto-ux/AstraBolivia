import { useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { Filtro } from "@/components/app/Filtro";

const cambio = vi.fn();
function Prueba() {
  const [v, setV] = useState("");
  return <Filtro rotulo="Área" todas="Todas" valor={v} onCambio={(x) => { cambio(x); setV(x); }} opciones={[{ v: "ACA", l: "Academia", n: 18 }, { v: "SOC", l: "Comunidad", n: 0 }, { v: "GEN", l: "General", n: 54 }]} />;
}

describe("filtro en lista desplegable", () => {
  beforeAll(() => { Element.prototype.scrollIntoView = vi.fn(); });

  it("cerrado dice qué filtra y qué está elegido; al elegir se cierra", async () => {
    const u = userEvent.setup(); render(<Prueba />);
    await u.click(screen.getByRole("combobox", { name: "Área: Todas" }));
    await u.click(within(screen.getByRole("listbox")).getByText("Academia"));
    expect(screen.getByRole("combobox", { name: "Área: Academia" })).toBeInTheDocument();
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("lo que daría cero se ve apagado y no se puede elegir", async () => {
    const u = userEvent.setup(); cambio.mockReset(); render(<Prueba />);
    await u.click(screen.getByRole("combobox"));
    expect(screen.getByRole("option", { name: /Comunidad/ })).toHaveAttribute("aria-disabled", "true");
    await u.click(screen.getByText("Comunidad"));
    expect(cambio).not.toHaveBeenCalled();
  });

  it("con el teclado salta lo apagado, y «Todas» vuelve a mostrar todo", async () => {
    const u = userEvent.setup(); render(<Prueba />);
    await u.tab(); await u.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}{Enter}");
    expect(screen.getByRole("combobox", { name: "Área: General" })).toBeInTheDocument();
    await u.keyboard("{ArrowDown}{Home}{Enter}");
    expect(screen.getByRole("combobox", { name: "Área: Todas" })).toBeInTheDocument();
  });

  it("Escape la cierra sin cambiar nada", async () => {
    const u = userEvent.setup(); cambio.mockReset(); render(<Prueba />);
    await u.click(screen.getByRole("combobox")); await u.keyboard("{ArrowDown}{Escape}");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(cambio).not.toHaveBeenCalled();
  });
});
