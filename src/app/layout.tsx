import type { ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Toaster } from "sonner";

import { NavigationNudge } from "@/components/providers/NavigationNudge";
import { ServiceWorkerUpdater } from "@/components/ServiceWorkerUpdater";

import "./globals.css";

/** Se guarda con la app: no espera a otro servidor y funciona sin conexión. */
const sans = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: { default: "Spark — No memorizas: entrenas", template: "%s · Spark" },
  description:
    "Entrena lo que estudias: responde, resuelve y recuerda sin mirar. Nova te pregunta, te corrige y te dice qué repasar.",
  manifest: "/manifest.json",
  applicationName: "Spark",
  appleWebApp: { capable: true, title: "Spark", statusBarStyle: "default" },
  // Los íconos y la imagen al compartir son los archivos de esta carpeta.
  openGraph: { type: "website", siteName: "Spark", locale: "es" },
};

export const viewport: Viewport = {
  themeColor: "#FBF9F6",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={sans.variable}>
      <body className="bg-spark-radial min-h-dvh">
        {children}
        <NavigationNudge />
        <ServiceWorkerUpdater />
        <Toaster
          position="top-center"
          toastOptions={{
            classNames: {
              toast: "!rounded-2xl !border-black/[0.08] !font-sans !text-[14px] !shadow-lift",
            },
          }}
        />
      </body>
    </html>
  );
}
