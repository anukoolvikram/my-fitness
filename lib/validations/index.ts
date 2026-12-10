import { z } from "zod";
import { MEAL_TYPES, SERVING_UNITS } from "@/lib/utils/nutrition";
import { isValidDateString } from "@/lib/utils/dates";

export const id = z.coerce.number().int().positive();
export const dateString = z.string().refine(isValidDateString, "Invalid date");

/** Optional numeric form field: "" / null → null. */
const optionalNumber = (min: number, max: number, int = false) =>
  z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : v),
    z.union([
      (int ? z.coerce.number().int("Must be a whole number") : z.coerce.number())
        .min(min, `Must be at least ${min}`)
        .max(max, `Must be at most ${max}`),
      z.null(),
    ]),
  );

const macro = (max = 5000) => z.coerce.number().min(0, "Can't be negative").max(max, "Too large");

// ---------------------------------------------------------------- Profile
export const profileSchema = z.object({
  displayName: z.string().trim().min(1, "Required").max(60),
  age: optionalNumber(10, 110, true),
  gender: z.enum(["", "male", "female", "other"]).transform((v) => v || null),
  heightCm: optionalNumber(80, 250),
  currentWeight: optionalNumber(25, 350),
  targetWeight: optionalNumber(25, 350),
  calorieTarget: optionalNumber(800, 8000, true),
  proteinTarget: optionalNumber(0, 500, true),
  carbTarget: optionalNumber(0, 1000, true),
  fatTarget: optionalNumber(0, 400, true),
  waterTarget: optionalNumber(250, 10000, true),
  stepTarget: optionalNumber(0, 100000, true),
});
export type ProfileInput = z.input<typeof profileSchema>;

// ---------------------------------------------------------------- Diet
export const mealType = z.enum(MEAL_TYPES);

export const foodSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(100),
    category: z.string().trim().max(40).optional().default(""),
    servingSize: z.coerce.number().positive("Must be greater than 0").max(10000),
    servingUnit: z.enum(SERVING_UNITS),
    householdUnit: z.string().trim().max(40).optional().default(""),
    householdSize: optionalNumber(0.01, 10000),
    calories: macro(10000),
    protein: macro(),
    carbs: macro(),
    fat: macro(),
  })
  .refine((f) => !f.householdUnit || f.householdSize, {
    message: "Enter how much one household unit weighs",
    path: ["householdSize"],
  });
export type FoodInput = z.input<typeof foodSchema>;

const macrosSchema = z.object({
  calories: macro(20000),
  protein: macro(),
  carbs: macro(),
  fat: macro(),
});

/** Log a food from the database. Nutrition is recomputed on the server unless overridden. */
export const logFoodSchema = z.object({
  foodId: id,
  mealType,
  date: dateString,
  quantity: z.coerce.number().positive("Quantity must be greater than 0").max(100000),
  unitMode: z.enum(["base", "household"]),
  /** Present only when the user corrected the calculated values. */
  override: macrosSchema.optional(),
});

export const quickAddSchema = macrosSchema.extend({
  name: z.string().trim().min(1, "Name is required").max(100),
  mealType,
  date: dateString,
  quantity: z.coerce.number().positive().max(100000).default(1),
  unit: z.enum(SERVING_UNITS).default("serving"),
  saveAsFood: z.boolean().default(false),
});

export const updateEntrySchema = macrosSchema.extend({
  id,
  quantity: z.coerce.number().positive("Quantity must be greater than 0").max(100000),
  mealType,
  /** true when the user edited calories/macros directly instead of only quantity */
  manual: z.boolean().default(false),
});

export const savedMealItemSchema = macrosSchema.extend({
  foodId: id.nullable(),
  foodName: z.string().trim().min(1).max(100),
  quantity: z.coerce.number().positive().max(100000),
  unit: z.string().trim().min(1).max(40),
  source: z.enum(["database", "custom", "manual", "edited"]),
});

export const savedMealSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
  items: z.array(savedMealItemSchema).min(1, "Add at least one food").max(40),
});

// ---------------------------------------------------------------- Water / habits / steps
export const waterSchema = z.object({
  amountMl: z.coerce.number().int().min(-5000).max(5000).refine((v) => v !== 0, "Amount can't be 0"),
});
export const habitSchema = z.object({
  habit: z.enum(["workout", "protein", "steps", "water"]),
  completed: z.boolean(),
});
export const stepsSchema = z.object({ steps: z.coerce.number().int().min(0).max(200000) });

// ---------------------------------------------------------------- Workouts
export const workoutType = z.enum(["push", "pull", "legs", "custom"]);

export const templateSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
  workoutType,
  exercises: z
    .array(
      z.object({
        exerciseName: z.string().trim().min(1, "Exercise name is required").max(80),
        targetSets: z.coerce.number().int().min(1).max(20),
        targetReps: z.string().trim().min(1).max(20),
      }),
    )
    .max(30),
});
export type TemplateInput = z.input<typeof templateSchema>;

export const scheduleSchema = z.object({
  schedule: z.array(id.nullable()).length(7),
});

export const setUpdateSchema = z.object({
  id,
  weight: z.preprocess((v) => (v === "" ? null : v), z.coerce.number().min(0).max(1000).nullable()),
  reps: z.preprocess((v) => (v === "" ? null : v), z.coerce.number().int().min(0).max(1000).nullable()),
  completed: z.boolean(),
});

export const exerciseNameSchema = z.string().trim().min(1, "Exercise name is required").max(80);

// ---------------------------------------------------------------- Progress
export const weightLogSchema = z.object({
  weight: z.coerce.number().min(25, "Too low").max(350, "Too high"),
  date: dateString,
});

export const MEASUREMENT_TYPES = ["waist", "chest", "arms", "thighs", "hips"] as const;
export const measurementSchema = z.object({
  date: dateString,
  values: z.record(z.enum(MEASUREMENT_TYPES), optionalNumber(10, 300)),
});
