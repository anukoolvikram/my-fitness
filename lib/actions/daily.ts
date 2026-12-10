"use server";

import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { dailyActivity, dailyHabits, waterLogs } from "@/lib/db/schema";
import { habitSchema, stepsSchema, waterSchema } from "@/lib/validations";
import { run } from "./helpers";

/** Adds (or, with a negative amount, subtracts) water for today. */
export async function addWater(input: { amountMl: number }) {
  return run(waterSchema, input, async (user, { amountMl }) => {
    if (amountMl < 0) {
      // Never let the day's total go below zero.
      const logs = await db
        .select({ amountMl: waterLogs.amountMl })
        .from(waterLogs)
        .where(and(eq(waterLogs.userId, user.id), eq(waterLogs.logDate, user.today)));
      const total = logs.reduce((s, l) => s + l.amountMl, 0);
      amountMl = Math.max(amountMl, -total);
      if (amountMl === 0) return;
    }
    await db.insert(waterLogs).values({ userId: user.id, amountMl, logDate: user.today });
  });
}

/** Removes today's most recent water log. */
export async function undoWater() {
  return run(z.undefined(), undefined, async (user) => {
    const [last] = await db
      .select({ id: waterLogs.id })
      .from(waterLogs)
      .where(and(eq(waterLogs.userId, user.id), eq(waterLogs.logDate, user.today)))
      .orderBy(desc(waterLogs.loggedAt), desc(waterLogs.id))
      .limit(1);
    if (last) await db.delete(waterLogs).where(and(eq(waterLogs.id, last.id), eq(waterLogs.userId, user.id)));
  });
}

export async function setHabit(input: { habit: string; completed: boolean }) {
  return run(habitSchema, input, async (user, { habit, completed }) => {
    await db
      .insert(dailyHabits)
      .values({ userId: user.id, habitName: habit, completed, logDate: user.today })
      .onConflictDoUpdate({
        target: [dailyHabits.userId, dailyHabits.habitName, dailyHabits.logDate],
        set: { completed },
      });
  });
}

export async function setSteps(input: { steps: number }) {
  return run(stepsSchema, input, async (user, { steps }) => {
    await db
      .insert(dailyActivity)
      .values({ userId: user.id, steps, activityDate: user.today })
      .onConflictDoUpdate({
        target: [dailyActivity.userId, dailyActivity.activityDate],
        set: { steps },
      });
  });
}
