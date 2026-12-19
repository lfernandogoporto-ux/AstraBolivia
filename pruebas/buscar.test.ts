import { describe, expect, it } from "vitest";
import { buscar, distancia } from "@/lib/buscar";

const COSAS = ["Tijera grande", "Tijera pequeña", "Pegamento en barra", "Super Glue", "Destornillador estrella", "Destornillador plano", "Osciloscopio de bolsillo", "Multímetro digital",
  "Cautín de 60 W", "Cinta métrica", "Flexómetro 5 m", "Llave inglesa", "Juego de llaves Allen", "Témpera blanca 250 ml", "Marcador para pizarra rojo", "Marcador para pizarra azul", "Impresora Bambu Lab H2S",
  "Telescopio refractor con trípode", "Vasos de precipitado", "Serrucho", "Extintor de auto", "Sillas blancas", "Hojas Blancas (oficio)", "Bolsa de clavos", "Caja de siliconas", "Lija para madera (pliego)", "Caja azul CJ-0011", "Caja roja CJ-0012"];
const ver = (q: string) => buscar(COSAS, q, (x) => [x]);
const primero = (q: string) => ver(q).lista[0];

describe("buscador que perdona errores", () => {
  it.each([
    ["tijeraz", "Tijera"], ["tigera", "Tijera"], ["tijera pequena", "Tijera pequeña"], ["pegameto", "Pegamento"], ["pegamneto", "Pegamento"], ["osiloscopio", "Osciloscopio"], ["oscilo", "Osciloscopio"],
    ["multimetro", "Multímetro"], ["multrimetro", "Multímetro"], ["kautin", "Cautín"], ["cauitn", "Cautín"], ["yave inglesa", "Llave inglesa"], ["llabes alen", "Juego de llaves Allen"], ["tenpera", "Témpera"],
    ["inpresora", "Impresora"], ["telezcopio", "Telescopio"], ["basos", "Vasos"], ["serucho", "Serrucho"], ["estintor", "Extintor"], ["ciyas", "Sillas"], ["multimetr0", "Multímetro"], ["ojas blancas", "Hojas Blancas"], ["clabo", "Bolsa de clavos"],
    ["superglue", "Super Glue"], ["silikona", "Caja de siliconas"], ["MARCADOR ROJO", "Marcador para pizarra rojo"], ["rojo marcador", "Marcador para pizarra rojo"],
  ])("«%s» encuentra %s", (q, esperado) => expect(primero(q)).toMatch(new RegExp(`^${esperado}`)));

  it.each([["desarmador", "Destornillador"], ["wincha", "Cinta métrica"], ["tester", "Multímetro"], ["plumon rojo", "Marcador para pizarra rojo"], ["soldador", "Cautín"], ["matafuego", "Extintor"]])(
    "con otro nombre: «%s» encuentra %s", (q, esperado) => expect(primero(q)).toMatch(new RegExp(`^${esperado}`)));

  it("encuentra códigos sin guion ni ceros, y no los confunde", () => {
    expect(ver("cj11").lista).toEqual(["Caja azul CJ-0011"]);
    expect(ver("CJ-0012").lista).toEqual(["Caja roja CJ-0012"]);
  });

  it("si está bien escrito no agrega cosas parecidas", () => {
    const r = ver("tijera");
    expect(r).toEqual({ lista: ["Tijera grande", "Tijera pequeña"], parecido: false });
  });

  it("avisa cuando muestra lo más parecido", () => expect(ver("pegameto").parecido).toBe(true));
  it("no inventa cuando no hay nada", () => expect(ver("xyzwq").lista).toEqual([]));
  it("sin texto devuelve todo en su orden", () => expect(ver("  ").lista).toEqual(COSAS));
  it("cuenta letras intercambiadas como un solo error", () => expect(distancia("cauitn", "cautin")).toBe(1));
});
