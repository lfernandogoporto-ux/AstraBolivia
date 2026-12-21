import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const falso = vi.hoisted(() => ({
  params: new URLSearchParams(),
  replace: vi.fn(),
  refresh: vi.fn(),
  signInWithPassword: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  verifyOtp: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: falso.replace, refresh: falso.refresh }),
  useSearchParams: () => falso.params,
}));

vi.mock("@/lib/supabase/client", () => ({
  supabaseListo: true,
  createClient: () => ({
    auth: {
      signInWithPassword: falso.signInWithPassword,
      resetPasswordForEmail: falso.resetPasswordForEmail,
      verifyOtp: falso.verifyOtp,
    },
  }),
}));

const { FormEntrar } = await import("@/app/entrar/FormEntrar");

describe("formulario de entrada", () => {
  beforeEach(() => {
    falso.params = new URLSearchParams();
    falso.replace.mockReset();
    falso.refresh.mockReset();
    falso.signInWithPassword.mockReset().mockResolvedValue({ error: null });
    falso.resetPasswordForEmail.mockReset().mockResolvedValue({ error: null });
    falso.verifyOtp.mockReset().mockResolvedValue({ error: null });
  });

  it("abre directo en correo y contraseña, sin Google", () => {
    // Arrange: sin parámetros en la dirección

    // Act
    render(<FormEntrar />);

    // Assert
    expect(screen.getByLabelText("Correo")).toBeInTheDocument();
    expect(screen.getByLabelText("Contraseña")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Google/ })).not.toBeInTheDocument();
  });

  it("con correo y contraseña correctos entra a /inicio", async () => {
    // Arrange
    const usuario = userEvent.setup();
    render(<FormEntrar />);
    await usuario.type(screen.getByLabelText("Correo"), "  Ana@Astra.BO ");
    await usuario.type(screen.getByLabelText("Contraseña"), "clave-de-prueba");

    // Act
    await usuario.click(screen.getByRole("button", { name: "Entrar" }));

    // Assert
    expect(falso.signInWithPassword).toHaveBeenCalledWith({ email: "ana@astra.bo", password: "clave-de-prueba" });
    await waitFor(() => expect(falso.replace).toHaveBeenCalledWith("/inicio"), { timeout: 2500 });
  });

  it("con contraseña equivocada avisa y no entra", async () => {
    // Arrange
    falso.signInWithPassword.mockResolvedValue({ error: new Error("Invalid login credentials") });
    const usuario = userEvent.setup();
    render(<FormEntrar />);
    await usuario.type(screen.getByLabelText("Correo"), "ana@astra.bo");
    await usuario.type(screen.getByLabelText("Contraseña"), "mala");

    // Act
    await usuario.click(screen.getByRole("button", { name: "Entrar" }));

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent("no coinciden");
    expect(falso.replace).not.toHaveBeenCalled();
  });

  /** Llega hasta la pantalla donde se escribe el código. */
  async function hastaElCodigo() {
    const usuario = userEvent.setup();
    render(<FormEntrar />);
    await usuario.click(screen.getByRole("button", { name: "Olvidé mi contraseña" }));
    await usuario.type(screen.getByLabelText("Correo"), " Ana@astra.bo");
    await usuario.click(screen.getByRole("button", { name: "Mandar código" }));
    return usuario;
  }

  it("Olvidé mi contraseña manda un código, y con él se pasa a crear la nueva", async () => {
    const usuario = await hastaElCodigo();
    expect(falso.resetPasswordForEmail).toHaveBeenCalledWith("ana@astra.bo", expect.anything());
    await usuario.type(screen.getByLabelText("Código"), "12 34-56");
    await usuario.click(screen.getByRole("button", { name: "Continuar" }));
    expect(falso.verifyOtp).toHaveBeenCalledWith({ email: "ana@astra.bo", token: "123456", type: "recovery" });
    expect(falso.replace).toHaveBeenCalledWith("/cuenta/clave");
  });

  it("no deja pedir otro código enseguida, ni manda uno incompleto", async () => {
    const usuario = await hastaElCodigo();
    expect(screen.getByRole("button", { name: /Mandar otro en/ })).toBeDisabled();
    await usuario.type(screen.getByLabelText("Código"), "123");
    await usuario.click(screen.getByRole("button", { name: "Continuar" }));
    expect(screen.getByRole("alert")).toHaveTextContent("todos los números");
    expect(falso.verifyOtp).not.toHaveBeenCalled();
  });

  it.each([[{ status: 403, code: "otp_expired", message: "" }, "ya venció"], [{ status: 429, message: "" }, "muchas veces"], [{ status: 0, message: "Failed to fetch" }, "internet"]])("código rechazado (%o): lo explica y no entra", async (falla, texto) => {
    falso.verifyOtp.mockResolvedValue({ error: falla });
    const usuario = await hastaElCodigo();
    await usuario.type(screen.getByLabelText("Código"), "123456");
    await usuario.click(screen.getByRole("button", { name: "Continuar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(texto);
    expect(screen.getByLabelText("Código")).toHaveValue("");
    expect(falso.replace).not.toHaveBeenCalled();
  });

  it("si se cerró la pantalla esperando el correo, se puede volver al código", async () => {
    const usuario = userEvent.setup();
    render(<FormEntrar />);
    await usuario.click(screen.getByRole("button", { name: "Olvidé mi contraseña" }));
    await usuario.click(screen.getByRole("button", { name: "Ya tengo un código" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Escribe tu correo");
    await usuario.type(screen.getByLabelText("Correo"), "ana@astra.bo");
    await usuario.click(screen.getByRole("button", { name: "Ya tengo un código" }));
    expect(screen.getByLabelText("Código")).toBeInTheDocument();
    expect(falso.resetPasswordForEmail).not.toHaveBeenCalled();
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
