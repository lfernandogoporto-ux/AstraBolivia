import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const f = vi.hoisted(() => ({ updateUser: vi.fn(), refreshSession: vi.fn(), claveLista: vi.fn(), signOut: vi.fn(), replace: vi.fn(), temporal: true }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: f.replace, refresh: () => {} }) }));
vi.mock("@/app/(app)/personas/acciones", () => ({ claveLista: f.claveLista }));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ auth: { updateUser: f.updateUser, signOut: f.signOut, refreshSession: f.refreshSession, getClaims: async () => ({ data: { claims: { app_metadata: { clave_temporal: f.temporal } } } }) } }),
}));
const { FormClave } = await import("@/app/cuenta/clave/FormClave");

async function llena(a: string, b = a) {
  const u = userEvent.setup();
  render(<FormClave primera />);
  await u.type(screen.getByLabelText("Contraseña nueva"), a);
  await u.type(screen.getByLabelText("Repítela"), b);
  await u.click(screen.getByRole("button"));
  return u;
}

describe("crear mi contraseña", () => {
  beforeEach(() => {
    f.temporal = true;
    f.replace.mockReset(); f.updateUser.mockReset().mockResolvedValue({ error: null });
    f.refreshSession.mockReset().mockResolvedValue({ error: null }); f.claveLista.mockReset().mockResolvedValue({ ok: true }); f.signOut.mockReset().mockResolvedValue({ error: null });
  });

  it.each([["corta1", undefined, "8 caracteres"], ["solamenteletras", undefined, "número"], ["12345678", undefined, "letras"], ["cohete2026", "cohete2027", "no son iguales"]])("«%s»: avisa y no guarda", async (a, b, texto) => {
    await llena(a, b);
    expect(screen.getByRole("alert")).toHaveTextContent(texto);
    expect(f.updateUser).not.toHaveBeenCalled();
  });

  it("con clave temporal: guarda, quita la marca, renueva la sesión y entra", async () => {
    await llena("cohete2026");
    await waitFor(() => expect(f.replace).toHaveBeenCalledWith("/inicio"));
    expect(f.updateUser).toHaveBeenCalledWith({ password: "cohete2026" });
    expect(f.signOut).toHaveBeenCalledExactlyOnceWith({ scope: "others" });
    expect(f.claveLista).toHaveBeenCalledOnce();
    expect(f.refreshSession).toHaveBeenCalledOnce();
  });

  it("sin clave temporal no llama al servidor de más", async () => {
    f.temporal = false;
    await llena("cohete2026");
    await waitFor(() => expect(f.replace).toHaveBeenCalled());
    expect(f.claveLista).not.toHaveBeenCalled();
  });

  it("si falla el último paso, reintentar no vuelve a cambiar la contraseña", async () => {
    f.claveLista.mockResolvedValueOnce({ ok: false });
    const u = await llena("cohete2026");
    expect(await screen.findByRole("alert")).toHaveTextContent("Toca el botón otra vez");
    expect(f.replace).not.toHaveBeenCalled();
    await u.click(screen.getByRole("button"));
    await waitFor(() => expect(f.replace).toHaveBeenCalledWith("/inicio"));
    expect(f.updateUser).toHaveBeenCalledOnce();
  });
});
