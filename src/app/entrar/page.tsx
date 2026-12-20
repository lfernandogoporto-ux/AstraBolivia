import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { FondoEspacio } from "@/components/app/FondoEspacio";
import { Andes } from "@/components/landing/Cielo";
import { EscenaCohete } from "./EscenaCohete";
import { FormEntrar } from "./FormEntrar";
import "./entrar.css";

export const metadata: Metadata = { title: "Entrar | ASTRA Inventario" };

export default function Entrar() {
  return (
    <main className="entrar">
      <FondoEspacio fijo="oscuro" sinPlaneta />
      <Andes id="andes-entrar" />

      <section className="lado-escena" aria-label="ASTRA Bolivia">
        <Link href="/" className="en-marca" aria-label="Volver a la presentación de ASTRA Inventario">
          <Image src="/logo-astra.webp" alt="" width={44} height={47} priority />
          <span>
            ASTRA <b>Inventario</b>
          </span>
        </Link>
        <p className="en-lema">Qué hay, dónde está y quién lo tiene, en cada cuarto de la base.</p>
        <EscenaCohete />
      </section>

      <section className="lado-form">
        <Suspense fallback={null}>
          <FormEntrar />
        </Suspense>
      </section>
    </main>
  );
}
