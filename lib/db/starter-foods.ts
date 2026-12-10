/**
 * Starter food database (shared by all users).
 *
 * All values are APPROXIMATE. They are rounded from these public references:
 *  - USDA FoodData Central (SR Legacy / Foundation Foods), https://fdc.nal.usda.gov
 *  - Indian Food Composition Tables (IFCT 2017, NIN Hyderabad)
 *  - Typical Indian packaged-food label values (milk, paneer, soya chunks, whey)
 * Home-cooked dishes vary a lot by recipe (oil, ghee, portion), so those are
 * marked "Recipe-dependent estimate". Every value can be edited in the app.
 */

export type StarterFood = {
  name: string;
  category: string;
  servingSize: number;
  servingUnit: string;
  householdUnit?: string;
  householdSize?: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  sourceNote: string;
};

const USDA = "USDA FoodData Central (approx.)";
const IFCT = "IFCT 2017 / USDA (approx.)";
const LABEL = "Typical label values (approx.)";
const RECIPE = "Recipe-dependent estimate";

export const STARTER_FOODS: StarterFood[] = [
  // Grains & breakfast
  { name: "Rice, white, cooked", category: "Grains", servingSize: 100, servingUnit: "g", householdUnit: "katori (~150 g)", householdSize: 150, calories: 130, protein: 2.7, carbs: 28.2, fat: 0.3, sourceNote: USDA },
  { name: "Rice, brown, cooked", category: "Grains", servingSize: 100, servingUnit: "g", householdUnit: "katori (~150 g)", householdSize: 150, calories: 123, protein: 2.7, carbs: 25.6, fat: 1.0, sourceNote: USDA },
  { name: "Roti / chapati (plain, no ghee)", category: "Grains", servingSize: 1, servingUnit: "piece", calories: 105, protein: 3.5, carbs: 21, fat: 0.6, sourceNote: `${IFCT} — medium roti from ~30 g atta` },
  { name: "Idli", category: "Grains", servingSize: 1, servingUnit: "piece", calories: 58, protein: 1.6, carbs: 12, fat: 0.2, sourceNote: `${RECIPE} — medium idli ~40 g` },
  { name: "Dosa, plain", category: "Grains", servingSize: 1, servingUnit: "piece", calories: 168, protein: 3.9, carbs: 29, fat: 3.7, sourceNote: `${RECIPE} — medium dosa ~80 g with a little oil` },
  { name: "Poha, cooked", category: "Grains", servingSize: 100, servingUnit: "g", householdUnit: "plate (~150 g)", householdSize: 150, calories: 158, protein: 2.6, carbs: 28, fat: 3.8, sourceNote: RECIPE },
  { name: "Upma, cooked", category: "Grains", servingSize: 100, servingUnit: "g", householdUnit: "plate (~150 g)", householdSize: 150, calories: 150, protein: 3.5, carbs: 22, fat: 5.0, sourceNote: RECIPE },
  { name: "Oats, rolled (dry)", category: "Grains", servingSize: 100, servingUnit: "g", householdUnit: "1/2 cup (40 g)", householdSize: 40, calories: 379, protein: 13.2, carbs: 67.7, fat: 6.5, sourceNote: USDA },
  { name: "Bread, whole wheat", category: "Grains", servingSize: 1, servingUnit: "slice", calories: 71, protein: 3.5, carbs: 12, fat: 1.0, sourceNote: `${USDA} — slice ~28 g` },
  { name: "Bread, white", category: "Grains", servingSize: 1, servingUnit: "slice", calories: 67, protein: 2.2, carbs: 12.3, fat: 0.8, sourceNote: `${USDA} — slice ~25 g` },

  // Pulses & legumes
  { name: "Dal (toor/moong), cooked, plain", category: "Pulses", servingSize: 100, servingUnit: "g", householdUnit: "katori (~150 g)", householdSize: 150, calories: 116, protein: 9.0, carbs: 20.1, fat: 0.4, sourceNote: `${USDA} — cooked lentils, no tadka` },
  { name: "Sambar", category: "Pulses", servingSize: 100, servingUnit: "g", householdUnit: "katori (~150 g)", householdSize: 150, calories: 60, protein: 3.0, carbs: 8.0, fat: 2.0, sourceNote: RECIPE },
  { name: "Rajma (kidney beans), cooked", category: "Pulses", servingSize: 100, servingUnit: "g", householdUnit: "katori (~150 g)", householdSize: 150, calories: 127, protein: 8.7, carbs: 22.8, fat: 0.5, sourceNote: `${USDA} — boiled beans, no gravy` },
  { name: "Chana (chickpeas), cooked", category: "Pulses", servingSize: 100, servingUnit: "g", householdUnit: "katori (~150 g)", householdSize: 150, calories: 164, protein: 8.9, carbs: 27.4, fat: 2.6, sourceNote: `${USDA} — boiled, no gravy` },
  { name: "Moong sprouts, raw", category: "Pulses", servingSize: 100, servingUnit: "g", calories: 30, protein: 3.0, carbs: 5.9, fat: 0.2, sourceNote: USDA },
  { name: "Soya chunks (dry)", category: "Pulses", servingSize: 100, servingUnit: "g", calories: 345, protein: 52, carbs: 33, fat: 0.5, sourceNote: LABEL },

  // Dairy
  { name: "Paneer", category: "Dairy", servingSize: 100, servingUnit: "g", calories: 265, protein: 18.3, carbs: 1.2, fat: 20.8, sourceNote: `${IFCT} — full-fat; brands vary` },
  { name: "Curd / dahi (whole milk)", category: "Dairy", servingSize: 100, servingUnit: "g", householdUnit: "katori (~150 g)", householdSize: 150, calories: 61, protein: 3.5, carbs: 4.7, fat: 3.3, sourceNote: USDA },
  { name: "Greek yogurt, plain, non-fat", category: "Dairy", servingSize: 100, servingUnit: "g", calories: 59, protein: 10.2, carbs: 3.6, fat: 0.4, sourceNote: USDA },
  { name: "Milk, toned (3% fat)", category: "Dairy", servingSize: 100, servingUnit: "ml", householdUnit: "glass (250 ml)", householdSize: 250, calories: 58, protein: 3.1, carbs: 4.7, fat: 3.0, sourceNote: LABEL },
  { name: "Milk, full cream (6% fat)", category: "Dairy", servingSize: 100, servingUnit: "ml", householdUnit: "glass (250 ml)", householdSize: 250, calories: 86, protein: 3.2, carbs: 4.7, fat: 6.0, sourceNote: LABEL },
  { name: "Milk, skimmed", category: "Dairy", servingSize: 100, servingUnit: "ml", householdUnit: "glass (250 ml)", householdSize: 250, calories: 35, protein: 3.4, carbs: 5.0, fat: 0.1, sourceNote: USDA },
  { name: "Ghee", category: "Fats & oils", servingSize: 100, servingUnit: "g", householdUnit: "tsp (5 g)", householdSize: 5, calories: 876, protein: 0, carbs: 0, fat: 99.5, sourceNote: USDA },
  { name: "Butter", category: "Fats & oils", servingSize: 100, servingUnit: "g", householdUnit: "tsp (5 g)", householdSize: 5, calories: 717, protein: 0.9, carbs: 0.1, fat: 81.1, sourceNote: USDA },
  { name: "Cooking oil (any vegetable oil)", category: "Fats & oils", servingSize: 100, servingUnit: "g", householdUnit: "tbsp (14 g)", householdSize: 14, calories: 884, protein: 0, carbs: 0, fat: 100, sourceNote: USDA },
  { name: "Whey protein (1 scoop)", category: "Supplements", servingSize: 1, servingUnit: "scoop", calories: 120, protein: 24, carbs: 3, fat: 1.5, sourceNote: `${LABEL} — check your brand's label` },

  // Eggs, meat, fish, tofu
  { name: "Egg, whole, boiled", category: "Protein", servingSize: 1, servingUnit: "piece", calories: 78, protein: 6.3, carbs: 0.6, fat: 5.3, sourceNote: `${USDA} — large egg ~50 g` },
  { name: "Egg white, boiled", category: "Protein", servingSize: 1, servingUnit: "piece", calories: 17, protein: 3.6, carbs: 0.2, fat: 0.1, sourceNote: `${USDA} — from a large egg` },
  { name: "Chicken breast, cooked (skinless)", category: "Protein", servingSize: 100, servingUnit: "g", calories: 165, protein: 31, carbs: 0, fat: 3.6, sourceNote: `${USDA} — roasted, no oil` },
  { name: "Chicken breast, raw (skinless)", category: "Protein", servingSize: 100, servingUnit: "g", calories: 120, protein: 22.5, carbs: 0, fat: 2.6, sourceNote: USDA },
  { name: "Mutton (goat), cooked", category: "Protein", servingSize: 100, servingUnit: "g", calories: 143, protein: 27.1, carbs: 0, fat: 3.0, sourceNote: `${USDA} — roasted, lean` },
  { name: "Tuna, canned in water", category: "Protein", servingSize: 100, servingUnit: "g", calories: 116, protein: 25.5, carbs: 0, fat: 0.8, sourceNote: USDA },
  { name: "Tofu, firm", category: "Protein", servingSize: 100, servingUnit: "g", calories: 144, protein: 17.3, carbs: 2.8, fat: 8.7, sourceNote: USDA },

  // Fruits
  { name: "Banana", category: "Fruits", servingSize: 100, servingUnit: "g", householdUnit: "medium banana (118 g)", householdSize: 118, calories: 89, protein: 1.1, carbs: 22.8, fat: 0.3, sourceNote: USDA },
  { name: "Apple", category: "Fruits", servingSize: 100, servingUnit: "g", householdUnit: "medium apple (182 g)", householdSize: 182, calories: 52, protein: 0.3, carbs: 13.8, fat: 0.2, sourceNote: USDA },
  { name: "Orange", category: "Fruits", servingSize: 100, servingUnit: "g", householdUnit: "medium orange (131 g)", householdSize: 131, calories: 47, protein: 0.9, carbs: 11.8, fat: 0.1, sourceNote: USDA },
  { name: "Mango", category: "Fruits", servingSize: 100, servingUnit: "g", householdUnit: "cup, sliced (165 g)", householdSize: 165, calories: 60, protein: 0.8, carbs: 15.0, fat: 0.4, sourceNote: USDA },
  { name: "Papaya", category: "Fruits", servingSize: 100, servingUnit: "g", householdUnit: "cup, cubed (145 g)", householdSize: 145, calories: 43, protein: 0.5, carbs: 10.8, fat: 0.3, sourceNote: USDA },
  { name: "Guava", category: "Fruits", servingSize: 100, servingUnit: "g", householdUnit: "medium guava (55 g)", householdSize: 55, calories: 68, protein: 2.6, carbs: 14.3, fat: 1.0, sourceNote: USDA },
  { name: "Grapes", category: "Fruits", servingSize: 100, servingUnit: "g", householdUnit: "cup (151 g)", householdSize: 151, calories: 69, protein: 0.7, carbs: 18.1, fat: 0.2, sourceNote: USDA },
  { name: "Watermelon", category: "Fruits", servingSize: 100, servingUnit: "g", householdUnit: "cup, diced (152 g)", householdSize: 152, calories: 30, protein: 0.6, carbs: 7.6, fat: 0.2, sourceNote: USDA },
  { name: "Pomegranate seeds", category: "Fruits", servingSize: 100, servingUnit: "g", householdUnit: "1/2 cup (87 g)", householdSize: 87, calories: 83, protein: 1.7, carbs: 18.7, fat: 1.2, sourceNote: USDA },

  // Vegetables
  { name: "Potato, boiled", category: "Vegetables", servingSize: 100, servingUnit: "g", calories: 86, protein: 1.7, carbs: 20.0, fat: 0.1, sourceNote: USDA },
  { name: "Sweet potato, baked", category: "Vegetables", servingSize: 100, servingUnit: "g", calories: 90, protein: 2.0, carbs: 20.7, fat: 0.2, sourceNote: USDA },
  { name: "Spinach (palak), raw", category: "Vegetables", servingSize: 100, servingUnit: "g", calories: 23, protein: 2.9, carbs: 3.6, fat: 0.4, sourceNote: USDA },
  { name: "Tomato, raw", category: "Vegetables", servingSize: 100, servingUnit: "g", calories: 18, protein: 0.9, carbs: 3.9, fat: 0.2, sourceNote: USDA },
  { name: "Onion, raw", category: "Vegetables", servingSize: 100, servingUnit: "g", calories: 40, protein: 1.1, carbs: 9.3, fat: 0.1, sourceNote: USDA },
  { name: "Cucumber", category: "Vegetables", servingSize: 100, servingUnit: "g", calories: 15, protein: 0.7, carbs: 3.6, fat: 0.1, sourceNote: USDA },
  { name: "Carrot, raw", category: "Vegetables", servingSize: 100, servingUnit: "g", calories: 41, protein: 0.9, carbs: 9.6, fat: 0.2, sourceNote: USDA },
  { name: "Broccoli, raw", category: "Vegetables", servingSize: 100, servingUnit: "g", calories: 34, protein: 2.8, carbs: 6.6, fat: 0.4, sourceNote: USDA },
  { name: "Cauliflower (gobi), raw", category: "Vegetables", servingSize: 100, servingUnit: "g", calories: 25, protein: 1.9, carbs: 5.0, fat: 0.3, sourceNote: USDA },
  { name: "Green peas (matar)", category: "Vegetables", servingSize: 100, servingUnit: "g", calories: 81, protein: 5.4, carbs: 14.5, fat: 0.4, sourceNote: USDA },
  { name: "Okra (bhindi), raw", category: "Vegetables", servingSize: 100, servingUnit: "g", calories: 33, protein: 1.9, carbs: 7.5, fat: 0.2, sourceNote: USDA },

  // Nuts & spreads
  { name: "Almonds", category: "Nuts & seeds", servingSize: 100, servingUnit: "g", householdUnit: "10 almonds (12 g)", householdSize: 12, calories: 579, protein: 21.2, carbs: 21.6, fat: 49.9, sourceNote: USDA },
  { name: "Peanuts, raw", category: "Nuts & seeds", servingSize: 100, servingUnit: "g", householdUnit: "handful (28 g)", householdSize: 28, calories: 567, protein: 25.8, carbs: 16.1, fat: 49.2, sourceNote: USDA },
  { name: "Peanut butter, smooth", category: "Nuts & seeds", servingSize: 100, servingUnit: "g", householdUnit: "tbsp (16 g)", householdSize: 16, calories: 588, protein: 25.1, carbs: 20.0, fat: 50.4, sourceNote: USDA },
  { name: "Walnuts", category: "Nuts & seeds", servingSize: 100, servingUnit: "g", householdUnit: "handful (28 g)", householdSize: 28, calories: 654, protein: 15.2, carbs: 13.7, fat: 65.2, sourceNote: USDA },
  { name: "Cashews", category: "Nuts & seeds", servingSize: 100, servingUnit: "g", householdUnit: "handful (28 g)", householdSize: 28, calories: 553, protein: 18.2, carbs: 30.2, fat: 43.9, sourceNote: USDA },

  // Other
  { name: "Sugar", category: "Other", servingSize: 100, servingUnit: "g", householdUnit: "tsp (4 g)", householdSize: 4, calories: 387, protein: 0, carbs: 100, fat: 0, sourceNote: USDA },
  { name: "Honey", category: "Other", servingSize: 100, servingUnit: "g", householdUnit: "tbsp (21 g)", householdSize: 21, calories: 304, protein: 0.3, carbs: 82.4, fat: 0, sourceNote: USDA },
  { name: "Chai (milk + sugar)", category: "Drinks", servingSize: 1, servingUnit: "cup", calories: 90, protein: 2.5, carbs: 13, fat: 3, sourceNote: `${RECIPE} — ~150 ml cup, 1 tsp sugar` },
];
