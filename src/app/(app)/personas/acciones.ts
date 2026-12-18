"use server";

import { randomInt } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

type Resultado = { ok: true; clave: string; correo: string } | { ok: false; error: string };

const ALFABETO = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const generar = (n = 14) => Array.from({ length: n }, () => ALFABETO[randomInt(ALFABETO.length)]).join("");

/** Crea la cuenta de una tablet de cuarto. Solo el administrador. La clave se muestra una vez. */
export async function crearTablet(ambiente: string, nombre: string): Promise<Resultado> {
  const sb = await createClient();
  const { data } = await sb.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) return { ok: false, error: "Tu sesión se cerró. Vuelve a entrar." };
  const { data: yo } = await sb.from("personas").select("rol").eq("user_id", uid).maybeSingle();
  if (yo?.rol !== "admin") return { ok: false, error: "Solo el administrador puede crear tablets." };
  if (!/^[A-Z]$/.test(ambiente) || nombre.trim().length < 2) return { ok: false, error: "Falta el cuarto o el nombre." };

  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "Falta la clave secreta de Supabase en el servidor (SUPABASE_SECRET_KEY)." };

  const { count } = await admin.from("tablets").select("*", { count: "exact", head: true });
  const n = String((count ?? 0) + 1).padStart(2, "0");
  const correo = `tablet-${ambiente.toLowerCase()}${n}@tablets.astra.local`, clave = generar();
  const { data: u, error: e1 } = await admin.auth.admin.createUser({ email: correo, password: clave, email_confirm: true });
  if (e1 || !u.user) return { ok: false, error: e1?.message ?? "No se pudo crear la cuenta." };
  const { data: p, error: e2 } = await admin.from("personas").insert({ user_id: u.user.id, codigo: `PER-T${n}`, nombre: `Tablet ${nombre.trim()}`, rol: "consulta", puede_autorizar: false }).select("id").single();
  if (e2 || !p) { await admin.auth.admin.deleteUser(u.user.id); return { ok: false, error: e2?.message ?? "No se pudo crear la ficha." }; }
  const { error: e3 } = await admin.from("tablets").insert({ user_id: u.user.id, ambiente, nombre: nombre.trim(), activa: true });
  if (e3) { await admin.auth.admin.deleteUser(u.user.id); return { ok: false, error: e3.message }; }
  return { ok: true, clave, correo };
}
