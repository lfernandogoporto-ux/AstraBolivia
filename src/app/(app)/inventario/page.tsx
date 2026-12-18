import { Suspense } from "react";
import { Inventario } from "@/components/app/Inventario";

export default function Pagina() {
  return <Suspense><Inventario /></Suspense>;
}
