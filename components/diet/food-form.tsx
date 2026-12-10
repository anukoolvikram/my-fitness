"use client";

import { Loader2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createFood, updateFood } from "@/lib/actions/diet";
import type { Food } from "@/lib/data/diet";
import { SERVING_UNITS } from "@/lib/utils/nutrition";

type Values = {
  name: string;
  category: string;
  servingSize: string;
  servingUnit: (typeof SERVING_UNITS)[number];
  householdUnit: string;
  householdSize: string;
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
};

/** Create or edit a food. Nutrition is entered per the reference serving (e.g. per 100 g). */
export function FoodForm({ food, onSaved, onCancel }: { food?: Food; onSaved: (food: Food) => void; onCancel?: () => void }) {
  const [values, setValues] = useState<Values>({
    name: food?.name ?? "",
    category: food?.category ?? "",
    servingSize: food ? String(food.servingSize) : "100",
    servingUnit: (food?.servingUnit as Values["servingUnit"]) ?? "g",
    householdUnit: food?.householdUnit ?? "",
    householdSize: food?.householdSize ? String(food.householdSize) : "",
    calories: food ? String(food.calories) : "",
    protein: food ? String(food.protein) : "",
    carbs: food ? String(food.carbs) : "",
    fat: food ? String(food.fat) : "",
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = (k: keyof Values) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setValues((v) => ({ ...v, [k]: e.target.value }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const input = { ...values, householdSize: values.householdSize || null };
      const res = food ? await updateFood({ id: food.id, ...input }) : await createFood(input);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      toast.success(food ? "Food updated" : "Custom food saved");
      onSaved(res.data);
    });
  };

  const macroCalories = Number(values.protein) * 4 + Number(values.carbs) * 4 + Number(values.fat) * 9;
  const mismatch = values.calories && macroCalories > 0 && Math.abs(macroCalories - Number(values.calories)) > Math.max(30, Number(values.calories) * 0.2);

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
        <div className="space-y-1.5">
          <Label htmlFor="f-name">Food name</Label>
          <Input id="f-name" value={values.name} onChange={set("name")} required placeholder="e.g. Homemade chicken curry" className="h-10" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="f-cat">Category (optional)</Label>
          <Input id="f-cat" value={values.category} onChange={set("category")} placeholder="e.g. Protein" className="h-10" />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>Nutrition is per</Label>
        <div className="flex gap-2">
          <Input type="number" inputMode="decimal" step="any" min={0} value={values.servingSize} onChange={set("servingSize")} required className="h-10 w-28" aria-label="Serving size" />
          <select
            value={values.servingUnit}
            onChange={set("servingUnit")}
            className="h-10 rounded-lg border border-input bg-input/30 px-3 text-sm outline-none focus-visible:border-ring"
            aria-label="Serving unit"
          >
            {SERVING_UNITS.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(
          [
            ["calories", "Calories (kcal)"],
            ["protein", "Protein (g)"],
            ["carbs", "Carbs (g)"],
            ["fat", "Fat (g)"],
          ] as const
        ).map(([k, label]) => (
          <div key={k} className="space-y-1.5">
            <Label htmlFor={`f-${k}`}>{label}</Label>
            <Input id={`f-${k}`} type="number" inputMode="decimal" step="any" min={0} value={values[k]} onChange={set(k)} required className="h-10" />
          </div>
        ))}
      </div>
      {mismatch && (
        <p className="text-xs text-carbs">
          Heads up: macros add up to ~{Math.round(macroCalories)} kcal, which differs from the calories you entered.
        </p>
      )}

      <details className="rounded-xl border border-border px-3 py-2 text-sm" open={!!values.householdUnit}>
        <summary className="cursor-pointer text-muted-foreground">Household unit (optional)</summary>
        <p className="mt-2 text-xs text-muted-foreground">
          Lets you log by e.g. &quot;1 bowl&quot; or &quot;1 medium piece&quot; instead of {values.servingUnit}.
        </p>
        <div className="mt-2 grid grid-cols-[1fr_auto] gap-2 pb-1">
          <Input value={values.householdUnit} onChange={set("householdUnit")} placeholder="e.g. bowl (~200 g)" className="h-10" aria-label="Household unit name" />
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">=</span>
            <Input type="number" inputMode="decimal" step="any" min={0} value={values.householdSize} onChange={set("householdSize")} className="h-10 w-24" aria-label="Household unit size" />
            <span className="text-xs text-muted-foreground">{values.servingUnit}</span>
          </div>
        </div>
      </details>

      {food?.source === "reference" && (
        <p className="text-xs text-muted-foreground">
          This is a shared starter food — your edit applies for everyone using this app. Past diary entries are not changed.
        </p>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          {food ? "Save food" : "Create food"}
        </Button>
      </div>
    </form>
  );
}
