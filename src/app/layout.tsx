import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { Red_Hat_Text, Saira } from "next/font/google";
import { PrenderPwa } from "@/components/PrenderPwa";
import "./globals.css";

const saira = Saira({
  variable: "--font-saira",
  subsets: ["latin"],
  axes: ["wdth"],
});

const redHat = Red_Hat_Text({
  variable: "--font-redhat",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ASTRA Inventario",
  description: "Inventario de ASTRA Bolivia: qué hay, dónde está y quién lo tiene.",
  applicationName: "ASTRA Inventario",
  appleWebApp: { capable: true, title: "ASTRA Inventario", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#0b1f4b",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// Cada página se arma al pedirla: así lleva el nonce de esa visita (una página guardada de antemano no lo tendría).
export default async function RootLayout({ children }: LayoutProps<"/">) {
  await connection();
  return (
    <html lang="es" className={`${saira.variable} ${redHat.variable}`}>
      <body>{children}<PrenderPwa /></body>
    </html>
  );
}
