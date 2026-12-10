import { Activity, Flame } from "lucide-react";
import type { Metadata } from "next";
import { CaloriesChart, WorkoutsChart } from "@/components/progress/charts";
import { MeasurementsSection } from "@/components/progress/measurements-section";
import { PhotosSection } from "@/components/progress/photos-section";
import { WeightSection } from "@/components/progress/weight-section";
import { PageHeader } from "@/components/shared/page-header";
import { Panel, PanelTitle } from "@/components/shared/panel";
import { requireUser } from "@/lib/auth";
import { getProfile } from "@/lib/data/dashboard";
import { getAnalytics, getMeasurements, getPhotos, getWeightLogs } from "@/lib/data/progress";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { localDate } from "@/lib/utils/dates";
import { fmt } from "@/lib/utils/format";

export const metadata: Metadata = { title: "Progress" };

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
      {hint && <p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

export default async function ProgressPage() {
  const user = await requireUser();
  const [profile, weights, measurements, photos] = await Promise.all([
    getProfile(user.id),
    getWeightLogs(user.id),
    getMeasurements(user.id),
    getPhotos(user.id),
  ]);
  const [account] = await db.select({ createdAt: users.createdAt }).from(users).where(eq(users.id, user.id));
  const since = localDate(user.timezone, account.createdAt);
  const a = await getAnalytics(user.id, user.today, since, profile.weeklySchedule, weights);
  const kg = (n: number | null) => (n === null ? "—" : `${fmt(n)} kg`);

  return (
    <div className="space-y-5">
      <PageHeader title="Progress" description="Weight, measurements, photos and trends." />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Current weight" value={kg(a.current)} hint={profile.targetWeight ? `Goal ${profile.targetWeight} kg` : undefined} />
        <Stat label="Starting weight" value={kg(a.start)} hint={weights[0] ? `Since ${weights[0].date}` : undefined} />
        <Stat
          label="Total change"
          value={a.change === null ? "—" : `${a.change > 0 ? "+" : a.change < 0 ? "−" : ""}${fmt(Math.abs(a.change))} kg`}
        />
        <Stat label="7-day average" value={kg(a.weeklyAvg)} hint="Weigh-ins in the last 7 days" />
        <Stat
          label="Workout consistency"
          value={a.consistency.pct === null ? `${a.consistency.completed} workouts` : `${a.consistency.pct}%`}
          hint={`${a.consistency.completed} of ${a.consistency.planned} planned · last ${a.consistency.days < 28 ? `${a.consistency.days} days` : "4 weeks"}`}
        />
        <Stat label="Avg. daily calories" value={a.avgCalories === null ? "—" : `${fmt(a.avgCalories, 0)} kcal`} hint={`Last 7 days · ${a.loggedDays} logged day(s)`} />
        <Stat label="Avg. daily protein" value={a.avgProtein === null ? "—" : `${fmt(a.avgProtein, 0)} g`} hint={profile.proteinTarget ? `Target ${profile.proteinTarget} g` : "Last 7 days"} />
        <Stat label="Weigh-ins logged" value={String(weights.length)} />
      </div>

      <WeightSection logs={weights} today={user.today} target={profile.targetWeight} />

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel>
          <PanelTitle icon={Flame}>Daily calories · last 14 days</PanelTitle>
          <CaloriesChart data={a.nutritionSeries} target={profile.calorieTarget} />
        </Panel>
        <Panel>
          <PanelTitle icon={Activity}>Workouts per week</PanelTitle>
          <WorkoutsChart data={a.weeklyWorkouts} />
        </Panel>
      </div>

      <MeasurementsSection days={measurements} today={user.today} />
      <PhotosSection photos={photos} today={user.today} />
    </div>
  );
}
