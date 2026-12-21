// Notificaciones web cifradas (RFC 8291 y 8292) con la criptografía del propio entorno, sin librerías.
// Sirve igual para Android (Chrome, Samsung, Firefox), iPhone (Safari) y computadoras: todos usan el mismo estándar.

export interface Aparato { endpoint: string; p256dh: string; auth: string }
export interface Llaves { publica: string; privada: JsonWebKey }

const utf8 = new TextEncoder();
export const aB64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const deB64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const unir = (...p: Uint8Array[]) => { const r = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of p) { r.set(x, i); i += x.length; } return r; };
const CURVA = { name: "ECDH", namedCurve: "P-256" }, FIRMA = { name: "ECDSA", namedCurve: "P-256" };

/** El par de llaves con el que ASTRA se identifica. Se crea una sola vez: si cambia, cada aparato tiene que activarse de nuevo. */
export async function crearLlaves(): Promise<Llaves> {
  const par = (await crypto.subtle.generateKey(FIRMA, true, ["sign", "verify"])) as CryptoKeyPair;
  return { publica: aB64(await crypto.subtle.exportKey("raw", par.publicKey)), privada: await crypto.subtle.exportKey("jwk", par.privateKey) };
}

async function derivar(clave: Uint8Array, sal: Uint8Array, info: Uint8Array, largo: number) {
  const k = await crypto.subtle.importKey("raw", clave as BufferSource, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: sal as BufferSource, info: info as BufferSource }, k, largo * 8));
}

/** Cifra el mensaje para un solo aparato: ni Google ni Apple pueden leerlo en el camino. */
export async function cifrar(texto: string, a: Aparato): Promise<Uint8Array> {
  const suya = deB64(a.p256dh), secreto = deB64(a.auth), sal = crypto.getRandomValues(new Uint8Array(16));
  const par = (await crypto.subtle.generateKey(CURVA, true, ["deriveBits"])) as CryptoKeyPair;
  const mia = new Uint8Array(await crypto.subtle.exportKey("raw", par.publicKey));
  const comun = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", suya, CURVA, false, []) }, par.privateKey, 256));
  const base = await derivar(comun, secreto, unir(utf8.encode("WebPush: info\0"), suya, mia), 32);
  const llave = await derivar(base, sal, utf8.encode("Content-Encoding: aes128gcm\0"), 16), nonce = await derivar(base, sal, utf8.encode("Content-Encoding: nonce\0"), 12);
  const aes = await crypto.subtle.importKey("raw", llave as BufferSource, "AES-GCM", false, ["encrypt"]);
  const cuerpo = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce as BufferSource }, aes, unir(utf8.encode(texto), new Uint8Array([2])) as BufferSource));
  return unir(sal, new Uint8Array([0, 0, 16, 0, mia.length]), mia, cuerpo); // 0x1000: tamaño del bloque
}

// Apple pide no renovar la credencial más de una vez por hora: se guarda y se reutiliza.
const credenciales = new Map<string, { valor: string; hasta: number }>();
export async function credencial(endpoint: string, l: Llaves, sitio: string) {
  const aud = new URL(endpoint).origin, ahora = Math.floor(Date.now() / 1000), g = credenciales.get(aud + l.publica);
  if (g && g.hasta > ahora + 3600) return g.valor;
  const exp = ahora + 12 * 3600;
  const parte = `${aB64(utf8.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })))}.${aB64(utf8.encode(JSON.stringify({ aud, exp, sub: sitio })))}`;
  const k = await crypto.subtle.importKey("jwk", l.privada, FIRMA, false, ["sign"]);
  const valor = `vapid t=${parte}.${aB64(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k, utf8.encode(parte)))}, k=${l.publica}`;
  credenciales.set(aud + l.publica, { valor, hasta: exp });
  return valor;
}

/** Manda y dice cómo fue. `murio`: ese aparato ya no existe (desinstaló la app o quitó el permiso). */
export async function mandar(a: Aparato, mensaje: unknown, l: Llaves, sitio: string): Promise<{ ok: boolean; murio: boolean; estado: number }> {
  try {
    const r = await fetch(a.endpoint, {
      method: "POST",
      headers: { Authorization: await credencial(a.endpoint, l, sitio), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "86400", Urgency: "high" },
      body: (await cifrar(JSON.stringify(mensaje), a)) as BodyInit,
      signal: AbortSignal.timeout(10000),
    });
    await r.body?.cancel();
    return { ok: r.ok, murio: r.status === 404 || r.status === 410, estado: r.status };
  } catch { return { ok: false, murio: false, estado: 0 }; }
}
