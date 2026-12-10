"use server";

import { and, eq, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { getFrequentFoods, searchFoodsFor, toFood, visibleTo } from "@/lib/data/diet";
import { foodEntries, foods, savedMealItems, savedMeals, type EntrySource } from "@/lib/db/schema";
import { scaleFood, unitLabel } from "@/lib/utils/nutrition";
import {
  dateString,
  foodSchema,
  id,
  logFoodSchema,
  mealType,
  quickAddSchema,
  savedMealSchema,
  updateEntrySchema,
  type FoodInput,
} from "@/lib/validations";
import { run, UserError } from "./helpers";

const s = (n: number) => String(Math.round(n * 100) / 100);

// ---------------------------------------------------------------- search (read-only)

export async function searchFoods(input: { query: string }) {
  return run(
    z.object({ query: z.string().max(80) }),
    input,
    async (user, { query }) =>
      query.trim() ? searchFoodsFor(user.id, query) : getFrequentFoods(user.id, user.today),
    { revalidate: false },
  );
}

// ---------------------------------------------------------------- diary entries

export async function logFood(input: z.input<typeof logFoodSchema>) {
  return run(logFoodSchema, input, async (user, data) => {
    const [row] = await db.select().from(foods).where(and(eq(foods.id, data.foodId), visibleTo(user.id)));
    if (!row) throw new UserError("Food not found");
    const food = toFood(row);
    // Always recompute from the database values; only use client numbers for explicit corrections.
    const macros = data.override ?? scaleFood(food, data.quantity, data.unitMode);
    const source: EntrySource = data.override ? "edited" : food.isMine ? "custom" : "database";
    await db.insert(foodEntries).values({
      userId: user.id,
      foodId: food.id,
      foodName: food.name,
      mealType: data.mealType,
      servingQuantity: s(data.quantity),
      servingUnit: unitLabel(food, data.unitMode),
      calories: s(macros.calories),
      protein: s(macros.protein),
      carbs: s(macros.carbs),
      fat: s(macros.fat),
      source,
      entryDate: data.date,
    });
  });
}

/** Log something without a food in the database (optionally saving it as a custom food). */
export async function quickAddFood(input: z.input<typeof quickAddSchema>) {
  return run(quickAddSchema, input, async (user, data) => {
    let foodId: number | null = null;
    if (data.saveAsFood) {
      const [f] = await db
        .insert(foods)
        .values({
          userId: user.id,
          name: data.name,
          servingSize: s(data.quantity),
          servingUnit: data.unit,
          calories: s(data.calories),
          protein: s(data.protein),
          carbs: s(data.carbs),
          fat: s(data.fat),
          source: "custom",
        })
        .returning({ id: foods.id });
      foodId = f.id;
    }
    await db.insert(foodEntries).values({
      userId: user.id,
      foodId,
      foodName: data.name,
      mealType: data.mealType,
      servingQuantity: s(data.quantity),
      servingUnit: data.unit,
      calories: s(data.calories),
      protein: s(data.protein),
      carbs: s(data.carbs),
      fat: s(data.fat),
      source: "manual",
      entryDate: data.date,
    });
  });
}

export async function updateEntry(input: z.input<typeof updateEntrySchema>) {
  return run(updateEntrySchema, input, async (user, data) => {
    const [entry] = await db
      .select()
      .from(foodEntries)
      .where(and(eq(foodEntries.id, data.id), eq(foodEntries.userId, user.id)));
    if (!entry) throw new UserError("Entry not found");

    let values = { calories: data.calories, protein: data.protein, carbs: data.carbs, fat: data.fat };
    let source = entry.source;
    if (data.manual) {
      source = "edited";
    } else {
      // Quantity-only change: scale the stored snapshot proportionally.
      const oldQty = Number(entry.servingQuantity);
      const f = oldQty > 0 ? data.quantity / oldQty : 1;
      values = {
        calories: Number(entry.calories) * f,
        protein: Number(entry.protein) * f,
        carbs: Number(entry.carbs) * f,
        fat: Number(entry.fat) * f,
      };
    }
    await db
      .update(foodEntries)
      .set({
        servingQuantity: s(data.quantity),
        mealType: data.mealType,
        calories: s(values.calories),
        protein: s(values.protein),
        carbs: s(values.carbs),
        fat: s(values.fat),
        source,
      })
      .where(and(eq(foodEntries.id, entry.id), eq(foodEntries.userId, user.id)));
  });
}

export async function deleteEntry(input: { id: number }) {
  return run(z.object({ id }), input, async (user, { id: entryId }) => {
    await db.delete(foodEntries).where(and(eq(foodEntries.id, entryId), eq(foodEntries.userId, user.id)));
  });
}

/** Copies entries from another day's meal into this day (e.g. "same breakfast as yesterday"). */
export async function copyMeal(input: { fromDate: string; toDate: string; mealType: string }) {
  return run(
    z.object({ fromDate: dateString, toDate: dateString, mealType }),
    input,
    async (user, { fromDate, toDate, mealType: meal }) => {
      const rows = await db
        .select()
        .from(foodEntries)
        .where(and(eq(foodEntries.userId, user.id), eq(foodEntries.entryDate, fromDate), eq(foodEntries.mealType, meal)));
      if (!rows.length) throw new UserError("Nothing logged for that meal");
      await db.insert(foodEntries).values(
        rows.map(({ id: _id, createdAt: _c, ...r }) => ({ ...r, entryDate: toDate })),
      );
      return { count: rows.length };
    },
  );
}

// ---------------------------------------------------------------- foods

function foodValues(data: z.output<typeof foodSchema>) {
  return {
    name: data.name,
    category: data.category || null,
    servingSize: s(data.servingSize),
    servingUnit: data.servingUnit,
    householdUnit: data.householdUnit || null,
    householdSize: data.householdUnit && data.householdSize ? s(data.householdSize) : null,
    calories: s(data.calories),
    protein: s(data.protein),
    carbs: s(data.carbs),
    fat: s(data.fat),
  };
}

export async function createFood(input: FoodInput) {
  return run(foodSchema, input, async (user, data) => {
    const [row] = await db
      .insert(foods)
      .values({ userId: user.id, source: "custom", ...foodValues(data) })
      .returning();
    return toFood(row);
  });
}

/**
 * Edit a food. Custom foods can only be edited by their owner. Starter foods
 * are a shared reference list for the group, so any signed-in user may correct them.
 * Past diary entries are unaffected (they store their own nutrition snapshot).
 */
export async function updateFood(input: { id: number } & FoodInput) {
  return run(z.intersection(z.object({ id }), foodSchema), input, async (user, data) => {
    const res = await db
      .update(foods)
      .set(foodValues(data))
      .where(and(eq(foods.id, data.id), or(eq(foods.userId, user.id), isNull(foods.userId))))
      .returning();
    if (!res.length) throw new UserError("Food not found");
    return toFood(res[0]);
  });
}

export async function deleteFood(input: { id: number }) {
  return run(z.object({ id }), input, async (user, { id: foodId }) => {
    const res = await db
      .delete(foods)
      .where(and(eq(foods.id, foodId), eq(foods.userId, user.id)))
      .returning({ id: foods.id });
    if (!res.length) throw new UserError("Only your own custom foods can be deleted");
  });
}

// ---------------------------------------------------------------- saved meals

async function ownMeal(userId: number, mealId: number) {
  const [m] = await db.select().from(savedMeals).where(and(eq(savedMeals.id, mealId), eq(savedMeals.userId, userId)));
  if (!m) throw new UserError("Saved meal not found");
  return m;
}

async function checkFoodIds(userId: number, ids: (number | null)[]) {
  for (const foodId of new Set(ids.filter((i): i is number => i !== null))) {
    const [f] = await db.select({ id: foods.id }).from(foods).where(and(eq(foods.id, foodId), visibleTo(userId)));
    if (!f) throw new UserError("One of the foods no longer exists");
  }
}

export async function saveSavedMeal(input: { id?: number } & z.input<typeof savedMealSchema>) {
  return run(z.intersection(z.object({ id: id.optional() }), savedMealSchema), input, async (user, data) => {
    await checkFoodIds(user.id, data.items.map((i) => i.foodId));
    return db.transaction(async (tx) => {
      let mealId = data.id;
      if (mealId) {
        await ownMeal(user.id, mealId);
        await tx.update(savedMeals).set({ name: data.name }).where(eq(savedMeals.id, mealId));
        await tx.delete(savedMealItems).where(eq(savedMealItems.mealId, mealId));
      } else {
        const [m] = await tx.insert(savedMeals).values({ userId: user.id, name: data.name }).returning({ id: savedMeals.id });
        mealId = m.id;
      }
      await tx.insert(savedMealItems).values(
        data.items.map((i) => ({
          mealId: mealId!,
          foodId: i.foodId,
          foodName: i.foodName,
          servingQuantity: s(i.quantity),
          servingUnit: i.unit,
          calories: s(i.calories),
          protein: s(i.protein),
          carbs: s(i.carbs),
          fat: s(i.fat),
          source: i.source,
        })),
      );
      return { id: mealId! };
    });
  });
}

/** Creates a saved meal from what's logged in one meal section of a day. */
export async function saveMealFromDiary(input: { date: string; mealType: string; name: string }) {
  return run(
    z.object({ date: dateString, mealType, name: z.string().trim().min(1, "Name is required").max(60) }),
    input,
    async (user, data) => {
      const rows = await db
        .select()
        .from(foodEntries)
        .where(and(eq(foodEntries.userId, user.id), eq(foodEntries.entryDate, data.date), eq(foodEntries.mealType, data.mealType)));
      if (!rows.length) throw new UserError("Nothing logged in this meal yet");
      await db.transaction(async (tx) => {
        const [m] = await tx.insert(savedMeals).values({ userId: user.id, name: data.name }).returning({ id: savedMeals.id });
        await tx.insert(savedMealItems).values(
          rows.map((r) => ({
            mealId: m.id,
            foodId: r.foodId,
            foodName: r.foodName,
            servingQuantity: r.servingQuantity,
            servingUnit: r.servingUnit,
            calories: r.calories,
            protein: r.protein,
            carbs: r.carbs,
            fat: r.fat,
            source: r.source === "meal" ? "database" : r.source,
          })),
        );
      });
    },
  );
}

export async function deleteSavedMeal(input: { id: number }) {
  return run(z.object({ id }), input, async (user, { id: mealId }) => {
    await ownMeal(user.id, mealId);
    await db.delete(savedMeals).where(and(eq(savedMeals.id, mealId), eq(savedMeals.userId, user.id)));
  });
}

/** One-click: add every item of a saved meal to the diary. */
export async function logSavedMeal(input: { mealId: number; mealType: string; date: string }) {
  return run(z.object({ mealId: id, mealType, date: dateString }), input, async (user, data) => {
    await ownMeal(user.id, data.mealId);
    const items = await db.select().from(savedMealItems).where(eq(savedMealItems.mealId, data.mealId));
    if (!items.length) throw new UserError("This saved meal is empty");
    await db.insert(foodEntries).values(
      items.map((i) => ({
        userId: user.id,
        foodId: i.foodId,
        foodName: i.foodName,
        mealType: data.mealType,
        servingQuantity: i.servingQuantity,
        servingUnit: i.servingUnit,
        calories: i.calories,
        protein: i.protein,
        carbs: i.carbs,
        fat: i.fat,
        source: (i.source === "edited" ? "edited" : "meal") as EntrySource,
        entryDate: data.date,
      })),
    );
    return { count: items.length };
  });
}
