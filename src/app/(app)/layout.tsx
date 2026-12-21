import { Suspense } from "react";
import { Marco } from "@/components/app/Marco";
import { FondoEspacio } from "@/components/app/FondoEspacio";
import { CargaNave } from "@/components/app/CargaNave";
import "./app.css";

// El proxy ya pide sesión para todo lo de aquí. El marco carga los datos desde el navegador (con las reglas de la base).
export default function LayoutApp({ children }: { children: React.ReactNode }) {
  return (
    <>
    <FondoEspacio />
    <Suspense fallback={<div className="app-cargando" aria-busy="true"><CargaNave texto="Abriendo el inventario" /></div>}>
      <Marco>{children}</Marco>
    </Suspense>
    </>
  );
}
