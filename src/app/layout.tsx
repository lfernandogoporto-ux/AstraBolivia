import type { Metadata, Viewport } from "next";
import { Red_Hat_Text, Saira } from "next/font/google";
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

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${saira.variable} ${redHat.variable}`}>
      <body>{children}</body>
    </html>
  );
}
