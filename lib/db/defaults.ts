import "server-only";
import { eq } from "drizzle-orm";
import { db } from "./index";
import { templateExercises, userProfiles, users, workoutTemplates } from "./schema";

const DEFAULT_TEMPLATES = [
  {
    name: "Push Day",
    workoutType: "push",
    exercises: ["Bench Press", "Incline Dumbbell Press", "Shoulder Press", "Lateral Raises", "Triceps Pushdown", "Overhead Triceps Extension"],
  },
  {
    name: "Pull Day",
    workoutType: "pull",
    exercises: ["Lat Pulldown", "Seated Cable Row", "Barbell Row", "Face Pulls", "Dumbbell Bicep Curls", "Hammer Curls"],
  },
  {
    name: "Leg Day",
    workoutType: "legs",
    exercises: ["Squats", "Leg Press", "Romanian Deadlift", "Leg Extensions", "Leg Curls", "Calf Raises"],
  },
] as const;

/**
 * Makes sure a DB row exists for a configured user. On first login this also
 * creates an empty profile and the default Push/Pull/Legs templates + weekly split.
 */
export async function ensureUser(username: string, displayName: string) {
  const [existing] = await db.select().from(users).where(eq(users.username, username));
  if (existing) return existing;

  return db.transaction(async (tx) => {
    const [user] = await tx
      .insert(users)
      .values({ username, displayName })
      .onConflictDoNothing()
      .returning();
    if (!user) {
      // Created concurrently by another request.
      const [row] = await tx.select().from(users).where(eq(users.username, username));
      return row;
    }

    const ids: number[] = [];
    for (const t of DEFAULT_TEMPLATES) {
      const [tpl] = await tx
        .insert(workoutTemplates)
        .values({ userId: user.id, name: t.name, workoutType: t.workoutType })
        .returning({ id: workoutTemplates.id });
      ids.push(tpl.id);
      await tx.insert(templateExercises).values(
        t.exercises.map((exerciseName, i) => ({
          templateId: tpl.id,
          exerciseName,
          displayOrder: i,
          targetSets: 3,
          targetReps: i < 2 ? "8-10" : "10-12",
        })),
      );
    }
    const [push, pull, legs] = ids;
    await tx.insert(userProfiles).values({
      userId: user.id,
      // Mon..Sun: Push, Pull, Legs, Push, Pull, Legs, Rest
      weeklySchedule: [push, pull, legs, push, pull, legs, null],
    });
    return user;
  });
}
