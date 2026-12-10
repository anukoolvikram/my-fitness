import "server-only";
import { and, asc, desc, eq, gte, isNotNull, lte, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { bodyMeasurements, foodEntries, progressPhotos, weightLogs, workoutSessions } from "@/lib/db/schema";
import { addDays, daysBetween, weekdayIndex } from "@/lib/utils/dates";
import { num } from "@/lib/utils/format";

export async function getWeightLogs(userId: number) {
  const rows = await db
    .select()
    .from(weightLogs)
    .where(eq(weightLogs.userId, userId))
    .orderBy(asc(weightLogs.loggedAt), asc(weightLogs.id));
  return rows.map((r) => ({ id: r.id, date: r.loggedAt, weight: num(r.weight) }));
}
export type WeightLog = Awaited<ReturnType<typeof getWeightLogs>>[number];

export async function getMeasurements(userId: number) {
  const rows = await db
    .select()
    .from(bodyMeasurements)
    .where(eq(bodyMeasurements.userId, userId))
    .orderBy(desc(bodyMeasurements.loggedAt), asc(bodyMeasurements.measurementType));
  // Group into one row per date.
  const byDate = new Map<string, { date: string; values: Record<string, { id: number; value: number }> }>();
  for (const r of rows) {
    const entry = byDate.get(r.loggedAt) ?? { date: r.loggedAt, values: {} };
    entry.values[r.measurementType] = { id: r.id, value: num(r.value) };
    byDate.set(r.loggedAt, entry);
  }
  return [...byDate.values()];
}
export type MeasurementDay = Awaited<ReturnType<typeof getMeasurements>>[number];

export async function getPhotos(userId: number) {
  const rows = await db
    .select({ id: progressPhotos.id, notes: progressPhotos.notes, takenOn: progressPhotos.takenOn })
    .from(progressPhotos)
    .where(eq(progressPhotos.userId, userId))
    .orderBy(desc(progressPhotos.takenOn), desc(progressPhotos.id));
  return rows;
}

/** `since` = the user's first day (account creation, local date); days before it aren't counted as missed. */
export async function getAnalytics(
  userId: number,
  today: string,
  since: string,
  schedule: (number | null)[],
  weights: WeightLog[],
) {
  // --- Weight
  const current = weights.at(-1)?.weight ?? null;
  const start = weights[0]?.weight ?? null;
  const weekAgo = addDays(today, -6);
  const lastWeek = weights.filter((w) => w.date >= weekAgo && w.date <= today);
  const weeklyAvg = lastWeek.length ? lastWeek.reduce((s, w) => s + w.weight, 0) / lastWeek.length : null;

  // --- Nutrition: last 14 days, averaged over days that have entries
  const from14 = addDays(today, -13);
  const daily = await db
    .select({
      date: foodEntries.entryDate,
      calories: sql<string>`sum(${foodEntries.calories})`,
      protein: sql<string>`sum(${foodEntries.protein})`,
    })
    .from(foodEntries)
    .where(and(eq(foodEntries.userId, userId), gte(foodEntries.entryDate, from14), lte(foodEntries.entryDate, today)))
    .groupBy(foodEntries.entryDate);
  const byDay = new Map(daily.map((d) => [d.date, { calories: num(d.calories), protein: num(d.protein) }]));
  const nutritionSeries = Array.from({ length: 14 }, (_, i) => {
    const date = addDays(from14, i);
    return { date, calories: Math.round(byDay.get(date)?.calories ?? 0), protein: Math.round(byDay.get(date)?.protein ?? 0) };
  });
  const last7 = nutritionSeries.slice(7).filter((d) => d.calories > 0);
  const avgCalories = last7.length ? last7.reduce((s, d) => s + d.calories, 0) / last7.length : null;
  const avgProtein = last7.length ? last7.reduce((s, d) => s + d.protein, 0) / last7.length : null;

  // --- Workout consistency: last 4 weeks (28 days ending today)
  const from28 = addDays(today, -27) > since ? addDays(today, -27) : since;
  const windowDays = daysBetween(from28, today) + 1;
  const sessions = await db
    .select({ date: workoutSessions.sessionDate })
    .from(workoutSessions)
    .where(
      and(
        eq(workoutSessions.userId, userId),
        isNotNull(workoutSessions.completedAt),
        gte(workoutSessions.sessionDate, addDays(today, -55)),
        lte(workoutSessions.sessionDate, today),
      ),
    );
  const workoutDays = new Set(sessions.filter((s) => s.date >= from28).map((s) => s.date));
  let planned = 0;
  for (let i = 0; i < windowDays; i++) if (schedule[weekdayIndex(addDays(from28, i))] != null) planned++;
  const completed = workoutDays.size;

  // Workouts per week, last 8 weeks (weeks end today)
  const weeklyWorkouts = Array.from({ length: 8 }, (_, i) => {
    const end = addDays(today, -7 * (7 - i));
    const begin = addDays(end, -6);
    return {
      week: begin,
      workouts: new Set(sessions.filter((s) => s.date >= begin && s.date <= end).map((s) => s.date)).size,
    };
  });

  return {
    current,
    start,
    change: current !== null && start !== null ? current - start : null,
    weeklyAvg,
    avgCalories,
    avgProtein,
    loggedDays: last7.length,
    consistency: { completed, planned, days: windowDays, pct: planned ? Math.min(100, Math.round((completed / planned) * 100)) : null },
    nutritionSeries,
    weeklyWorkouts,
  };
}
