import "server-only";

/**
 * AI food recognition — architecture hook (not enabled in v1).
 *
 * The intended flow:
 *   1. The user uploads a meal photo from the Add Food dialog.
 *   2. `recognizeFood()` sends it to a vision model and returns *estimates* only.
 *   3. The UI shows every estimate in an editable review list (reuse
 *      `FoodQuantityForm`'s "Correct values" mode) — nothing is saved automatically.
 *   4. Confirmed items are stored as food_entries with `source: "ai_estimate"`,
 *      which the diary already renders with an "AI estimate" badge.
 *
 * To implement: set an API key (e.g. ANTHROPIC_API_KEY), implement `recognizeFood`,
 * add a Server Action that calls it after `requireActionUser()`, and show the photo
 * tab in `components/diet/add-food-dialog.tsx` only when `isFoodRecognitionEnabled()`.
 */

export type FoodEstimate = {
  name: string;
  /** Estimated portion, e.g. 150 (g) or 2 (pieces) */
  quantity: number;
  unit: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  /** Model's confidence 0–1, shown to the user */
  confidence: number;
  /** Optional match in our food database, to prefer reference values */
  matchedFoodId?: number;
};

export function isFoodRecognitionEnabled() {
  return false;
}

export async function recognizeFood(_image: File): Promise<FoodEstimate[]> {
  throw new Error("AI food recognition is not enabled in this version");
}
