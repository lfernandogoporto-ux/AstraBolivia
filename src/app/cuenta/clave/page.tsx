import type { Metadata } from "next";
import Image from "next/image";
import { FormClave } from "./FormClave";
import "./clave.css";

export const metadata: Metadata = { title: "Nueva contraseña | ASTRA Inventario" };

export default function Pagina() {
  return (
    <main className="clave">
      <div className="clave-caja">
        <Image src="/logo-astra.webp" alt="ASTRA" width={44} height={47} priority />
        <FormClave />
      </div>
    </main>
  );
}
