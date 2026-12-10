import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/**
 * Numeric columns come back from Postgres as strings (to avoid float rounding).
 * Convert with Number() at the edges — see lib/utils/format.ts `num()`.
 */
const decimal = (name: string, precision = 8, scale = 2) =>
  numeric(name, { precision, scale });

// ---------------------------------------------------------------------------
// Users & profile
// ---------------------------------------------------------------------------

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  // Matches a `username` in APP_USERS_JSON. Passwords are never stored here.
  username: text("username").notNull().unique(),
  displayName: text("display_name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Weekly split: index 0 = Monday … 6 = Sunday. `null` = rest day. */
export type WeeklySchedule = (number | null)[];

export const userProfiles = pgTable("user_profiles", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  age: integer("age"),
  gender: text("gender"),
  heightCm: decimal("height", 5, 1),
  currentWeight: decimal("current_weight", 5, 1),
  targetWeight: decimal("target_weight", 5, 1),
  calorieTarget: integer("calorie_target"),
  proteinTarget: integer("protein_target"),
  carbTarget: integer("carb_target"),
  fatTarget: integer("fat_target"),
  waterTarget: integer("water_target"), // ml
  stepTarget: integer("step_target"),
  weeklySchedule: jsonb("weekly_schedule").$type<WeeklySchedule>(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---------------------------------------------------------------------------
// Workouts
// ---------------------------------------------------------------------------

export const workoutTemplates = pgTable(
  "workout_templates",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    workoutType: text("workout_type").notNull(), // push | pull | legs | custom
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("workout_templates_user_idx").on(t.userId)],
);

export const templateExercises = pgTable(
  "template_exercises",
  {
    id: serial("id").primaryKey(),
    templateId: integer("template_id")
      .notNull()
      .references(() => workoutTemplates.id, { onDelete: "cascade" }),
    exerciseName: text("exercise_name").notNull(),
    displayOrder: integer("display_order").notNull().default(0),
    targetSets: integer("target_sets").notNull().default(3),
    targetReps: text("target_reps").notNull().default("8-12"), // e.g. "8-12"
  },
  (t) => [index("template_exercises_template_idx").on(t.templateId)],
);

export const workoutSessions = pgTable(
  "workout_sessions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    templateId: integer("template_id").references(() => workoutTemplates.id, {
      onDelete: "set null",
    }),
    workoutName: text("workout_name").notNull(),
    workoutType: text("workout_type").notNull().default("custom"),
    sessionDate: date("session_date", { mode: "string" }).notNull(), // user's local date
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }), // null = in progress
    durationSeconds: integer("duration"),
  },
  (t) => [
    index("workout_sessions_user_date_idx").on(t.userId, t.sessionDate),
  ],
);

export const workoutSets = pgTable(
  "workout_sets",
  {
    id: serial("id").primaryKey(),
    sessionId: integer("session_id")
      .notNull()
      .references(() => workoutSessions.id, { onDelete: "cascade" }),
    exerciseName: text("exercise_name").notNull(),
    exerciseOrder: integer("exercise_order").notNull().default(0),
    setNumber: integer("set_number").notNull(),
    weight: decimal("weight", 6, 2),
    reps: integer("reps"),
    completed: boolean("completed").notNull().default(false),
  },
  (t) => [index("workout_sets_session_idx").on(t.sessionId)],
);

// ---------------------------------------------------------------------------
// Diet
// ---------------------------------------------------------------------------

/**
 * Nutrition is stored per `servingSize` × `servingUnit` (e.g. per 100 g, per 1 piece).
 * Optionally a household unit (e.g. "medium banana" = 118 g) can be offered as
 * an alternative way to enter quantity.
 */
export const foods = pgTable(
  "foods",
  {
    id: serial("id").primaryKey(),
    // null = shared starter food (reference database), otherwise a user's custom food
    userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    category: text("category"),
    servingSize: decimal("serving_size", 8, 2).notNull(),
    servingUnit: text("serving_unit").notNull(), // g | ml | piece | cup | tbsp | tsp | slice | scoop | bowl
    householdUnit: text("household_unit"), // e.g. "medium banana"
    householdSize: decimal("household_size", 8, 2), // amount of servingUnit in one household unit
    calories: decimal("calories", 8, 2).notNull(),
    protein: decimal("protein", 8, 2).notNull(),
    carbs: decimal("carbs", 8, 2).notNull(),
    fat: decimal("fat", 8, 2).notNull(),
    source: text("source").notNull().default("custom"), // reference | custom
    sourceNote: text("source_note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("foods_user_idx").on(t.userId)],
);

/** Where an entry's nutrition numbers came from. */
export type EntrySource = "database" | "custom" | "manual" | "meal" | "edited" | "ai_estimate";

export const foodEntries = pgTable(
  "food_entries",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    foodId: integer("food_id").references(() => foods.id, { onDelete: "set null" }),
    foodName: text("food_name").notNull(),
    mealType: text("meal_type").notNull(), // breakfast | lunch | snacks | dinner
    servingQuantity: decimal("serving_quantity", 8, 2).notNull(),
    servingUnit: text("serving_unit").notNull(),
    // Snapshot of nutrition at the time of logging (not linked to the food row).
    calories: decimal("calories", 8, 2).notNull(),
    protein: decimal("protein", 8, 2).notNull(),
    carbs: decimal("carbs", 8, 2).notNull(),
    fat: decimal("fat", 8, 2).notNull(),
    source: text("source").$type<EntrySource>().notNull().default("database"),
    entryDate: date("entry_date", { mode: "string" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("food_entries_user_date_idx").on(t.userId, t.entryDate)],
);

export const savedMeals = pgTable(
  "saved_meals",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("saved_meals_user_idx").on(t.userId)],
);

export const savedMealItems = pgTable(
  "saved_meal_items",
  {
    id: serial("id").primaryKey(),
    mealId: integer("meal_id")
      .notNull()
      .references(() => savedMeals.id, { onDelete: "cascade" }),
    foodId: integer("food_id").references(() => foods.id, { onDelete: "set null" }),
    foodName: text("food_name").notNull(),
    servingQuantity: decimal("serving_quantity", 8, 2).notNull(),
    servingUnit: text("serving_unit").notNull(),
    calories: decimal("calories", 8, 2).notNull(),
    protein: decimal("protein", 8, 2).notNull(),
    carbs: decimal("carbs", 8, 2).notNull(),
    fat: decimal("fat", 8, 2).notNull(),
    source: text("source").$type<EntrySource>().notNull().default("database"),
  },
  (t) => [index("saved_meal_items_meal_idx").on(t.mealId)],
);

// ---------------------------------------------------------------------------
// Daily tracking
// ---------------------------------------------------------------------------

export const waterLogs = pgTable(
  "water_logs",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    amountMl: integer("amount_ml").notNull(),
    logDate: date("log_date", { mode: "string" }).notNull(),
    loggedAt: timestamp("logged_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("water_logs_user_date_idx").on(t.userId, t.logDate)],
);

export const dailyHabits = pgTable(
  "daily_habits",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    habitName: text("habit_name").notNull(),
    completed: boolean("completed").notNull().default(false),
    logDate: date("log_date", { mode: "string" }).notNull(),
  },
  (t) => [
    uniqueIndex("daily_habits_user_habit_date_uq").on(t.userId, t.habitName, t.logDate),
  ],
);

export const dailyActivity = pgTable(
  "daily_activity",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    steps: integer("steps").notNull().default(0),
    activityDate: date("activity_date", { mode: "string" }).notNull(),
  },
  (t) => [uniqueIndex("daily_activity_user_date_uq").on(t.userId, t.activityDate)],
);

// ---------------------------------------------------------------------------
// Progress
// ---------------------------------------------------------------------------

export const weightLogs = pgTable(
  "weight_logs",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    weight: decimal("weight", 5, 1).notNull(),
    loggedAt: date("logged_at", { mode: "string" }).notNull(),
  },
  (t) => [index("weight_logs_user_date_idx").on(t.userId, t.loggedAt)],
);

export const bodyMeasurements = pgTable(
  "body_measurements",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    measurementType: text("measurement_type").notNull(), // waist | chest | arms | thighs | hips
    value: decimal("value", 5, 1).notNull(), // cm
    loggedAt: date("logged_at", { mode: "string" }).notNull(),
  },
  (t) => [index("body_measurements_user_date_idx").on(t.userId, t.loggedAt)],
);

export const progressPhotos = pgTable(
  "progress_photos",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    // Storage key: a Vercel Blob pathname, or "local:<file>" in development.
    imageUrl: text("image_url").notNull(),
    notes: text("notes"),
    takenOn: date("taken_on", { mode: "string" }).notNull(),
    uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("progress_photos_user_idx").on(t.userId)],
);
