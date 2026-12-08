import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { PlanoInteractivo } from "@/components/landing/PlanoInteractivo";

const boton = (nombre: string) => screen.getByRole("button", { name: new RegExp(nombre) });

describe("plano de cuartos de la portada", () => {
  it("arranca mostrando Electrónica", () => {
    // Arrange
    render(<PlanoInteractivo />);

    // Act: nada, es el estado inicial

    // Assert
    expect(screen.getByRole("heading", { name: "Electrónica" })).toBeInTheDocument();
    expect(boton("Electrónica")).toHaveAttribute("aria-pressed", "true");
  });

  it("tiene un botón por cada cuarto con letra", () => {
    // Arrange
    render(<PlanoInteractivo />);
    const grupo = screen.getByRole("group", { name: "Elige un cuarto" });

    // Act
    const botones = grupo.querySelectorAll("button");

    // Assert
    expect(botones).toHaveLength(9);
  });

  it("al tocar Química cambia la ficha y el botón queda marcado", async () => {
    // Arrange
    const usuario = userEvent.setup();
    render(<PlanoInteractivo />);

    // Act
    await usuario.click(boton("Química"));

    // Assert
    expect(screen.getByRole("heading", { name: "Química" })).toBeInTheDocument();
    expect(boton("Química")).toHaveAttribute("aria-pressed", "true");
    expect(boton("Electrónica")).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText("1 persona adentro")).toBeInTheDocument();
    expect(screen.getByText("QOA-101")).toBeInTheDocument();
  });

  it("se puede elegir un cuarto solo con el teclado", async () => {
    // Arrange
    const usuario = userEvent.setup();
    render(<PlanoInteractivo />);
    boton("Curso").focus();

    // Act
    await usuario.keyboard("{Enter}");

    // Assert
    expect(screen.getByRole("heading", { name: "Curso" })).toBeInTheDocument();
    expect(screen.getByText("4 personas adentro")).toBeInTheDocument();
  });

  it("un cuarto vacío dice que no hay nadie", async () => {
    // Arrange
    const usuario = userEvent.setup();
    render(<PlanoInteractivo />);

    // Act
    await usuario.click(boton("Taller de corte"));

    // Assert
    expect(screen.getByText("Nadie adentro")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Quién está adentro" })).not.toBeInTheDocument();
  });
});
