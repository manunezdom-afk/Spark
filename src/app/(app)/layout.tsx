import type { ReactNode } from "react";

import { AuthProvider } from "@/lib/auth/session";

import { MobileNav } from "@/components/layout/MobileNav";
import { MobileTopBar } from "@/components/layout/MobileTopBar";
import { PageHelp } from "@/components/layout/PageHelp";
import { Sidebar } from "@/components/layout/Sidebar";
import { NovaAskProvider } from "@/components/nova/NovaAskProvider";
import { WelcomeTour } from "@/components/onboarding/WelcomeTour";
import { KairosBridgeProvider } from "@/components/providers/KairosBridgeProvider";
import { TimeZoneSync } from "@/components/providers/TimeZoneSync";
import { TooltipProvider } from "@/components/ui/tooltip";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <TooltipProvider delayDuration={200} skipDelayDuration={300}>
        <NovaAskProvider>
          <TimeZoneSync />
          <KairosBridgeProvider />
          <div className="flex min-h-dvh bg-background">
            <Sidebar />
            {/* `clip` y no `hidden`: con `hidden`, este contenedor podía quedar
                desplazado por dentro y esconder lo de arriba para siempre. */}
            <main className="relative isolate flex min-w-0 flex-1 flex-col overflow-x-clip">
              <div aria-hidden className="spark-aurora" />
              <MobileTopBar />
              {children}
              <MobileNav />
            </main>
            <PageHelp />
          </div>
          <WelcomeTour />
        </NovaAskProvider>
      </TooltipProvider>
    </AuthProvider>
  );
}
