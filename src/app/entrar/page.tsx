import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Estrellas } from "@/components/landing/Cielo";
import { PlanoEdificio } from "@/components/PlanoEdificio";
import { FormEntrar } from "./FormEntrar";
import "./entrar.css";

export const metadata: Metadata = { title: "Entrar | ASTRA Inventario" };

export default function Entrar() {
  return (
    <main className="entrar">
      <div className="entrar-cielo" aria-hidden="true">
        <Estrellas cantidad={160} semilla={13} />
      </div>

      <section className="lado-plano" aria-label="ASTRA Bolivia">
        <Link href="/" className="marca" aria-label="Volver a la presentación de ASTRA Inventario">
          <Image src="/logo-astra.webp" alt="" width={44} height={47} priority />
          <span>
            ASTRA <b>Inventario</b>
          </span>
        </Link>
        <PlanoEdificio />
        <p className="lema">Qué hay, dónde está y quién lo tiene, en cada cuarto de la base.</p>
      </section>

      <section className="lado-form">
        <Suspense fallback={null}>
          <FormEntrar />
        </Suspense>
      </section>
    </main>
  );
}
