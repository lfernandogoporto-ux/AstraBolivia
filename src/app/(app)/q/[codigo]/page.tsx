import { Suspense } from "react";
import { Resolver } from "@/components/app/Resolver";

async function Buscar({ params }: { params: PageProps<"/q/[codigo]">["params"] }) {
  const { codigo } = await params;
  return <Resolver codigo={decodeURIComponent(codigo)} />;
}

export default function Pagina({ params }: PageProps<"/q/[codigo]">) {
  return <Suspense><Buscar params={params} /></Suspense>;
}
