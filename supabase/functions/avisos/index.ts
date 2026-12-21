// Manda las notificaciones de ASTRA a los celulares y computadoras, aunque la app esté cerrada.
// Solo la llama la base (privado.push_mandar) con su santo y seña; las llaves viven cifradas en la bóveda de Supabase.
import postgres from "npm:postgres@3.4.5";
import { crearLlaves, mandar, type Aparato, type Llaves } from "./webpush.ts";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 3, idle_timeout: 20 });
const SITIO = "https://astra-inventario.vercel.app";
interface Envio { personas: string[]; titulo: string; texto: string; url: string; etiqueta: string }

const secreto = async (nombre: string) => (await sql`select decrypted_secret as v from vault.decrypted_secrets where name = ${nombre}`)[0]?.v as string | undefined;
let llaves: Llaves | undefined;
async function misLlaves() {
  if (llaves) return llaves;
  // un candado: si llegan dos pedidos a la vez la primera vez, no se crean dos pares distintos
  llaves = await sql.begin(async (t) => {
    await t`select pg_advisory_xact_lock(4120261221)`;
    const [g] = await t`select decrypted_secret as v from vault.decrypted_secrets where name = 'push_llaves'`;
    if (g) return JSON.parse(g.v) as Llaves;
    const n = await crearLlaves();
    await t`select vault.create_secret(${JSON.stringify(n)}, 'push_llaves', 'Llaves con las que ASTRA firma sus notificaciones')`;
    await t`update privado.push_config set llave_publica = ${n.publica}`;
    return n;
  }) as Llaves;
  return llaves;
}

/** Compara sin dar pistas por el tiempo que tarda. */
const igual = (a: string, b: string) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response(null, { status: 405 });
  const sena = await secreto("push_gancho");
  if (!sena || !igual(req.headers.get("x-astra") ?? "", sena)) return new Response(null, { status: 401 });
  const l = await misLlaves();
  const { envios = [] } = (await req.json().catch(() => ({}))) as { envios?: Envio[] };
  let bien = 0; const muertos: string[] = [], fallas: number[] = [];
  for (const e of envios.slice(0, 500)) {
    const aparatos = await sql<(Aparato & { id: string })[]>`select id, endpoint, p256dh, auth from privado.push_aparatos where persona_id = any(${e.personas}::uuid[])`;
    const r = await Promise.all(aparatos.map((a) => mandar(a, { titulo: e.titulo, texto: e.texto, url: e.url, etiqueta: e.etiqueta }, l, SITIO).then((x) => ({ ...x, id: a.id }))));
    for (const x of r) if (x.ok) bien++; else if (x.murio) muertos.push(x.id); else fallas.push(x.estado);
  }
  if (muertos.length) await sql`delete from privado.push_aparatos where id = any(${muertos}::uuid[])`;
  if (fallas.length) console.error("avisos que no salieron, por estado:", fallas.join(","));
  return Response.json({ bien, quitados: muertos.length, fallas: fallas.length });
});
