import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { PlanoInteractivo } from "@/components/landing/PlanoInteractivo";

// En las pruebas no hay WebGL: se ve el plano de respaldo, y los botones funcionan igual.
const boton = (nombre: string) => screen.getByRole("button", { name: new RegExp(nombre) });

describe("edificio de la portada", () => {
  it("arranca viendo todo el edificio, con la ficha del Maker Space", () => {
    render(<PlanoInteractivo />);
    expect(screen.getByRole("heading", { name: "Maker Space" })).toBeInTheDocument();
    expect(boton("Todo el edificio")).toHaveAttribute("aria-pressed", "true");
  });

  it("tiene un botón por cada cuarto y uno para ver todo", () => {
    render(<PlanoInteractivo />);
    expect(screen.getByRole("group", { name: "Elige un cuarto" }).querySelectorAll("button")).toHaveLength(10);
  });

  it("al tocar Química entra al cuarto y muestra qué guarda y sus muebles", async () => {
    const usuario = userEvent.setup();
    render(<PlanoInteractivo />);

    await usuario.click(boton("Química"));

    expect(screen.getByRole("heading", { name: "Química" })).toBeInTheDocument();
    expect(boton("Química")).toHaveAttribute("aria-pressed", "true");
    expect(boton("Todo el edificio")).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText("Vidriería")).toBeInTheDocument();
    expect(screen.getByText("Q-MS1")).toBeInTheDocument();
  });

  it("se puede elegir un cuarto solo con el teclado y volver al edificio", async () => {
    const usuario = userEvent.setup();
    render(<PlanoInteractivo />);
    boton("Aula grande").focus();

    await usuario.keyboard("{Enter}");
    expect(screen.getByRole("heading", { name: "Aula grande" })).toBeInTheDocument();

    await usuario.click(boton("Volver al edificio"));
    expect(boton("Todo el edificio")).toHaveAttribute("aria-pressed", "true");
  });

  it("un cuarto sin muebles lo dice", async () => {
    const usuario = userEvent.setup();
    render(<PlanoInteractivo />);
    await usuario.click(boton("Cocina"));
    expect(screen.getByText("Todavía no tiene muebles cargados.")).toBeInTheDocument();
  });
});
