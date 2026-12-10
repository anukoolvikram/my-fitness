"use server";

import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { bodyMeasurements, progressPhotos, userProfiles, weightLogs } from "@/lib/db/schema";
import { ALLOWED_IMAGE_TYPES, deleteImage, MAX_IMAGE_BYTES, saveImage } from "@/lib/storage";
import { dateString, id, measurementSchema, weightLogSchema } from "@/lib/validations";
import { run, UserError } from "./helpers";

/** Keep the profile's "current weight" in sync with the latest log. */
async function syncCurrentWeight(userId: number) {
  const [latest] = await db
    .select({ weight: weightLogs.weight })
    .from(weightLogs)
    .where(eq(weightLogs.userId, userId))
    .orderBy(desc(weightLogs.loggedAt), desc(weightLogs.id))
    .limit(1);
  if (latest) {
    await db
      .insert(userProfiles)
      .values({ userId, currentWeight: latest.weight })
      .onConflictDoUpdate({ target: userProfiles.userId, set: { currentWeight: latest.weight } });
  }
}

/** One weight per day: logging again on the same date replaces it. */
export async function logWeight(input: { weight: number | string; date: string }) {
  return run(weightLogSchema, input, async (user, { weight, date }) => {
    const [existing] = await db
      .select({ id: weightLogs.id })
      .from(weightLogs)
      .where(and(eq(weightLogs.userId, user.id), eq(weightLogs.loggedAt, date)));
    if (existing) {
      await db.update(weightLogs).set({ weight: String(weight) }).where(eq(weightLogs.id, existing.id));
    } else {
      await db.insert(weightLogs).values({ userId: user.id, weight: String(weight), loggedAt: date });
    }
    await syncCurrentWeight(user.id);
    return { replaced: !!existing };
  });
}

export async function updateWeight(input: { id: number; weight: number | string; date: string }) {
  return run(weightLogSchema.extend({ id }), input, async (user, data) => {
    const [clash] = await db
      .select({ id: weightLogs.id })
      .from(weightLogs)
      .where(and(eq(weightLogs.userId, user.id), eq(weightLogs.loggedAt, data.date)));
    if (clash && clash.id !== data.id) throw new UserError("There's already an entry for that date");
    const res = await db
      .update(weightLogs)
      .set({ weight: String(data.weight), loggedAt: data.date })
      .where(and(eq(weightLogs.id, data.id), eq(weightLogs.userId, user.id)))
      .returning({ id: weightLogs.id });
    if (!res.length) throw new UserError("Entry not found");
    await syncCurrentWeight(user.id);
  });
}

export async function deleteWeight(input: { id: number }) {
  return run(z.object({ id }), input, async (user, { id: logId }) => {
    await db.delete(weightLogs).where(and(eq(weightLogs.id, logId), eq(weightLogs.userId, user.id)));
    await syncCurrentWeight(user.id);
  });
}

/** Saves all measurements for a date (blank fields are removed). */
export async function saveMeasurements(input: { date: string; values: Record<string, number | string | null> }) {
  return run(measurementSchema, input, async (user, { date, values }) => {
    await db.transaction(async (tx) => {
      for (const [type, value] of Object.entries(values)) {
        await tx
          .delete(bodyMeasurements)
          .where(
            and(
              eq(bodyMeasurements.userId, user.id),
              eq(bodyMeasurements.loggedAt, date),
              eq(bodyMeasurements.measurementType, type),
            ),
          );
        if (value !== null) {
          await tx
            .insert(bodyMeasurements)
            .values({ userId: user.id, measurementType: type, value: String(value), loggedAt: date });
        }
      }
    });
  });
}

export async function deleteMeasurementDay(input: { date: string }) {
  return run(z.object({ date: dateString }), input, async (user, { date }) => {
    await db
      .delete(bodyMeasurements)
      .where(and(eq(bodyMeasurements.userId, user.id), eq(bodyMeasurements.loggedAt, date)));
  });
}

export async function uploadPhoto(formData: FormData) {
  const file = formData.get("photo");
  return run(
    z.object({
      date: dateString,
      notes: z.string().trim().max(300).optional(),
      photo: z
        .instanceof(File, { message: "Choose a photo" })
        .refine((f) => f.size > 0, "Choose a photo")
        .refine((f) => f.size <= MAX_IMAGE_BYTES, "Photo must be 5 MB or smaller")
        .refine((f) => f.type in ALLOWED_IMAGE_TYPES, "Use a JPG, PNG, WebP or HEIC image"),
    }),
    { date: formData.get("date"), notes: formData.get("notes") || undefined, photo: file },
    async (user, data) => {
      const key = await saveImage(user.id, data.photo);
      await db.insert(progressPhotos).values({
        userId: user.id,
        imageUrl: key,
        notes: data.notes || null,
        takenOn: data.date,
      });
    },
  );
}

export async function deletePhoto(input: { id: number }) {
  return run(z.object({ id }), input, async (user, { id: photoId }) => {
    const [photo] = await db
      .delete(progressPhotos)
      .where(and(eq(progressPhotos.id, photoId), eq(progressPhotos.userId, user.id)))
      .returning();
    if (!photo) throw new UserError("Photo not found");
    await deleteImage(photo.imageUrl);
  });
}
