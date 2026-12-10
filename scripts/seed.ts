/**
 * Seeds the shared starter food database. Safe to run repeatedly:
 * it only inserts foods that don't exist yet and never overwrites edits.
 * (Default workout templates are created per user on their first login.)
 */
import { config } from "dotenv";
import { isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { foods } from "../lib/db/schema";
import { STARTER_FOODS } from "../lib/db/starter-foods";

config({ path: ".env.local" });
config();

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const client = postgres(url, { max: 1, prepare: false });
  const db = drizzle(client);

  const existing = await db.select({ name: foods.name }).from(foods).where(isNull(foods.userId));
  const have = new Set(existing.map((f) => f.name.toLowerCase()));
  const missing = STARTER_FOODS.filter((f) => !have.has(f.name.toLowerCase()));

  if (missing.length) {
    await db.insert(foods).values(
      missing.map((f) => ({
        userId: null,
        name: f.name,
        category: f.category,
        servingSize: String(f.servingSize),
        servingUnit: f.servingUnit,
        householdUnit: f.householdUnit ?? null,
        householdSize: f.householdSize != null ? String(f.householdSize) : null,
        calories: String(f.calories),
        protein: String(f.protein),
        carbs: String(f.carbs),
        fat: String(f.fat),
        source: "reference",
        sourceNote: f.sourceNote,
      })),
    );
  }
  console.log(`✓ Starter foods: ${missing.length} added, ${existing.length} already present`);
  await client.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
