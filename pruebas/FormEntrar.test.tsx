import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const falso = vi.hoisted(() => ({
  params: new URLSearchParams(),
  replace: vi.fn(),
  refresh: vi.fn(),
  signInWithOAuth: vi.fn(),
  signInWithPassword: vi.fn(),
  resetPasswordForEmail: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: falso.replace, refresh: falso.refresh }),
  useSearchParams: () => falso.params,
}));

vi.mock("@/lib/supabase/client", () => ({
  supabaseListo: true,
  createClient: () => ({
    auth: {
      signInWithOAuth: falso.signInWithOAuth,
      signInWithPassword: falso.signInWithPassword,
      resetPasswordForEmail: falso.resetPasswordForEmail,
    },
  }),
}));

const { FormEntrar } = await import("@/app/entrar/FormEntrar");

describe("formulario de entrada", () => {
  beforeEach(() => {
    falso.params = new URLSearchParams();
    falso.replace.mockReset();
    falso.refresh.mockReset();
    falso.signInWithOAuth.mockReset().mockResolvedValue({ error: null });
    falso.signInWithPassword.mockReset().mockResolvedValue({ error: null });
    falso.resetPasswordForEmail.mockReset().mockResolvedValue({ error: null });
  });

  it("Entrar con Google vuelve a este sitio y luego a /inicio", async () => {
    // Arrange
    const usuario = userEvent.setup();
    render(<FormEntrar />);

    // Act
    await usuario.click(screen.getByRole("button", { name: /Entrar con Google/ }));

    // Assert
    expect(falso.signInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: { redirectTo: "http://localhost:3000/auth/callback?siguiente=/inicio" },
    });
  });

  it("con correo y contraseña correctos entra a /inicio", async () => {
    // Arrange
    const usuario = userEvent.setup();
    render(<FormEntrar />);
    await usuario.click(screen.getByRole("button", { name: /correo y contraseña/ }));
    await usuario.type(screen.getByLabelText("Correo"), "  Ana@Astra.BO ");
    await usuario.type(screen.getByLabelText("Contraseña"), "clave-de-prueba");

    // Act
    await usuario.click(screen.getByRole("button", { name: "Entrar" }));

    // Assert
    expect(falso.signInWithPassword).toHaveBeenCalledWith({ email: "ana@astra.bo", password: "clave-de-prueba" });
    expect(falso.replace).toHaveBeenCalledWith("/inicio");
  });

  it("con contraseña equivocada avisa y no entra", async () => {
    // Arrange
    falso.signInWithPassword.mockResolvedValue({ error: new Error("Invalid login credentials") });
    const usuario = userEvent.setup();
    render(<FormEntrar />);
    await usuario.click(screen.getByRole("button", { name: /correo y contraseña/ }));
    await usuario.type(screen.getByLabelText("Correo"), "ana@astra.bo");
    await usuario.type(screen.getByLabelText("Contraseña"), "mala");

    // Act
    await usuario.click(screen.getByRole("button", { name: "Entrar" }));

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent("no coinciden");
    expect(falso.replace).not.toHaveBeenCalled();
  });

  it("Olvidé mi contraseña manda el link y confirma", async () => {
    // Arrange
    const usuario = userEvent.setup();
    render(<FormEntrar />);
    await usuario.click(screen.getByRole("button", { name: /correo y contraseña/ }));
    await usuario.click(screen.getByRole("button", { name: "Olvidé mi contraseña" }));
    await usuario.type(screen.getByLabelText("Correo"), "Ana@astra.bo");

    // Act
    await usuario.click(screen.getByRole("button", { name: "Mandar link" }));

    // Assert
    expect(falso.resetPasswordForEmail).toHaveBeenCalledWith("ana@astra.bo", {
      redirectTo: "http://localhost:3000/auth/callback?siguiente=/cuenta/clave",
    });
    expect(screen.getByText(/Revisa tu correo/)).toBeInTheDocument();
  });

  it("si el link del correo venció, lo dice apenas abre", () => {
    // Arrange
    falso.params = new URLSearchParams("error=link");

    // Act
    render(<FormEntrar />);

    // Assert
    expect(screen.getByRole("alert")).toHaveTextContent("venció");
  });
});
