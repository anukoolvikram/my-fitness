import "server-only";
import { and, asc, desc, eq, gte, ilike, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { foodEntries, foods, savedMealItems, savedMeals } from "@/lib/db/schema";
import { addDays } from "@/lib/utils/dates";
import { num, numOrNull } from "@/lib/utils/format";

export function toFood(f: typeof foods.$inferSelect) {
  return {
    id: f.id,
    name: f.name,
    category: f.category,
    servingSize: num(f.servingSize),
    servingUnit: f.servingUnit,
    householdUnit: f.householdUnit,
    householdSize: numOrNull(f.householdSize),
    calories: num(f.calories),
    protein: num(f.protein),
    carbs: num(f.carbs),
    fat: num(f.fat),
    source: f.source as "reference" | "custom",
    sourceNote: f.sourceNote,
    isMine: f.userId !== null,
  };
}
export type Food = ReturnType<typeof toFood>;

/** Foods visible to a user: shared starter foods + their own custom foods. */
export const visibleTo = (userId: number) => or(isNull(foods.userId), eq(foods.userId, userId));

export async function searchFoodsFor(userId: number, query: string, limit = 25) {
  const q = query.trim();
  const words = q.split(/\s+/).filter(Boolean).slice(0, 5);
  const rows = await db
    .select()
    .from(foods)
    .where(
      and(
        visibleTo(userId),
        ...words.map((w) => or(ilike(foods.name, `%${escapeLike(w)}%`), ilike(foods.category, `%${escapeLike(w)}%`))),
      ),
    )
    // Own foods first, then names that start with the query, then alphabetical.
    .orderBy(
      sql`(${foods.userId} is null)`,
      sql`(lower(${foods.name}) like ${`${escapeLike(q.toLowerCase())}%`}) desc`,
      asc(foods.name),
    )
    .limit(limit);
  return rows.map(toFood);
}

function escapeLike(s: string) {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/** Most logged foods in the last 60 days. */
export async function getFrequentFoods(userId: number, today: string, limit = 8) {
  const counts = await db
    .select({ foodId: foodEntries.foodId, uses: sql<number>`count(*)::int` })
    .from(foodEntries)
    .where(
      and(
        eq(foodEntries.userId, userId),
        isNotNull(foodEntries.foodId),
        gte(foodEntries.entryDate, addDays(today, -60)),
      ),
    )
    .groupBy(foodEntries.foodId)
    .orderBy(desc(sql`count(*)`))
    .limit(limit);
  const ids = counts.map((c) => c.foodId!).filter(Boolean);
  if (!ids.length) return [];
  const rows = await db.select().from(foods).where(and(inArray(foods.id, ids), visibleTo(userId)));
  const byId = new Map(rows.map((r) => [r.id, toFood(r)]));
  return ids.map((id) => byId.get(id)).filter((f): f is Food => !!f);
}

export async function getMyFoods(userId: number) {
  const rows = await db.select().from(foods).where(eq(foods.userId, userId)).orderBy(asc(foods.name));
  return rows.map(toFood);
}

export async function getStarterFoods() {
  const rows = await db.select().from(foods).where(isNull(foods.userId)).orderBy(asc(foods.category), asc(foods.name));
  return rows.map(toFood);
}

export async function getDiary(userId: number, date: string) {
  const rows = await db
    .select()
    .from(foodEntries)
    .where(and(eq(foodEntries.userId, userId), eq(foodEntries.entryDate, date)))
    .orderBy(asc(foodEntries.createdAt), asc(foodEntries.id));
  return rows.map((e) => ({
    id: e.id,
    foodId: e.foodId,
    foodName: e.foodName,
    mealType: e.mealType,
    quantity: num(e.servingQuantity),
    unit: e.servingUnit,
    calories: num(e.calories),
    protein: num(e.protein),
    carbs: num(e.carbs),
    fat: num(e.fat),
    source: e.source,
  }));
}
export type DiaryEntry = Awaited<ReturnType<typeof getDiary>>[number];

export async function getSavedMeals(userId: number) {
  const meals = await db
    .select()
    .from(savedMeals)
    .where(eq(savedMeals.userId, userId))
    .orderBy(asc(savedMeals.name));
  if (!meals.length) return [];
  const items = await db
    .select()
    .from(savedMealItems)
    .where(inArray(savedMealItems.mealId, meals.map((m) => m.id)))
    .orderBy(asc(savedMealItems.id));
  return meals.map((m) => {
    const mine = items
      .filter((i) => i.mealId === m.id)
      .map((i) => ({
        foodId: i.foodId,
        foodName: i.foodName,
        quantity: num(i.servingQuantity),
        unit: i.servingUnit,
        calories: num(i.calories),
        protein: num(i.protein),
        carbs: num(i.carbs),
        fat: num(i.fat),
        source: i.source,
      }));
    return {
      id: m.id,
      name: m.name,
      items: mine,
      calories: mine.reduce((s, i) => s + i.calories, 0),
      protein: mine.reduce((s, i) => s + i.protein, 0),
    };
  });
}
export type SavedMeal = Awaited<ReturnType<typeof getSavedMeals>>[number];
