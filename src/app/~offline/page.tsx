import type { Metadata } from "next";

import { OfflineScreen } from "@/components/layout/ErrorScreen";

export const metadata: Metadata = { title: "Sin conexión" };

/** La guarda el service worker y la muestra cuando no hay internet. */
export default function OfflinePage() {
  return <OfflineScreen />;
}
