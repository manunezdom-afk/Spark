import Link from "next/link";
import { redirect } from "next/navigation";
import { TrendingUp } from "lucide-react";

import { getTopicOptions } from "@/lib/spark/topic-options";
import { getStudyRhythm } from "@/lib/spark/weekly-stats";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { getUserTimeZone } from "@/lib/time/user-zone";

import { WeekStrip } from "@/components/dashboard/WeekStrip";
import { EmptyState } from "@/components/layout/EmptyState";
import { ProgressHeader } from "@/components/layout/ProgressHeader";
import { ActivityHeatmap } from "@/components/progress/ActivityHeatmap";
import { MasteryLadder } from "@/components/progress/MasteryLadder";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";
export const metadata = { title: "Progreso" };

export default async function MapPage() {
  const db = await getSupabaseServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/login");

  const timeZone = await getUserTimeZone();
  const [options, rhythm] = await Promise.all([
    getTopicOptions(db, user.id),
    getStudyRhythm(db, user.id, timeZone),
  ]);

  return (
    <div className="mx-auto w-full max-w-5xl animate-fade-up px-4 py-6 md:p-12">
      <ProgressHeader description="Tus temas suben de escalón cada vez que los entrenas." />
      {options.some((o) => o.level.sessions > 0) ? (
        <div className="flex flex-col gap-10">
          <MasteryLadder options={options} />
          <WeekStrip rhythm={rhythm} />
          <section className="rounded-3xl border border-black/[0.06] bg-white/80 p-5 shadow-soft md:p-7">
            <h2 className="mb-4 text-[17px] font-semibold tracking-tight text-ink">
              Tus últimas 12 semanas
            </h2>
            <ActivityHeatmap days={rhythm.heatmap} />
          </section>
        </div>
      ) : (
        <EmptyState
          Icon={TrendingUp}
          title="Tu mapa empieza con la primera sesión"
          description="Cada tema sube de «Empezando» a «Dominado» según cómo respondas, no según cuánto leas."
          action={
            <Button asChild variant="spark" size="lg">
              <Link href="/sessions/new">Entrenar ahora</Link>
            </Button>
          }
        />
      )}
    </div>
  );
}
