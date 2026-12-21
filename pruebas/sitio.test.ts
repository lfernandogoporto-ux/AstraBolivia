import { describe, expect, it } from "vitest";
import { mensajeInvitacion, SITIO_PUBLICO, sitioParaCompartir } from "@/lib/sitio";

describe("mensaje para WhatsApp", () => {
  const m = (origen: string) => mensajeInvitacion({ nombre: " Carla Méndez", correo: "carla@correo.bo", clave: "Abc123", origen });

  it.each(["http://localhost:3000", "http://127.0.0.1:3000", "http://192.168.1.73:3000"])("invitando desde %s el link igual le abre a la otra persona", (o) => {
    expect(m(o)).toContain(`${SITIO_PUBLICO}/entrar`);
    expect(m(o)).not.toContain(o);
  });
  it("si algún día hay otra dirección, usa esa", () => { expect(sitioParaCompartir("https://inventario.astra.bo")).toBe("https://inventario.astra.bo"); });
  it("trae con qué entrar, cómo instalarla en los dos celulares y cómo prender los avisos", () => {
    for (const x of ["Hola Carla,", "carla@correo.bo", "Abc123", "Android", "Instalar", "iPhone", "Safari", "Agregar a inicio", "campana", "Activar"]) expect(m("https://x.bo")).toContain(x);
  });
});
