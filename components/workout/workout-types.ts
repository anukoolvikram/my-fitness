export const WORKOUT_TYPES = [
  { value: "push", label: "Push" },
  { value: "pull", label: "Pull" },
  { value: "legs", label: "Legs" },
  { value: "custom", label: "Custom" },
] as const;

export const TYPE_STYLES: Record<string, string> = {
  push: "bg-primary/15 text-primary",
  pull: "bg-protein/15 text-protein",
  legs: "bg-carbs/15 text-carbs",
  custom: "bg-fat/15 text-fat",
};
