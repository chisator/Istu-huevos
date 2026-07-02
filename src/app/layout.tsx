import type { Metadata, Viewport } from "next";
import { Inter, Fraunces } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

const fraunces = Fraunces({
  variable: "--font-display",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "El Reparto - Gestión de Huevos",
  description: "Organiza tus pedidos de maples de huevos, entregas y cobros de forma eficiente.",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: "#3A2E22",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${inter.variable} ${fraunces.variable}`}>
      <body className="bg-[#F7F0E3] text-[#3A2E22] antialiased">
        {children}
      </body>
    </html>
  );
}
