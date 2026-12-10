import "server-only";
import { and, asc, count, desc, eq, isNull, sql, sum } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  dailyActivity,
  dailyHabits,
  foodEntries,
  templateExercises,
  userProfiles,
  waterLogs,
  workoutSessions,
  workoutTemplates,
} from "@/lib/db/schema";
import { weekdayIndex } from "@/lib/utils/dates";
import { num, numOrNull } from "@/lib/utils/format";

export type Profile = Awaited<ReturnType<typeof getProfile>>;

export async function getProfile(userId: number) {
  const [p] = await db.select().from(userProfiles).where(eq(userProfiles.userId, userId));
  return {
    age: p?.age ?? null,
    gender: p?.gender ?? null,
    heightCm: numOrNull(p?.heightCm),
    currentWeight: numOrNull(p?.currentWeight),
    targetWeight: numOrNull(p?.targetWeight),
    calorieTarget: p?.calorieTarget ?? null,
    proteinTarget: p?.proteinTarget ?? null,
    carbTarget: p?.carbTarget ?? null,
    fatTarget: p?.fatTarget ?? null,
    waterTarget: p?.waterTarget ?? null,
    stepTarget: p?.stepTarget ?? null,
    weeklySchedule: (p?.weeklySchedule ?? [null, null, null, null, null, null, null]) as (number | null)[],
  };
}

export async function getDayNutrition(userId: number, date: string) {
  const [row] = await db
    .select({
      calories: sum(foodEntries.calories),
      protein: sum(foodEntries.protein),
      carbs: sum(foodEntries.carbs),
      fat: sum(foodEntries.fat),
      entries: count(),
    })
    .from(foodEntries)
    .where(and(eq(foodEntries.userId, userId), eq(foodEntries.entryDate, date)));
  return {
    calories: num(row?.calories),
    protein: num(row?.protein),
    carbs: num(row?.carbs),
    fat: num(row?.fat),
    entries: row?.entries ?? 0,
  };
}

export async function getWater(userId: number, date: string) {
  const logs = await db
    .select({ id: waterLogs.id, amountMl: waterLogs.amountMl, loggedAt: waterLogs.loggedAt })
    .from(waterLogs)
    .where(and(eq(waterLogs.userId, userId), eq(waterLogs.logDate, date)))
    .orderBy(asc(waterLogs.loggedAt));
  return { totalMl: Math.max(0, logs.reduce((s, l) => s + l.amountMl, 0)), logs };
}

export async function getSteps(userId: number, date: string) {
  const [row] = await db
    .select({ steps: dailyActivity.steps })
    .from(dailyActivity)
    .where(and(eq(dailyActivity.userId, userId), eq(dailyActivity.activityDate, date)));
  return row?.steps ?? null;
}

/** Which template is scheduled for `date`, and whether it's been done. */
export async function getTodaysWorkout(userId: number, date: string, schedule: (number | null)[]) {
  const templateId = schedule[weekdayIndex(date)] ?? null;

  const sessions = await db
    .select({
      id: workoutSessions.id,
      workoutName: workoutSessions.workoutName,
      completedAt: workoutSessions.completedAt,
      durationSeconds: workoutSessions.durationSeconds,
    })
    .from(workoutSessions)
    .where(and(eq(workoutSessions.userId, userId), eq(workoutSessions.sessionDate, date)))
    .orderBy(desc(workoutSessions.startedAt));

  const [active] = await db
    .select({ id: workoutSessions.id, workoutName: workoutSessions.workoutName })
    .from(workoutSessions)
    .where(and(eq(workoutSessions.userId, userId), isNull(workoutSessions.completedAt)))
    .limit(1);

  const completed = sessions.find((s) => s.completedAt);

  let template: { id: number; name: string; workoutType: string; exerciseCount: number; totalSets: number } | null = null;
  if (templateId) {
    const [t] = await db
      .select({
        id: workoutTemplates.id,
        name: workoutTemplates.name,
        workoutType: workoutTemplates.workoutType,
        exerciseCount: count(templateExercises.id),
        totalSets: sql<number>`coalesce(sum(${templateExercises.targetSets}), 0)::int`,
      })
      .from(workoutTemplates)
      .leftJoin(templateExercises, eq(templateExercises.templateId, workoutTemplates.id))
      .where(and(eq(workoutTemplates.id, templateId), eq(workoutTemplates.userId, userId)))
      .groupBy(workoutTemplates.id);
    template = t ?? null;
  }

  return {
    template,
    isRestDay: !template,
    // ~2.5 minutes per working set including rest, plus 5 minutes of warm-up.
    estimatedMinutes: template ? Math.round(template.totalSets * 2.5 + 5) : 0,
    completedSession: completed ?? null,
    activeSession: active ?? null,
  };
}

export const HABITS = [
  { key: "workout", label: "Complete workout" },
  { key: "protein", label: "Hit protein target" },
  { key: "steps", label: "Reach daily step target" },
  { key: "water", label: "Drink enough water" },
] as const;
export type HabitKey = (typeof HABITS)[number]["key"];

export async function getManualHabits(userId: number, date: string) {
  const rows = await db
    .select({ habitName: dailyHabits.habitName, completed: dailyHabits.completed })
    .from(dailyHabits)
    .where(and(eq(dailyHabits.userId, userId), eq(dailyHabits.logDate, date)));
  return Object.fromEntries(rows.map((r) => [r.habitName, r.completed])) as Partial<Record<HabitKey, boolean>>;
}
