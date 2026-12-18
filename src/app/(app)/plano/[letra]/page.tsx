import { Suspense } from "react";
import { Cuarto } from "@/components/app/Cuarto";

// Los parámetros de la ruta se leen dentro de Suspense para que la navegación siga siendo instantánea.
async function Sala({ params }: { params: PageProps<"/plano/[letra]">["params"] }) {
  const { letra } = await params;
  return <Cuarto letra={letra.toUpperCase()} />;
}

export default function Pagina({ params }: PageProps<"/plano/[letra]">) {
  return <Suspense><Sala params={params} /></Suspense>;
}
