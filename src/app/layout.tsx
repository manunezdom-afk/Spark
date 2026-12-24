import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";

import { ServiceWorkerUpdater } from "@/components/ServiceWorkerUpdater";

import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Spark — No memorizas: entrenas", template: "%s · Spark" },
  description:
    "Entrena lo que estudias con seis métodos de aprendizaje activo. Nova te pregunta, te corrige y te dice qué repasar.",
  manifest: "/manifest.json",
  applicationName: "Spark",
  appleWebApp: { capable: true, title: "Spark", statusBarStyle: "default" },
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    apple: "/icons/icon-192.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#FBF9F6",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className="h-full">
      <body className="bg-spark-radial min-h-full antialiased">
        {children}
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
