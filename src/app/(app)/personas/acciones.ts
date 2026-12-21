"use server";

import { randomInt } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

type Resultado = { ok: true; clave: string; correo: string } | { ok: false; error: string };

const ALFABETO = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
/** Clave al azar sin letras que se confundan (l, I, O, 0, 1) y siempre con minúscula, mayúscula y número. */
function generar(n = 14): string {
  const c = Array.from({ length: n }, () => ALFABETO[randomInt(ALFABETO.length)]).join("");
  return /[a-z]/.test(c) && /[A-Z]/.test(c) && /\d/.test(c) ? c : generar(n);
}

const SIN_LLAVE = "Falta la clave secreta de Supabase en el servidor (SUPABASE_SECRET_KEY).";
const NO_RESPONDE = "Supabase no respondió como debía. Prueba de nuevo en un momento.";

/** Comprueba en el servidor que quien llama es administrador. Lo que diga el navegador no cuenta. */
async function soloAdmin(que: string) {
  const sb = await createClient();
  const { data } = await sb.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) return { ok: false as const, error: "Tu sesión se cerró. Vuelve a entrar." };
  const { data: yo } = await sb.from("personas").select("rol").eq("user_id", uid).eq("activo", true).maybeSingle();
  if (yo?.rol !== "admin") return { ok: false as const, error: `Solo el administrador puede ${que}.` };
  const admin = createAdminClient();
  if (!admin) return { ok: false as const, error: SIN_LLAVE };
  return { ok: true as const, sb, uid, admin };
}

/**
 * Le da a una persona con qué entrar: crea su cuenta con el correo de su ficha o, si ya tiene, le pone una clave nueva.
 * La clave es temporal (al entrar tiene que crear la suya) y se muestra una sola vez: no se guarda en ningún lado.
 */
export async function darAcceso(personaId: string): Promise<Resultado> {
  const q = await soloAdmin("dar cuentas");
  if (!q.ok) return q;
  const { sb, uid, admin } = q;

  // Las fichas se leen con la sesión del administrador (con las reglas de la base); la clave secreta solo toca las cuentas.
  const { data: p } = await sb.from("personas").select("id, activo, user_id").eq("id", personaId).maybeSingle();
  if (!p) return { ok: false, error: "No encontré a esa persona." };
  if (!p.activo) return { ok: false, error: "Esa persona está desactivada. Actívala primero." };
  if (p.user_id === uid) return { ok: false, error: "Tu propia contraseña se cambia en «Cambiar contraseña»." };

  const clave = generar();
  const nueva = { password: clave, email_confirm: true, app_metadata: { clave_temporal: true } };

  if (p.user_id) {
    const { data: tablet } = await sb.from("tablets").select("id").eq("user_id", p.user_id).maybeSingle();
    if (tablet) return { ok: false, error: "Esa cuenta es de una tablet, no de una persona." };
    const { data, error } = await admin.auth.admin.updateUserById(p.user_id, nueva);
    if (error || !data.user?.email) { console.error("darAcceso: cambiar clave", error?.code); return { ok: false, error: NO_RESPONDE }; }
    return { ok: true, clave, correo: data.user.email };
  }

  const { data: c } = await sb.from("personas_contacto").select("correo").eq("persona_id", p.id).maybeSingle();
  const correo = (c?.correo as string | null | undefined)?.trim().toLowerCase();
  if (!correo) return { ok: false, error: "Falta su correo: escríbelo en su ficha y guarda." };

  let cuenta: string;
  const { data, error } = await admin.auth.admin.createUser({ email: correo, ...nueva });
  if (!error && data.user) cuenta = data.user.id;
  else if (error?.code === "email_exists") {
    // Alguien ya se había registrado con ese correo: se usa esa cuenta, si no es de otra persona de ASTRA.
    const vieja = await buscarCuenta(admin, correo);
    if (!vieja) return { ok: false, error: NO_RESPONDE };
    const { data: otra } = await sb.from("personas").select("nombre").eq("user_id", vieja).neq("id", p.id).maybeSingle();
    if (otra) return { ok: false, error: `Con ese correo ya entra ${otra.nombre}. Usa otro correo.` };
    const { error: e2 } = await admin.auth.admin.updateUserById(vieja, nueva);
    if (e2) { console.error("darAcceso: usar cuenta", e2.code); return { ok: false, error: NO_RESPONDE }; }
    cuenta = vieja;
  } else {
    console.error("darAcceso: crear cuenta", error?.code);
    return { ok: false, error: error?.code === "email_address_invalid" ? "Supabase no acepta ese correo. Revisa que esté bien escrito." : NO_RESPONDE };
  }

  // La base une sola la cuenta con la ficha al confirmarse el correo; esto lo asegura si ya estaba confirmado.
  await sb.from("personas").update({ user_id: cuenta }).eq("id", p.id).is("user_id", null);
  const { data: unida } = await sb.from("personas").select("user_id").eq("id", p.id).maybeSingle();
  if (unida?.user_id !== cuenta) return { ok: false, error: "La cuenta se creó, pero no se unió a su ficha. Prueba de nuevo." };
  return { ok: true, clave, correo };
}

async function buscarCuenta(admin: NonNullable<ReturnType<typeof createAdminClient>>, correo: string) {
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) return null;
    const u = data.users.find((x) => x.email?.toLowerCase() === correo);
    if (u) return u.id;
    if (data.users.length < 200) return null;
  }
  return null;
}

/** La persona ya creó su propia contraseña: su clave deja de ser temporal. Solo puede cambiar la marca de su propia cuenta. */
export async function claveLista(): Promise<{ ok: boolean }> {
  const sb = await createClient();
  const { data } = await sb.auth.getClaims();
  const uid = data?.claims?.sub, admin = createAdminClient();
  if (!uid || !admin) return { ok: false };
  const { error } = await admin.auth.admin.updateUserById(uid, { app_metadata: { clave_temporal: false } });
  return { ok: !error };
}

/** Crea la cuenta de una tablet de cuarto. Solo el administrador. La clave se muestra una vez. */
export async function crearTablet(ambiente: string, nombre: string): Promise<Resultado> {
  const q = await soloAdmin("crear tablets");
  if (!q.ok) return q;
  const { admin } = q;
  if (!/^[A-Z]$/.test(ambiente) || nombre.trim().length < 2) return { ok: false, error: "Falta el cuarto o el nombre." };

  const { count } = await admin.from("tablets").select("*", { count: "exact", head: true });
  const n = String((count ?? 0) + 1).padStart(2, "0");
  const correo = `tablet-${ambiente.toLowerCase()}${n}@tablets.astra.local`, clave = generar();
  const { data: u, error: e1 } = await admin.auth.admin.createUser({ email: correo, password: clave, email_confirm: true });
  if (e1 || !u.user) { console.error("crearTablet: cuenta", e1?.code); return { ok: false, error: "No se pudo crear la cuenta de la tablet. Prueba de nuevo." }; }
  const { data: p, error: e2 } = await admin.from("personas").insert({ user_id: u.user.id, codigo: `PER-T${n}`, nombre: `Tablet ${nombre.trim()}`, rol: "consulta", puede_autorizar: false }).select("id").single();
  if (e2 || !p) { console.error("crearTablet: ficha", e2?.code); await admin.auth.admin.deleteUser(u.user.id); return { ok: false, error: "No se pudo crear la ficha de la tablet. Prueba de nuevo." }; }
  const { error: e3 } = await admin.from("tablets").insert({ user_id: u.user.id, ambiente, nombre: nombre.trim(), activa: true });
  if (e3) {
    console.error("crearTablet: tablet", e3.code);
    await admin.from("personas").delete().eq("id", p.id); await admin.auth.admin.deleteUser(u.user.id);
    return { ok: false, error: "No se pudo registrar la tablet. Prueba de nuevo." };
  }
  return { ok: true, clave, correo };
}
