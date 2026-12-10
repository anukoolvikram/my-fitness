"use server";

import { and, asc, eq, isNull, max, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { getPreviousSets } from "@/lib/data/workout";
import {
  templateExercises,
  userProfiles,
  workoutSessions,
  workoutSets,
  workoutTemplates,
} from "@/lib/db/schema";
import {
  exerciseNameSchema,
  id,
  scheduleSchema,
  setUpdateSchema,
  templateSchema,
  type TemplateInput,
} from "@/lib/validations";
import { run, UserError } from "./helpers";

// ---------------------------------------------------------------- ownership helpers

async function ownTemplate(userId: number, templateId: number) {
  const [t] = await db
    .select()
    .from(workoutTemplates)
    .where(and(eq(workoutTemplates.id, templateId), eq(workoutTemplates.userId, userId)));
  if (!t) throw new UserError("Workout template not found");
  return t;
}

async function ownActiveSession(userId: number, sessionId: number) {
  const [s] = await db
    .select()
    .from(workoutSessions)
    .where(and(eq(workoutSessions.id, sessionId), eq(workoutSessions.userId, userId)));
  if (!s) throw new UserError("Workout not found");
  if (s.completedAt) throw new UserError("This workout is already finished");
  return s;
}

async function ownSet(userId: number, setId: number) {
  const [row] = await db
    .select({ set: workoutSets, completedAt: workoutSessions.completedAt })
    .from(workoutSets)
    .innerJoin(workoutSessions, eq(workoutSets.sessionId, workoutSessions.id))
    .where(and(eq(workoutSets.id, setId), eq(workoutSessions.userId, userId)));
  if (!row) throw new UserError("Set not found");
  return row.set;
}

// ---------------------------------------------------------------- templates

export async function saveTemplate(input: { id?: number } & TemplateInput) {
  return run(
    templateSchema.extend({ id: id.optional() }),
    input,
    async (user, data) => {
      return db.transaction(async (tx) => {
        let templateId = data.id;
        if (templateId) {
          await ownTemplate(user.id, templateId);
          await tx
            .update(workoutTemplates)
            .set({ name: data.name, workoutType: data.workoutType })
            .where(and(eq(workoutTemplates.id, templateId), eq(workoutTemplates.userId, user.id)));
          await tx.delete(templateExercises).where(eq(templateExercises.templateId, templateId));
        } else {
          const [t] = await tx
            .insert(workoutTemplates)
            .values({ userId: user.id, name: data.name, workoutType: data.workoutType })
            .returning({ id: workoutTemplates.id });
          templateId = t.id;
        }
        if (data.exercises.length) {
          await tx.insert(templateExercises).values(
            data.exercises.map((e, i) => ({
              templateId: templateId!,
              exerciseName: e.exerciseName,
              displayOrder: i,
              targetSets: e.targetSets,
              targetReps: e.targetReps,
            })),
          );
        }
        return { id: templateId! };
      });
    },
  );
}

export async function deleteTemplate(input: { id: number }) {
  return run(z.object({ id }), input, async (user, { id: templateId }) => {
    await ownTemplate(user.id, templateId);
    await db.transaction(async (tx) => {
      await tx
        .delete(workoutTemplates)
        .where(and(eq(workoutTemplates.id, templateId), eq(workoutTemplates.userId, user.id)));
      // Turn any scheduled days using this template into rest days.
      const [profile] = await tx.select().from(userProfiles).where(eq(userProfiles.userId, user.id));
      if (profile?.weeklySchedule) {
        await tx
          .update(userProfiles)
          .set({ weeklySchedule: profile.weeklySchedule.map((d) => (d === templateId ? null : d)) })
          .where(eq(userProfiles.userId, user.id));
      }
    });
  });
}

export async function saveSchedule(input: { schedule: (number | null)[] }) {
  return run(scheduleSchema, input, async (user, { schedule }) => {
    for (const templateId of new Set(schedule.filter((d): d is number => d !== null))) {
      await ownTemplate(user.id, templateId);
    }
    await db
      .insert(userProfiles)
      .values({ userId: user.id, weeklySchedule: schedule })
      .onConflictDoUpdate({ target: userProfiles.userId, set: { weeklySchedule: schedule } });
  });
}

// ---------------------------------------------------------------- sessions

/** Starts a workout from a template (or an empty custom workout). Resumes an active one if present. */
export async function startWorkout(input: { templateId: number | null }) {
  return run(z.object({ templateId: id.nullable() }), input, async (user, { templateId }) => {
    const [active] = await db
      .select({ id: workoutSessions.id })
      .from(workoutSessions)
      .where(and(eq(workoutSessions.userId, user.id), isNull(workoutSessions.completedAt)))
      .limit(1);
    if (active) return { sessionId: active.id, resumed: true };

    return db.transaction(async (tx) => {
      let name = "Custom Workout";
      let type = "custom";
      let exercises: { exerciseName: string; targetSets: number }[] = [];
      if (templateId) {
        const t = await ownTemplate(user.id, templateId);
        name = t.name;
        type = t.workoutType;
        exercises = await tx
          .select({ exerciseName: templateExercises.exerciseName, targetSets: templateExercises.targetSets })
          .from(templateExercises)
          .where(eq(templateExercises.templateId, templateId))
          .orderBy(asc(templateExercises.displayOrder));
      }
      const [session] = await tx
        .insert(workoutSessions)
        .values({
          userId: user.id,
          templateId,
          workoutName: name,
          workoutType: type,
          sessionDate: user.today,
        })
        .returning({ id: workoutSessions.id });
      const sets = exercises.flatMap((e, order) =>
        Array.from({ length: e.targetSets }, (_, i) => ({
          sessionId: session.id,
          exerciseName: e.exerciseName,
          exerciseOrder: order,
          setNumber: i + 1,
        })),
      );
      if (sets.length) await tx.insert(workoutSets).values(sets);
      return { sessionId: session.id, resumed: false };
    });
  });
}

/** Autosaved on every change in the session screen. */
export async function updateSet(input: { id: number; weight: number | null | ""; reps: number | null | ""; completed: boolean }) {
  return run(
    setUpdateSchema,
    input,
    async (user, data) => {
      const set = await ownSet(user.id, data.id);
      await db
        .update(workoutSets)
        .set({ weight: data.weight === null ? null : String(data.weight), reps: data.reps, completed: data.completed })
        .where(eq(workoutSets.id, set.id));
    },
    { revalidate: false },
  );
}

export async function addSet(input: { sessionId: number; exerciseName: string }) {
  return run(
    z.object({ sessionId: id, exerciseName: exerciseNameSchema }),
    input,
    async (user, { sessionId, exerciseName }) => {
      await ownActiveSession(user.id, sessionId);
      const existing = await db
        .select()
        .from(workoutSets)
        .where(and(eq(workoutSets.sessionId, sessionId), eq(workoutSets.exerciseName, exerciseName)))
        .orderBy(asc(workoutSets.setNumber));
      const last = existing.at(-1);
      const [set] = await db
        .insert(workoutSets)
        .values({
          sessionId,
          exerciseName,
          exerciseOrder: last?.exerciseOrder ?? 0,
          setNumber: (last?.setNumber ?? 0) + 1,
          // Carry over the previous set's weight & reps as a starting point.
          weight: last?.weight ?? null,
          reps: last?.reps ?? null,
        })
        .returning();
      return { id: set.id, setNumber: set.setNumber, weight: set.weight === null ? null : Number(set.weight), reps: set.reps, completed: false };
    },
    { revalidate: false },
  );
}

export async function deleteSet(input: { id: number }) {
  return run(
    z.object({ id }),
    input,
    async (user, { id: setId }) => {
      const set = await ownSet(user.id, setId);
      await db.transaction(async (tx) => {
        await tx.delete(workoutSets).where(eq(workoutSets.id, set.id));
        // Renumber the remaining sets of this exercise.
        await tx
          .update(workoutSets)
          .set({ setNumber: sql`${workoutSets.setNumber} - 1` })
          .where(
            and(
              eq(workoutSets.sessionId, set.sessionId),
              eq(workoutSets.exerciseName, set.exerciseName),
              sql`${workoutSets.setNumber} > ${set.setNumber}`,
            ),
          );
      });
    },
    { revalidate: false },
  );
}

export async function addExercise(input: { sessionId: number; exerciseName: string }) {
  return run(
    z.object({ sessionId: id, exerciseName: exerciseNameSchema }),
    input,
    async (user, { sessionId, exerciseName }) => {
      await ownActiveSession(user.id, sessionId);
      const [dupe] = await db
        .select({ id: workoutSets.id })
        .from(workoutSets)
        .where(and(eq(workoutSets.sessionId, sessionId), eq(workoutSets.exerciseName, exerciseName)))
        .limit(1);
      if (dupe) throw new UserError(`${exerciseName} is already in this workout`);
      const [{ maxOrder }] = await db
        .select({ maxOrder: max(workoutSets.exerciseOrder) })
        .from(workoutSets)
        .where(eq(workoutSets.sessionId, sessionId));
      const order = (maxOrder ?? -1) + 1;
      const [set] = await db
        .insert(workoutSets)
        .values({ sessionId, exerciseName, exerciseOrder: order, setNumber: 1 })
        .returning();
      const previous = (await getPreviousSets(user.id, [exerciseName])).get(exerciseName) ?? [];
      return { order, previous, set: { id: set.id, setNumber: 1, weight: null, reps: null, completed: false } };
    },
    { revalidate: false },
  );
}

export async function removeExercise(input: { sessionId: number; exerciseName: string }) {
  return run(
    z.object({ sessionId: id, exerciseName: exerciseNameSchema }),
    input,
    async (user, { sessionId, exerciseName }) => {
      await ownActiveSession(user.id, sessionId);
      await db
        .delete(workoutSets)
        .where(and(eq(workoutSets.sessionId, sessionId), eq(workoutSets.exerciseName, exerciseName)));
    },
    { revalidate: false },
  );
}

/** Persists the exercise order after a move up/down in the UI. */
export async function reorderExercises(input: { sessionId: number; names: string[] }) {
  return run(
    z.object({ sessionId: id, names: z.array(exerciseNameSchema).max(50) }),
    input,
    async (user, { sessionId, names }) => {
      await ownActiveSession(user.id, sessionId);
      await db.transaction(async (tx) => {
        for (const [order, name] of names.entries()) {
          await tx
            .update(workoutSets)
            .set({ exerciseOrder: order })
            .where(and(eq(workoutSets.sessionId, sessionId), eq(workoutSets.exerciseName, name)));
        }
      });
    },
    { revalidate: false },
  );
}

export async function finishWorkout(input: { sessionId: number }) {
  return run(z.object({ sessionId: id }), input, async (user, { sessionId }) => {
    const session = await ownActiveSession(user.id, sessionId);
    const now = new Date();
    await db.transaction(async (tx) => {
      // Drop sets that were never filled in, to keep history clean.
      await tx
        .delete(workoutSets)
        .where(
          and(
            eq(workoutSets.sessionId, sessionId),
            eq(workoutSets.completed, false),
            isNull(workoutSets.reps),
            isNull(workoutSets.weight),
          ),
        );
      await tx
        .update(workoutSessions)
        .set({
          completedAt: now,
          durationSeconds: Math.round((now.getTime() - session.startedAt.getTime()) / 1000),
        })
        .where(eq(workoutSessions.id, sessionId));
    });
  });
}

export async function discardWorkout(input: { sessionId: number }) {
  return run(z.object({ sessionId: id }), input, async (user, { sessionId }) => {
    await ownActiveSession(user.id, sessionId);
    await db
      .delete(workoutSessions)
      .where(and(eq(workoutSessions.id, sessionId), eq(workoutSessions.userId, user.id)));
  });
}

export async function deleteSession(input: { id: number }) {
  return run(z.object({ id }), input, async (user, { id: sessionId }) => {
    const res = await db
      .delete(workoutSessions)
      .where(and(eq(workoutSessions.id, sessionId), eq(workoutSessions.userId, user.id)))
      .returning({ id: workoutSessions.id });
    if (!res.length) throw new UserError("Workout not found");
  });
}
