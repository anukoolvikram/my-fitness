import { Dumbbell, History, Moon, Plus, Timer } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Panel } from "@/components/shared/panel";
import { Button } from "@/components/ui/button";
import { StartWorkoutButton } from "@/components/workout/start-workout-button";
import { TemplateCard } from "@/components/workout/template-card";
import { WeeklySplit } from "@/components/workout/weekly-split";
import { requireUser } from "@/lib/auth";
import { getProfile, getTodaysWorkout } from "@/lib/data/dashboard";
import { getTemplates } from "@/lib/data/workout";
import { weekdayIndex } from "@/lib/utils/dates";

export const metadata: Metadata = { title: "Workout" };

export default async function WorkoutPage() {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  const [templates, today] = await Promise.all([
    getTemplates(user.id),
    getTodaysWorkout(user.id, user.today, profile.weeklySchedule),
  ]);
  const active = today.activeSession;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Workout"
        description="Plan your split, edit templates and log your sessions."
        action={
          <Button asChild variant="outline">
            <Link href="/workout/history">
              <History /> History & PRs
            </Link>
          </Button>
        }
      />

      {active ? (
        <Panel className="flex flex-col gap-4 border-carbs/40 sm:flex-row sm:items-center">
          <div className="flex size-11 items-center justify-center rounded-xl bg-carbs/15 text-carbs">
            <Timer className="size-5" />
          </div>
          <div className="flex-1">
            <p className="font-medium">{active.workoutName} is in progress</p>
            <p className="text-sm text-muted-foreground">Your sets are saved automatically. Pick up where you left off.</p>
          </div>
          <StartWorkoutButton templateId={null} resume />
        </Panel>
      ) : (
        <Panel className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex size-11 items-center justify-center rounded-xl bg-primary/15 text-primary">
            {today.isRestDay ? <Moon className="size-5" /> : <Dumbbell className="size-5" />}
          </div>
          <div className="flex-1">
            <p className="text-xs text-muted-foreground">Today</p>
            <p className="text-lg font-semibold">
              {today.isRestDay ? "Rest Day" : today.template?.name}
              {today.completedSession && <span className="ml-2 text-sm font-normal text-primary">✓ Completed</span>}
            </p>
          </div>
          <div className="flex gap-2">
            {!today.isRestDay && !today.completedSession && <StartWorkoutButton templateId={today.template!.id} />}
            <StartWorkoutButton templateId={null} label="Custom workout" variant="outline" />
          </div>
        </Panel>
      )}

      <WeeklySplit
        schedule={profile.weeklySchedule}
        templates={templates.map((t) => ({ id: t.id, name: t.name }))}
        todayIndex={weekdayIndex(user.today)}
      />

      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Templates</h2>
          <Button asChild size="sm" variant="secondary">
            <Link href="/workout/templates/new">
              <Plus /> New template
            </Link>
          </Button>
        </div>
        {templates.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {templates.map((t) => (
              <TemplateCard key={t.id} template={t} canStart={!active} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Dumbbell}
            title="No workout templates"
            description="Create a template with your exercises to start logging workouts."
            action={
              <Button asChild>
                <Link href="/workout/templates/new">Create template</Link>
              </Button>
            }
          />
        )}
      </div>
    </div>
  );
}
