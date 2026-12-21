// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

type Fila = Record<string, unknown>;
// Una base de mentira: solo lo que usan estas acciones (filtros eq / neq / is y update).
const m = vi.hoisted(() => ({
  uid: "u-admin" as string | null, conLlave: true, unirSola: true,
  tablas: {} as Record<string, Record<string, unknown>[]>,
  cuentas: [] as { id: string; email: string; password?: string; app_metadata?: Record<string, unknown> }[],
}));

const tabla = (nombre: string) => {
  let filas: Fila[] = m.tablas[nombre] ?? [], cambio: Fila | null = null;
  const q = {
    select: () => q,
    update: (c: Fila) => { cambio = c; return q; },
    eq: (k: string, v: unknown) => { filas = filas.filter((f) => f[k] === v); return q; },
    neq: (k: string, v: unknown) => { filas = filas.filter((f) => f[k] !== v); return q; },
    is: (k: string, v: unknown) => { filas = filas.filter((f) => (f[k] ?? null) === v); return q; },
    maybeSingle: async () => ({ data: filas[0] ?? null }),
    then: (listo: (r: { error: null }) => unknown) => { if (cambio) filas.forEach((f) => Object.assign(f, cambio)); return Promise.resolve({ error: null }).then(listo); },
  };
  return q;
};

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ from: tabla, auth: { getClaims: async () => ({ data: m.uid ? { claims: { sub: m.uid } } : null }) } }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => (!m.conLlave ? null : {
    auth: { admin: {
      createUser: async (c: { email: string; password: string; app_metadata: Fila }) => {
        if (m.cuentas.some((u) => u.email === c.email)) return { data: { user: null }, error: { code: "email_exists" } };
        const u = { ...c, id: `u-${m.cuentas.length}` }; m.cuentas.push(u);
        const ficha = m.tablas.personas_contacto!.find((x) => x.correo === c.email);
        if (m.unirSola && ficha) Object.assign(m.tablas.personas!.find((p) => p.id === ficha.persona_id)!, { user_id: u.id });
        return { data: { user: u }, error: null };
      },
      updateUserById: async (id: string, c: Fila) => {
        const u = m.cuentas.find((x) => x.id === id);
        if (!u) return { data: { user: null }, error: { code: "user_not_found" } };
        Object.assign(u, c); return { data: { user: u }, error: null };
      },
      listUsers: async () => ({ data: { users: m.cuentas }, error: null }),
    } },
  }),
}));

const { darAcceso, claveLista } = await import("@/app/(app)/personas/acciones");
const persona = (id: string) => m.tablas.personas!.find((p) => p.id === id)!;

describe("dar acceso a una persona", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    Object.assign(m, { uid: "u-admin", conLlave: true, unirSola: true });
    m.tablas = {
      personas: [
        { id: "jefe", nombre: "Jefe", rol: "admin", activo: true, user_id: "u-admin" },
        { id: "ana", nombre: "Ana", rol: "mentor", activo: true, user_id: null },
        { id: "luis", nombre: "Luis", rol: "staff", activo: true, user_id: "u-luis" },
        { id: "exmiembro", nombre: "Ex", rol: "mentor", activo: false, user_id: null },
        { id: "sincorreo", nombre: "Sin correo", rol: "mentor", activo: true, user_id: null },
        { id: "tab", nombre: "Tablet", rol: "consulta", activo: true, user_id: "u-tab" },
      ],
      personas_contacto: [{ persona_id: "ana", correo: "ana@correo.bo" }, { persona_id: "luis", correo: "luis@correo.bo" }],
      tablets: [{ id: "t1", user_id: "u-tab" }],
    };
    m.cuentas = [{ id: "u-admin", email: "jefe@correo.bo" }, { id: "u-luis", email: "luis@correo.bo", password: "la-de-luis" }, { id: "u-tab", email: "t@x.local", password: "la-de-la-tablet" }];
  });

  it("crea la cuenta, la une a su ficha y entrega una clave temporal", async () => {
    const r = await darAcceso("ana");
    expect(r).toMatchObject({ ok: true, correo: "ana@correo.bo" });
    const u = m.cuentas.find((x) => x.email === "ana@correo.bo")!;
    expect(persona("ana").user_id).toBe(u.id);
    expect(u.app_metadata).toEqual({ clave_temporal: true });
    expect(r.ok && r.clave).toBe(u.password);
    expect(u.password).toMatch(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[^lIO01]{14}$/);
  });

  it("la une aunque la base no lo haga sola", async () => {
    m.unirSola = false;
    expect((await darAcceso("ana")).ok).toBe(true);
    expect(persona("ana").user_id).toBe(m.cuentas.at(-1)!.id);
  });

  it("a quien ya tiene cuenta le cambia la clave sin crear otra", async () => {
    const r = await darAcceso("luis");
    expect(r).toMatchObject({ ok: true, correo: "luis@correo.bo" });
    expect(m.cuentas).toHaveLength(3);
    expect(m.cuentas[1]!.password).not.toBe("la-de-luis");
    expect(m.cuentas[1]!.app_metadata).toEqual({ clave_temporal: true });
  });

  it("usa la cuenta de quien ya se había registrado con su correo", async () => {
    m.cuentas.push({ id: "u-vieja", email: "ana@correo.bo" });
    expect((await darAcceso("ana")).ok).toBe(true);
    expect(persona("ana").user_id).toBe("u-vieja");
  });

  it("no toca la cuenta si ese correo ya es de otra persona", async () => {
    m.tablas.personas_contacto![0]!.correo = "luis@correo.bo";
    const r = await darAcceso("ana");
    expect(r).toEqual({ ok: false, error: "Con ese correo ya entra Luis. Usa otro correo." });
    expect(m.cuentas[1]!.password).toBe("la-de-luis");
  });

  it.each([["directivo"], ["staff"], ["mentor"], ["consulta"]])("un %s no puede dar cuentas", async (rol) => {
    persona("jefe").rol = rol;
    expect(await darAcceso("luis")).toEqual({ ok: false, error: "Solo el administrador puede dar cuentas." });
    expect(m.cuentas[1]!.password).toBe("la-de-luis");
  });

  it("tampoco un administrador desactivado ni alguien sin sesión", async () => {
    persona("jefe").activo = false;
    expect((await darAcceso("luis")).ok).toBe(false);
    m.uid = null;
    expect((await darAcceso("luis")).ok).toBe(false);
    expect(m.cuentas[1]!.password).toBe("la-de-luis");
  });

  it.each([["exmiembro", "desactivada"], ["sincorreo", "Falta su correo"], ["jefe", "Tu propia contraseña"], ["tab", "tablet"], ["nadie", "No encontré"]])("%s: explica por qué no", async (id, texto) => {
    const r = await darAcceso(id);
    expect(!r.ok && r.error).toContain(texto);
    expect(m.cuentas[2]!.password).toBe("la-de-la-tablet");
  });

  it("sin la clave secreta lo dice y no hace nada", async () => {
    m.conLlave = false;
    const r = await darAcceso("ana");
    expect(!r.ok && r.error).toContain("SUPABASE_SECRET_KEY");
    expect(m.cuentas).toHaveLength(3);
  });

  it("al crear su contraseña, solo se quita la marca a la propia cuenta", async () => {
    m.cuentas.forEach((u) => { u.app_metadata = { clave_temporal: true }; });
    m.uid = "u-luis";
    expect(await claveLista()).toEqual({ ok: true });
    expect(m.cuentas.map((u) => u.app_metadata!.clave_temporal)).toEqual([true, false, true]);
  });
});
