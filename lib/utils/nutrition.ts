export type Macros = { calories: number; protein: number; carbs: number; fat: number };

export type FoodLike = {
  servingSize: number;
  servingUnit: string;
  householdUnit: string | null;
  householdSize: number | null;
} & Macros;

export const MEAL_TYPES = ["breakfast", "lunch", "snacks", "dinner"] as const;
export type MealType = (typeof MEAL_TYPES)[number];
export const MEAL_LABELS: Record<MealType, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  snacks: "Snacks",
  dinner: "Dinner",
};

export const SERVING_UNITS = ["g", "ml", "serving", "piece", "slice", "cup", "bowl", "tbsp", "tsp", "scoop"] as const;

/** "base" = quantity in the food's serving unit; "household" = count of household units. */
export type UnitMode = "base" | "household";

/** Nutrition for `quantity` of a food, scaled linearly from its reference serving. */
export function scaleFood(food: FoodLike, quantity: number, mode: UnitMode): Macros {
  const amount =
    mode === "household" && food.householdSize ? quantity * food.householdSize : quantity;
  const factor = food.servingSize > 0 ? amount / food.servingSize : 0;
  return {
    calories: round1(food.calories * factor),
    protein: round1(food.protein * factor),
    carbs: round1(food.carbs * factor),
    fat: round1(food.fat * factor),
  };
}

export function unitLabel(food: Pick<FoodLike, "servingUnit" | "householdUnit">, mode: UnitMode) {
  return mode === "household" && food.householdUnit ? food.householdUnit : food.servingUnit;
}

/** Human-readable reference serving, e.g. "100 g" or "1 piece". */
export function servingLabel(food: Pick<FoodLike, "servingSize" | "servingUnit">) {
  return `${Number(food.servingSize)} ${food.servingUnit}`;
}

export function sumMacros(items: Macros[]): Macros {
  return items.reduce(
    (acc, i) => ({
      calories: acc.calories + i.calories,
      protein: acc.protein + i.protein,
      carbs: acc.carbs + i.carbs,
      fat: acc.fat + i.fat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );
}

function round1(n: number) {
  return Math.round(n * 10) / 10;
}

export const SOURCE_LABELS: Record<string, { label: string; hint: string }> = {
  database: { label: "Reference", hint: "Calculated from the food database (approximate reference values)" },
  custom: { label: "Custom", hint: "Calculated from one of your custom foods" },
  manual: { label: "Manual", hint: "Entered manually" },
  meal: { label: "Saved meal", hint: "Added from a saved meal" },
  edited: { label: "Edited", hint: "Nutrition values were corrected manually" },
  ai_estimate: { label: "AI estimate", hint: "Estimated by AI from a photo — confirm before relying on it" },
};
