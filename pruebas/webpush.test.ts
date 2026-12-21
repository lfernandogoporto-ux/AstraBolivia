// @vitest-environment node
import { createDecipheriv, createECDH, createHmac, createPublicKey, randomBytes, verify } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { aB64, cifrar, crearLlaves, credencial, deB64, mandar } from "../supabase/functions/avisos/webpush";

/** Un celular de mentira: tiene sus llaves y descifra como lo haría Android o iPhone (RFC 8291), con otra librería. */
function celular(servicio = "https://fcm.googleapis.com/fcm/send/abc") {
  const e = createECDH("prime256v1"), pub = e.generateKeys(), auth = randomBytes(16);
  const hkdf = (sal: Buffer, ikm: Buffer, info: Buffer, n: number) => createHmac("sha256", createHmac("sha256", sal).update(ikm).digest()).update(Buffer.concat([info, Buffer.from([1])])).digest().subarray(0, n);
  return {
    datos: { endpoint: servicio, p256dh: pub.toString("base64url"), auth: auth.toString("base64url") },
    abrir(m: Uint8Array) {
      const b = Buffer.from(m), sal = b.subarray(0, 16), largo = b[20]!, suya = b.subarray(21, 21 + largo), resto = b.subarray(21 + largo);
      const base = hkdf(auth, e.computeSecret(suya), Buffer.concat([Buffer.from("WebPush: info\0"), pub, suya]), 32);
      const d = createDecipheriv("aes-128-gcm", hkdf(sal, base, Buffer.from("Content-Encoding: aes128gcm\0"), 16), hkdf(sal, base, Buffer.from("Content-Encoding: nonce\0"), 12));
      d.setAuthTag(resto.subarray(-16)); const t = Buffer.concat([d.update(resto.subarray(0, -16)), d.final()]);
      expect(t.at(-1)).toBe(2); return t.subarray(0, -1).toString("utf8");
    },
  };
}

describe("notificaciones con la app cerrada", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("el celular descifra justo lo que se mandó, con tildes y todo", async () => {
    const c = celular(), texto = JSON.stringify({ titulo: "Se agotó algo", texto: "Cartón 40×45 · mañana" });
    expect(c.abrir(await cifrar(texto, c.datos))).toBe(texto);
  });

  it("otro celular no puede leerlo, y cada envío sale distinto", async () => {
    const a = celular(), b = celular(), m = await cifrar("hola", a.datos);
    expect(() => b.abrir(m)).toThrow();
    expect(aB64(await cifrar("hola", a.datos))).not.toBe(aB64(m));
  });

  it("la credencial está bien firmada, dice para qué servicio es y se reutiliza (lo pide Apple)", async () => {
    const l = await crearLlaves(), apple = "https://web.push.apple.com/QGx", valor = await credencial(apple, l, "https://astra.test");
    const [, jwt, k] = valor.match(/^vapid t=([^,]+), k=(.+)$/)!, [h, p, f] = jwt!.split(".");
    expect(k).toBe(l.publica); expect(deB64(k!)).toHaveLength(65);
    const cuerpo = JSON.parse(Buffer.from(p!, "base64url").toString()) as { aud: string; sub: string; exp: number };
    expect(cuerpo).toMatchObject({ aud: "https://web.push.apple.com", sub: "https://astra.test" });
    expect(cuerpo.exp - Date.now() / 1000).toBeLessThanOrEqual(24 * 3600);
    const llave = createPublicKey({ key: { kty: "EC", crv: "P-256", x: l.privada.x, y: l.privada.y } as never, format: "jwk" });
    expect(verify("sha256", Buffer.from(`${h}.${p}`), { key: llave, dsaEncoding: "ieee-p1363" }, Buffer.from(f!, "base64url"))).toBe(true);
    expect(await credencial(apple + "otro", l, "https://astra.test")).toBe(valor);
    expect(await credencial("https://fcm.googleapis.com/x", l, "https://astra.test")).not.toBe(valor);
  });

  it.each([[201, true, false], [410, false, true], [404, false, true], [500, false, false]])("respuesta %i del servicio", async (estado, ok, murio) => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: estado })));
    expect(await mandar(celular().datos, {}, await crearLlaves(), "https://astra.test")).toEqual({ ok, murio, estado });
  });
});
