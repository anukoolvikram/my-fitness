import { CheckCircle2, Clock, Dumbbell, Flame, ListOrdered, Moon, Target } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { HabitsCard, type HabitView } from "@/components/dashboard/habits-card";
import { WaterCard } from "@/components/dashboard/water-card";
import { MACRO_COLORS, MacroIndicator } from "@/components/shared/macro-indicator";
import { Panel, PanelTitle } from "@/components/shared/panel";
import { ProgressBar } from "@/components/shared/progress-bar";
import { Button } from "@/components/ui/button";
import { StartWorkoutButton } from "@/components/workout/start-workout-button";
import { requireUser } from "@/lib/auth";
import {
  getDayNutrition,
  getManualHabits,
  getProfile,
  getSteps,
  getTodaysWorkout,
  getWater,
  HABITS,
} from "@/lib/data/dashboard";
import { formatDate, localHour } from "@/lib/utils/dates";
import { fmt, formatMinutes } from "@/lib/utils/format";

export const metadata: Metadata = { title: "Home" };

const MOTIVATION = [
  "Small steps every day add up to big results.",
  "Consistency beats intensity. Show up today.",
  "Fuel well, train hard, rest properly.",
  "You don't have to be extreme, just consistent.",
  "Progress, not perfection.",
  "The best workout is the one you actually do.",
  "Discipline is choosing what you want most over what you want now.",
];

function greeting(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default async function DashboardPage() {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  const [nutrition, water, steps, workout, manualHabits] = await Promise.all([
    getDayNutrition(user.id, user.today),
    getWater(user.id, user.today),
    getSteps(user.id, user.today),
    getTodaysWorkout(user.id, user.today, profile.weeklySchedule),
    getManualHabits(user.id, user.today),
  ]);

  const firstName = user.displayName.split(" ")[0];
  const initials = user.displayName
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const dayOfYear = Math.floor(new Date(`${user.today}T00:00:00Z`).getTime() / 86_400_000);
  const needsTargets = !profile.calorieTarget || !profile.proteinTarget;

  const calorieTarget = profile.calorieTarget;
  const remaining = calorieTarget !== null ? calorieTarget - nutrition.calories : null;

  const habitStatus: Record<string, { auto: boolean; detail?: string }> = {
    workout: {
      auto: !!workout.completedSession,
      detail: workout.isRestDay ? "Rest day — tick it if you trained anyway" : undefined,
    },
    protein: {
      auto: !!profile.proteinTarget && nutrition.protein >= profile.proteinTarget,
      detail: profile.proteinTarget ? `${fmt(nutrition.protein, 0)} / ${profile.proteinTarget} g` : undefined,
    },
    steps: {
      auto: !!profile.stepTarget && (steps ?? 0) >= profile.stepTarget,
      detail: profile.stepTarget ? `${(steps ?? 0).toLocaleString()} / ${profile.stepTarget.toLocaleString()} steps` : undefined,
    },
    water: {
      auto: !!profile.waterTarget && water.totalMl >= profile.waterTarget,
      detail: profile.waterTarget ? `${water.totalMl} / ${profile.waterTarget} ml` : undefined,
    },
  };
  const habits: HabitView[] = HABITS.map((h) => ({
    key: h.key,
    label: h.label,
    auto: habitStatus[h.key].auto,
    manual: manualHabits[h.key] ?? false,
    detail: habitStatus[h.key].detail,
  }));

  return (
    <div className="space-y-5">
      {/* Header */}
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{formatDate(user.today)}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight md:text-3xl">
            {greeting(localHour(user.timezone))}, {firstName}!
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{MOTIVATION[dayOfYear % MOTIVATION.length]}</p>
        </div>
        <Link
          href="/profile"
          aria-label="Profile"
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-semibold text-primary transition-colors hover:bg-primary/25"
        >
          {initials}
        </Link>
      </header>

      {needsTargets && (
        <Panel className="flex flex-col gap-4 border-primary/30 bg-primary/[0.06] sm:flex-row sm:items-center">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <Target className="size-5" />
          </div>
          <div className="flex-1">
            <p className="font-medium">Set your daily targets</p>
            <p className="text-sm text-muted-foreground">
              Add calorie, macro, water and step goals so your dashboard can track progress.
            </p>
          </div>
          <Button asChild>
            <Link href="/profile">Set targets</Link>
          </Button>
        </Panel>
      )}

      {/* Calories & macros */}
      <Panel>
        <PanelTitle
          icon={Flame}
          action={
            <Button asChild variant="ghost" size="sm" className="text-primary">
              <Link href="/diet">Log food</Link>
            </Button>
          }
        >
          Calories today
        </PanelTitle>
        <div className="grid grid-cols-3 gap-3 text-center sm:text-left">
          <div>
            <p className="text-2xl font-semibold tabular-nums md:text-3xl">{fmt(nutrition.calories, 0)}</p>
            <p className="text-xs text-muted-foreground">Consumed</p>
          </div>
          <div>
            <p className="text-2xl font-semibold text-muted-foreground tabular-nums md:text-3xl">{calorieTarget ?? "—"}</p>
            <p className="text-xs text-muted-foreground">Target</p>
          </div>
          <div>
            <p
              className={`text-2xl font-semibold tabular-nums md:text-3xl ${remaining !== null && remaining < 0 ? "text-carbs" : "text-primary"}`}
            >
              {remaining !== null ? fmt(Math.abs(remaining), 0) : "—"}
            </p>
            <p className="text-xs text-muted-foreground">{remaining !== null && remaining < 0 ? "Over" : "Remaining"}</p>
          </div>
        </div>
        <ProgressBar value={nutrition.calories} max={calorieTarget} className="mt-4 h-2.5" />
        <div className="mt-5 grid grid-cols-3 gap-4 border-t border-border pt-5">
          <MacroIndicator label="Protein" consumed={nutrition.protein} target={profile.proteinTarget} color={MACRO_COLORS.protein} />
          <MacroIndicator label="Carbs" consumed={nutrition.carbs} target={profile.carbTarget} color={MACRO_COLORS.carbs} />
          <MacroIndicator label="Fat" consumed={nutrition.fat} target={profile.fatTarget} color={MACRO_COLORS.fat} />
        </div>
      </Panel>

      <div className="grid gap-5 md:grid-cols-2">
        {/* Today's workout */}
        <Panel className="flex flex-col">
          <PanelTitle icon={Dumbbell}>Today&apos;s workout</PanelTitle>
          {workout.isRestDay && !workout.activeSession && !workout.completedSession ? (
            <div className="flex flex-1 flex-col">
              <div className="flex items-center gap-3">
                <div className="flex size-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                  <Moon className="size-5" />
                </div>
                <div>
                  <p className="text-xl font-semibold">Rest Day</p>
                  <p className="text-sm text-muted-foreground">Recover, stretch and hit your steps.</p>
                </div>
              </div>
              <div className="mt-auto flex gap-2 pt-5">
                <StartWorkoutButton templateId={null} label="Start custom workout" variant="secondary" className="flex-1" />
                <Button asChild variant="outline">
                  <Link href="/workout">Change plan</Link>
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-1 flex-col">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xl font-semibold">
                    {workout.activeSession?.workoutName ?? workout.completedSession?.workoutName ?? workout.template?.name}
                  </p>
                  {workout.template && (
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1.5">
                        <ListOrdered className="size-4" />
                        {workout.template.exerciseCount} exercises
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Clock className="size-4" />~{workout.estimatedMinutes} min
                      </span>
                    </div>
                  )}
                </div>
                {workout.completedSession ? (
                  <span className="flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-1 text-xs font-medium text-primary">
                    <CheckCircle2 className="size-3.5" /> Done
                  </span>
                ) : workout.activeSession ? (
                  <span className="rounded-full bg-carbs/15 px-2.5 py-1 text-xs font-medium text-carbs">In progress</span>
                ) : (
                  <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">Not started</span>
                )}
              </div>
              {workout.completedSession && (
                <p className="mt-3 text-sm text-muted-foreground">
                  Completed in {formatMinutes(workout.completedSession.durationSeconds ?? 0)}. Great work!
                </p>
              )}
              <div className="mt-auto pt-5">
                {workout.activeSession ? (
                  <StartWorkoutButton templateId={null} resume className="w-full" />
                ) : workout.completedSession ? (
                  <Button asChild variant="secondary" className="w-full">
                    <Link href="/workout/history">View workout</Link>
                  </Button>
                ) : (
                  <StartWorkoutButton templateId={workout.template?.id ?? null} className="h-10 w-full" />
                )}
              </div>
            </div>
          )}
        </Panel>

        <WaterCard totalMl={water.totalMl} targetMl={profile.waterTarget} lastAmount={water.logs.at(-1)?.amountMl ?? null} />
      </div>

      <HabitsCard habits={habits} steps={steps} stepTarget={profile.stepTarget} />
    </div>
  );
}
