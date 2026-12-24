import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, LogOut } from "lucide-react";

import { getAiUsage, getUserContext } from "@/lib/spark/queries";
import { profileDraft, upcomingDates } from "@/lib/spark/user-context";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { daysUntil } from "@/lib/time/days";
import { formatDaysAhead } from "@/lib/time/relative";
import { getUserTimeZone } from "@/lib/time/user-zone";

import { DatesButton } from "@/components/account/DatesButton";
import { InstallApp } from "@/components/account/InstallApp";
import { ProfileForm } from "@/components/account/ProfileForm";
import { SignOutButton } from "@/components/account/SignOutButton";
import { UsageMeter } from "@/components/account/UsageMeter";
import { PageHeader } from "@/components/layout/PageHeader";
import { HowItWorks } from "@/components/onboarding/HowItWorks";
import { SetupSection } from "@/components/setup/SetupSection";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";
export const metadata = { title: "Cuenta" };

export default async function AccountPage() {
  const db = await getSupabaseServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/login");

  const [profile, usage, timeZone] = await Promise.all([
    getUserContext(db, user.id),
    getAiUsage(db, user),
    getUserTimeZone(),
  ]);
  const now = new Date();
  const dates = upcomingDates(profile?.active_projects ?? [], now, timeZone);

  return (
    <div className="mx-auto w-full max-w-5xl animate-fade-up px-4 py-6 md:p-12">
      <PageHeader title="Cuenta" description={user.is_anonymous ? "Estás como invitado." : user.email} />
      <div className="flex flex-col gap-10">
        {user.is_anonymous && (
          <section className="flex flex-col gap-4 rounded-3xl border border-spark/30 bg-spark-soft p-5 sm:flex-row sm:items-center sm:justify-between md:p-6">
            <div>
              <h2 className="text-[17px] font-semibold tracking-tight text-ink">Guarda tu progreso</h2>
              <p className="mt-1 max-w-lg text-[14px] leading-relaxed text-ink-secondary">
                Por ahora vive solo en este navegador. Con una cuenta, tus temas, notas y tarjetas
                te siguen a cualquier parte.
              </p>
            </div>
            <Button asChild variant="spark">
              <Link href="/login">Crear cuenta</Link>
            </Button>
          </section>
        )}

        <SetupSection title="Tu perfil" hint="Nova lo usa para elegir ejemplos que te sirvan.">
          <ProfileForm initial={profileDraft(profile)} />
        </SetupSection>

        <SetupSection
          title="Pruebas y entregas"
          hint="Con la fecha, Hoy cambia el plan a medida que se acerca. Las que tengas en Focus llegan solas."
        >
          <div className="flex flex-col gap-4">
            {dates.length > 0 && (
              <ul className="flex flex-col divide-y divide-black/[0.05] rounded-3xl border border-black/[0.06] bg-white/80 shadow-soft">
                {dates.map((date, i) => (
                  <li key={i} className="flex items-center justify-between gap-4 px-5 py-4">
                    <span className="min-w-0 truncate text-[15px] font-medium text-ink">
                      {date.name || "Prueba"}
                    </span>
                    <span className="shrink-0 text-[14px] text-ink-secondary">
                      {date.deadline
                        ? formatDaysAhead(daysUntil(new Date(`${date.deadline}T12:00:00Z`), now, timeZone))
                        : "sin fecha"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <DatesButton
              dates={dates}
              className="inline-flex h-11 items-center gap-2 self-start rounded-full border border-black/[0.10] bg-white px-5 text-[14px] font-semibold text-ink transition-colors hover:bg-black/[0.03]"
            >
              <CalendarDays className="h-4 w-4" strokeWidth={1.5} />
              {dates.length ? "Editar fechas" : "Agregar una fecha"}
            </DatesButton>
          </div>
        </SetupSection>

        <SetupSection title="Uso de hoy">
          <UsageMeter usage={usage} />
        </SetupSection>

        <SetupSection title="Cómo funciona Spark">
          <HowItWorks />
        </SetupSection>

        <InstallApp />

        <SignOutButton className="inline-flex h-11 items-center gap-2 self-start rounded-full px-4 text-[14px] font-semibold text-ink-secondary transition-colors hover:bg-black/[0.05] hover:text-ink">
          <LogOut className="h-4 w-4" strokeWidth={1.5} />
          Cerrar sesión
        </SignOutButton>
      </div>
    </div>
  );
}
