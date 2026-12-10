"use server";

import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { userProfiles, users } from "@/lib/db/schema";
import { profileSchema, type ProfileInput } from "@/lib/validations";
import { run } from "./helpers";

const str = (n: number | null) => (n === null ? null : String(n));

export async function updateProfile(input: ProfileInput) {
  return run(profileSchema, input, async (user, data) => {
    const values = {
      age: data.age,
      gender: data.gender,
      heightCm: str(data.heightCm),
      currentWeight: str(data.currentWeight),
      targetWeight: str(data.targetWeight),
      calorieTarget: data.calorieTarget,
      proteinTarget: data.proteinTarget,
      carbTarget: data.carbTarget,
      fatTarget: data.fatTarget,
      waterTarget: data.waterTarget,
      stepTarget: data.stepTarget,
      updatedAt: new Date(),
    };
    await db.transaction(async (tx) => {
      await tx.update(users).set({ displayName: data.displayName }).where(eq(users.id, user.id));
      await tx
        .insert(userProfiles)
        .values({ userId: user.id, ...values })
        .onConflictDoUpdate({ target: userProfiles.userId, set: values });
    });
  });
}
