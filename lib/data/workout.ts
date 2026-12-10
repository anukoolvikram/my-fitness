import "server-only";
import { and, asc, desc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { templateExercises, workoutSessions, workoutSets, workoutTemplates } from "@/lib/db/schema";
import { num, numOrNull } from "@/lib/utils/format";

export async function getTemplates(userId: number) {
  const templates = await db
    .select()
    .from(workoutTemplates)
    .where(eq(workoutTemplates.userId, userId))
    .orderBy(asc(workoutTemplates.id));
  if (!templates.length) return [];
  const exercises = await db
    .select()
    .from(templateExercises)
    .where(inArray(templateExercises.templateId, templates.map((t) => t.id)))
    .orderBy(asc(templateExercises.displayOrder), asc(templateExercises.id));
  return templates.map((t) => ({
    id: t.id,
    name: t.name,
    workoutType: t.workoutType,
    exercises: exercises
      .filter((e) => e.templateId === t.id)
      .map((e) => ({ exerciseName: e.exerciseName, targetSets: e.targetSets, targetReps: e.targetReps })),
  }));
}
export type Template = Awaited<ReturnType<typeof getTemplates>>[number];

export async function getTemplate(userId: number, templateId: number) {
  const all = await getTemplates(userId);
  return all.find((t) => t.id === templateId) ?? null;
}

export type SessionSet = {
  id: number;
  setNumber: number;
  weight: number | null;
  reps: number | null;
  completed: boolean;
};
export type SessionExercise = {
  name: string;
  order: number;
  sets: SessionSet[];
  /** Sets from the last completed session that included this exercise. */
  previous: { weight: number | null; reps: number | null }[];
};

export async function getActiveSession(userId: number) {
  const [session] = await db
    .select()
    .from(workoutSessions)
    .where(and(eq(workoutSessions.userId, userId), isNull(workoutSessions.completedAt)))
    .orderBy(desc(workoutSessions.startedAt))
    .limit(1);
  if (!session) return null;

  const sets = await db
    .select()
    .from(workoutSets)
    .where(eq(workoutSets.sessionId, session.id))
    .orderBy(asc(workoutSets.exerciseOrder), asc(workoutSets.setNumber), asc(workoutSets.id));

  const exercises: SessionExercise[] = [];
  for (const s of sets) {
    let ex = exercises.find((e) => e.name === s.exerciseName);
    if (!ex) {
      ex = { name: s.exerciseName, order: s.exerciseOrder, sets: [], previous: [] };
      exercises.push(ex);
    }
    ex.sets.push({
      id: s.id,
      setNumber: s.setNumber,
      weight: numOrNull(s.weight),
      reps: s.reps,
      completed: s.completed,
    });
  }

  const previous = await getPreviousSets(userId, exercises.map((e) => e.name));
  for (const ex of exercises) ex.previous = previous.get(ex.name) ?? [];

  return {
    id: session.id,
    workoutName: session.workoutName,
    workoutType: session.workoutType,
    startedAt: session.startedAt.toISOString(),
    exercises,
  };
}
export type ActiveSession = NonNullable<Awaited<ReturnType<typeof getActiveSession>>>;

/** For each exercise name: the completed sets from the most recent finished session containing it. */
export async function getPreviousSets(userId: number, names: string[]) {
  const result = new Map<string, { weight: number | null; reps: number | null }[]>();
  if (!names.length) return result;
  const rows = await db
    .select({
      exerciseName: workoutSets.exerciseName,
      sessionId: workoutSets.sessionId,
      weight: workoutSets.weight,
      reps: workoutSets.reps,
      completedAt: workoutSessions.completedAt,
    })
    .from(workoutSets)
    .innerJoin(workoutSessions, eq(workoutSets.sessionId, workoutSessions.id))
    .where(
      and(
        eq(workoutSessions.userId, userId),
        isNotNull(workoutSessions.completedAt),
        eq(workoutSets.completed, true),
        inArray(workoutSets.exerciseName, names),
      ),
    )
    .orderBy(desc(workoutSessions.completedAt), asc(workoutSets.setNumber));

  const latestSession = new Map<string, number>();
  for (const r of rows) {
    if (!latestSession.has(r.exerciseName)) latestSession.set(r.exerciseName, r.sessionId);
    if (latestSession.get(r.exerciseName) !== r.sessionId) continue;
    const list = result.get(r.exerciseName) ?? [];
    list.push({ weight: numOrNull(r.weight), reps: r.reps });
    result.set(r.exerciseName, list);
  }
  return result;
}

export async function getHistory(userId: number, limit = 30) {
  const sessions = await db
    .select()
    .from(workoutSessions)
    .where(and(eq(workoutSessions.userId, userId), isNotNull(workoutSessions.completedAt)))
    .orderBy(desc(workoutSessions.sessionDate), desc(workoutSessions.startedAt))
    .limit(limit);
  if (!sessions.length) return [];

  const sets = await db
    .select()
    .from(workoutSets)
    .where(inArray(workoutSets.sessionId, sessions.map((s) => s.id)))
    .orderBy(asc(workoutSets.exerciseOrder), asc(workoutSets.setNumber));

  return sessions.map((s) => {
    const mine = sets.filter((x) => x.sessionId === s.id && x.completed);
    const exerciseNames = [...new Set(mine.map((x) => x.exerciseName))];
    return {
      id: s.id,
      workoutName: s.workoutName,
      workoutType: s.workoutType,
      date: s.sessionDate,
      durationSeconds: s.durationSeconds ?? 0,
      totalSets: mine.length,
      // Volume = Σ weight × reps over completed sets.
      volume: mine.reduce((v, x) => v + num(x.weight) * (x.reps ?? 0), 0),
      exercises: exerciseNames.map((name) => {
        const exSets = mine.filter((x) => x.exerciseName === name);
        return {
          name,
          sets: exSets.map((x) => ({ weight: numOrNull(x.weight), reps: x.reps })),
        };
      }),
    };
  });
}
export type HistoryItem = Awaited<ReturnType<typeof getHistory>>[number];

/** Personal records: heaviest completed set per exercise, plus best estimated 1RM (Epley). */
export async function getPersonalRecords(userId: number) {
  const rows = await db
    .select({
      exerciseName: workoutSets.exerciseName,
      weight: workoutSets.weight,
      reps: workoutSets.reps,
      date: workoutSessions.sessionDate,
    })
    .from(workoutSets)
    .innerJoin(workoutSessions, eq(workoutSets.sessionId, workoutSessions.id))
    .where(
      and(
        eq(workoutSessions.userId, userId),
        isNotNull(workoutSessions.completedAt),
        eq(workoutSets.completed, true),
        sql`${workoutSets.weight} > 0`,
        sql`${workoutSets.reps} > 0`,
      ),
    );

  const prs = new Map<string, { exercise: string; weight: number; reps: number; date: string; e1rm: number }>();
  for (const r of rows) {
    const weight = num(r.weight);
    const reps = r.reps ?? 0;
    const e1rm = reps === 1 ? weight : weight * (1 + reps / 30);
    const cur = prs.get(r.exerciseName);
    if (!cur || weight > cur.weight || (weight === cur.weight && reps > cur.reps)) {
      prs.set(r.exerciseName, { exercise: r.exerciseName, weight, reps, date: r.date, e1rm: Math.max(e1rm, cur?.e1rm ?? 0) });
    } else if (e1rm > cur.e1rm) {
      cur.e1rm = e1rm;
    }
  }
  return [...prs.values()].sort((a, b) => a.exercise.localeCompare(b.exercise));
}

/** All exercise names this user has used (for autocomplete). */
export async function getKnownExercises(userId: number) {
  const fromTemplates = await db
    .selectDistinct({ name: templateExercises.exerciseName })
    .from(templateExercises)
    .innerJoin(workoutTemplates, eq(templateExercises.templateId, workoutTemplates.id))
    .where(eq(workoutTemplates.userId, userId));
  const fromSets = await db
    .selectDistinct({ name: workoutSets.exerciseName })
    .from(workoutSets)
    .innerJoin(workoutSessions, eq(workoutSets.sessionId, workoutSessions.id))
    .where(eq(workoutSessions.userId, userId));
  return [...new Set([...fromTemplates, ...fromSets].map((r) => r.name))].sort();
}
