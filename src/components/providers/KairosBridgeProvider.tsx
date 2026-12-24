"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export function KairosBridgeProvider() {
  const router = useRouter();

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let pending: ReturnType<typeof setTimeout> | undefined;

    async function sync() {
      const res = await fetch("/api/bridge/kairos/sync", { method: "POST" });
      if (!res.ok) return;
      const { created, updated } = (await res.json()) as { created: number; updated: number };
      if (!created && !updated) return;
      if (created) {
        toast.success(
          created === 1
            ? "Traje una materia nueva de Kairos"
            : `Traje ${created} materias nuevas de Kairos`,
        );
      }
      router.refresh();
    }

    async function setup() {
      // Un invitado no tiene Kairos: no hay nada que traer ni que escuchar.
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user || user.is_anonymous) return;
      await sync();

      // Kairos guarda cada pocos segundos mientras se escribe: se espera a que pare.
      channel = supabase
        .channel("kairos-bridge")
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "kairos_snapshots",
            filter: `user_id=eq.${user.id}`,
          },
          () => {
            clearTimeout(pending);
            pending = setTimeout(() => sync().catch(() => {}), 5000);
          },
        )
        .subscribe();
    }

    setup().catch(() => {});

    return () => {
      clearTimeout(pending);
      if (channel) supabase.removeChannel(channel);
    };
  }, [router]);

  return null;
}
