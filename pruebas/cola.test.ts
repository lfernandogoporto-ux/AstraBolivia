import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ rpc: vi.fn(), linea: true }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ rpc: (n: string, a: unknown) => ({ abortSignal: () => m.rpc(n, a) }), auth: { signOut: vi.fn() } }) }));
vi.stubGlobal("navigator", { get onLine() { return m.linea; } });
const { llamar, vaciarCola, colaTexto, fijarUsuario, esMio, descartarPendiente, reintentarPendiente } = await import("@/lib/acciones");

const cola = () => JSON.parse(colaTexto()) as { clave: string; uid: string; texto: string; error?: string }[];
const bien = { data: { repetido: false }, error: null, status: 200 };
const cortado = (message: string, status = 0) => ({ data: null, error: { message }, status });
const sacar = (texto = "Salida de Pegamento") => llamar("mov_registrar", { p_cantidad: 1 }, { cola: texto });
const sello = (i: number) => (m.rpc.mock.calls[i]![1] as { p_clave: string }).p_clave;

describe("movimientos sin internet", () => {
  beforeEach(() => { localStorage.clear(); m.linea = true; m.rpc.mockReset().mockResolvedValue(bien); fijarUsuario("ana"); });

  it("con internet se manda en el momento y no queda nada guardado", async () => {
    expect(await sacar()).toEqual({ ok: true, datos: null });
    expect(m.rpc).toHaveBeenCalledWith("enviar_una_vez", expect.objectContaining({ p_rpc: "mov_registrar", p_args: { p_cantidad: 1 } }));
    expect(cola()).toEqual([]);
  });

  it("sin internet se guarda sin intentar, y al volver se manda en orden", async () => {
    m.linea = false;
    expect(await sacar("uno")).toMatchObject({ ok: true, enCola: true });
    await sacar("dos");
    expect(m.rpc).not.toHaveBeenCalled();
    m.linea = true;
    expect(await vaciarCola()).toEqual({ enviados: 2, rechazados: [] });
    expect(cola()).toEqual([]);
  });

  it.each([["Chrome", "TypeError: Failed to fetch", 0], ["Safari", "TypeError: Load failed", 0], ["señal colgada", "TimeoutError: signal timed out", 0], ["servidor caído", "Bad gateway", 502]])("mala señal (%s): se guarda y se reintenta con el MISMO sello, para no registrar dos veces", async (_, texto, estado) => {
    m.rpc.mockResolvedValueOnce(cortado(texto, estado));
    expect(await sacar()).toMatchObject({ ok: true, enCola: true });
    await vaciarCola();
    expect(sello(1)).toBe(sello(0));
    expect(cola()).toEqual([]);
  });

  it("lo que la base rechaza al momento se explica y no se guarda", async () => {
    m.rpc.mockResolvedValueOnce(cortado("Solo quedan 5 en ese lugar", 400));
    expect(await sacar()).toEqual({ ok: false, error: "Solo quedan 5 en ese lugar" });
    expect(cola()).toEqual([]);
  });

  it("lo rechazado al volver la señal no se pierde: queda con su motivo, se puede reintentar o descartar", async () => {
    m.linea = false; await sacar(); m.linea = true;
    m.rpc.mockResolvedValueOnce(cortado("Solo quedan 5 en ese lugar", 400));
    expect(await vaciarCola()).toEqual({ enviados: 0, rechazados: ["Salida de Pegamento"] });
    expect(cola()[0]!.error).toBe("Solo quedan 5 en ese lugar");
    await vaciarCola(); expect(m.rpc).toHaveBeenCalledTimes(1); // no insiste solo
    reintentarPendiente(cola()[0]!.clave); expect(await vaciarCola()).toMatchObject({ enviados: 1 });
    m.linea = false; await sacar(); descartarPendiente(cola()[0]!.clave); expect(cola()).toEqual([]);
  });

  it.each([["se corta otra vez", cortado("Failed to fetch")], ["la sesión venció", cortado("JWT expired", 401)]])("si %s a medio enviar, sigue esperando", async (_, r) => {
    m.linea = false; await sacar(); m.linea = true; m.rpc.mockResolvedValue(r);
    expect(await vaciarCola()).toEqual({ enviados: 0, rechazados: [] });
    expect(cola()).toHaveLength(1); expect(cola()[0]!.error).toBeUndefined();
  });

  it("nadie manda con su nombre lo que dejó otra persona", async () => {
    m.linea = false; await sacar(); m.linea = true; fijarUsuario("luis");
    expect(await vaciarCola()).toEqual({ enviados: 0, rechazados: [] });
    expect(cola().filter((p) => esMio(p as never))).toHaveLength(0);
    fijarUsuario("ana"); expect(await vaciarCola()).toMatchObject({ enviados: 1 });
  });
});
