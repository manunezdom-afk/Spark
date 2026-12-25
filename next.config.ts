import type { NextConfig } from "next";
import withPWAInit from "@ducanh2912/next-pwa";

const withPWA = withPWAInit({
  dest: "public",
  disable: process.env.NODE_ENV === "development",
  register: true,
  // La portada no se guarda: la app instalada abre en Hoy.
  cacheStartUrl: false,
  dynamicStartUrl: false,
  // Recargar sola al volver la conexión borraría lo que se está escribiendo.
  reloadOnOnline: false,
  // Los íconos los pide el teléfono al instalar, no la app.
  publicExcludes: ["!icons/**/*"],
  workboxOptions: {
    skipWaiting: true,
    clientsClaim: true,
    // Solo se guardan los archivos de la app. Los datos de cada persona no: una
    // copia vieja mostraría progreso atrasado, o el de otra cuenta.
    runtimeCaching: [
      {
        urlPattern: ({ url }: { url: URL }) => url.pathname.startsWith("/api/"),
        handler: "NetworkOnly",
      },
      // Sin conexión no hay pantalla que mostrar: sale `app/~offline`.
      {
        urlPattern: ({ request }: { request: Request }) => request.mode === "navigate",
        handler: "NetworkOnly",
        options: { precacheFallback: { fallbackURL: "/~offline" } },
      },
    ],
    // El lector de PDF pesa más que toda la app y pocos lo usan: no se descarga
    // al instalarla. Al compilar avisa que lo dejó fuera; es a propósito.
    maximumFileSizeToCacheInBytes: 400_000,
  },
});

const nextConfig: NextConfig = {
  reactStrictMode: true,
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
};

export default withPWA(nextConfig);
