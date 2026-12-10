"use client";

import { BookmarkPlus, Loader2, Plus, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { logFood, logSavedMeal, quickAddFood } from "@/lib/actions/diet";
import type { Food, SavedMeal } from "@/lib/data/diet";
import { fmt } from "@/lib/utils/format";
import { MEAL_LABELS, MEAL_TYPES, SERVING_UNITS, type MealType } from "@/lib/utils/nutrition";
import { FoodForm } from "./food-form";
import { FoodQuantityForm, FoodSearch } from "./food-picker";

export function AddFoodDialog({
  open,
  onOpenChange,
  mealType: initialMeal,
  date,
  savedMeals,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mealType: MealType;
  date: string;
  savedMeals: SavedMeal[];
}) {
  const [mealType, setMealType] = useState<MealType>(initialMeal);
  const [tab, setTab] = useState("search");
  const [selected, setSelected] = useState<Food | null>(null);
  const [creating, setCreating] = useState(false);
  const [pending, start] = useTransition();

  // Reset whenever the dialog opens for a (possibly different) meal.
  const [lastOpen, setLastOpen] = useState(open);
  if (open !== lastOpen) {
    setLastOpen(open);
    if (open) {
      setMealType(initialMeal);
      setSelected(null);
      setCreating(false);
      setTab("search");
    }
  }

  const done = (message: string) => {
    toast.success(message);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add food</DialogTitle>
          <DialogDescription className="flex items-center gap-2">
            to
            <select
              value={mealType}
              onChange={(e) => setMealType(e.target.value as MealType)}
              className="rounded-md bg-muted px-2 py-1 text-sm font-medium text-foreground outline-none"
              aria-label="Meal"
            >
              {MEAL_TYPES.map((m) => (
                <option key={m} value={m}>
                  {MEAL_LABELS[m]}
                </option>
              ))}
            </select>
          </DialogDescription>
        </DialogHeader>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="w-full">
            <TabsTrigger value="search">Search</TabsTrigger>
            <TabsTrigger value="meals">Saved meals</TabsTrigger>
            <TabsTrigger value="quick">Quick add</TabsTrigger>
          </TabsList>

          <TabsContent value="search" className="pt-3">
            {creating ? (
              <FoodForm
                onCancel={() => setCreating(false)}
                onSaved={(food) => {
                  setCreating(false);
                  setSelected(food);
                }}
              />
            ) : selected ? (
              <FoodQuantityForm
                food={selected}
                onBack={() => setSelected(null)}
                submitLabel={`Add to ${MEAL_LABELS[mealType]}`}
                pending={pending}
                onSubmit={(r) =>
                  start(async () => {
                    const res = await logFood({
                      foodId: selected.id,
                      mealType,
                      date,
                      quantity: r.quantity,
                      unitMode: r.unitMode,
                      override: r.override,
                    });
                    if (res.ok) done(`${selected.name} added`);
                    else toast.error(res.error);
                  })
                }
              />
            ) : (
              <div className="space-y-3">
                <FoodSearch onSelect={setSelected} />
                <Button variant="outline" className="w-full" onClick={() => setCreating(true)}>
                  <Plus /> Create custom food
                </Button>
              </div>
            )}
          </TabsContent>

          <TabsContent value="meals" className="pt-3">
            {savedMeals.length === 0 ? (
              <div className="py-6 text-center text-sm text-muted-foreground">
                <BookmarkPlus className="mx-auto mb-2 size-6" />
                <p>No saved meals yet.</p>
                <p className="mt-1">
                  Log a meal, then use <span className="text-foreground">“Save as meal”</span> in its menu — or{" "}
                  <Link href="/diet/library?tab=meals" className="text-primary hover:underline">
                    build one in the library
                  </Link>
                  .
                </p>
              </div>
            ) : (
              <ul className="max-h-[50vh] space-y-2 overflow-y-auto">
                {savedMeals.map((m) => (
                  <li key={m.id} className="flex items-center gap-3 rounded-xl border border-border p-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{m.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {fmt(m.calories, 0)} kcal · {fmt(m.protein, 0)} g protein · {m.items.map((i) => i.foodName).join(", ")}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      disabled={pending}
                      onClick={() =>
                        start(async () => {
                          const res = await logSavedMeal({ mealId: m.id, mealType, date });
                          if (res.ok) done(`${m.name} added (${res.data.count} items)`);
                          else toast.error(res.error);
                        })
                      }
                    >
                      <Plus /> Add
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </TabsContent>

          <TabsContent value="quick" className="pt-3">
            <QuickAddForm
              pending={pending}
              onSubmit={(values) =>
                start(async () => {
                  const res = await quickAddFood({ ...values, mealType, date });
                  if (res.ok) done(`${values.name} added`);
                  else toast.error(res.error);
                })
              }
            />
          </TabsContent>
        </Tabs>

        {/* AI photo recognition hook point: see lib/ai/food-recognition.ts */}
        <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Sparkles className="size-3" /> Reference values are approximate. Tap “Correct values” to adjust any entry.
        </p>
      </DialogContent>
    </Dialog>
  );
}

function QuickAddForm({
  onSubmit,
  pending,
}: {
  pending: boolean;
  onSubmit: (v: {
    name: string;
    quantity: number;
    unit: (typeof SERVING_UNITS)[number];
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    saveAsFood: boolean;
  }) => void;
}) {
  const [v, setV] = useState({ name: "", quantity: "1", unit: "serving" as (typeof SERVING_UNITS)[number], calories: "", protein: "", carbs: "", fat: "" });
  const [save, setSave] = useState(false);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV((x) => ({ ...x, [k]: e.target.value }));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({
          name: v.name,
          quantity: Number(v.quantity) || 1,
          unit: v.unit,
          calories: Number(v.calories) || 0,
          protein: Number(v.protein) || 0,
          carbs: Number(v.carbs) || 0,
          fat: Number(v.fat) || 0,
          saveAsFood: save,
        });
      }}
      className="space-y-3"
    >
      <p className="text-xs text-muted-foreground">For restaurant meals or anything not in the database. Enter the totals for what you ate.</p>
      <div className="space-y-1.5">
        <Label htmlFor="q-name">What did you eat?</Label>
        <Input id="q-name" value={v.name} onChange={set("name")} required placeholder="e.g. Restaurant thali" className="h-10" />
      </div>
      <div className="flex gap-2">
        <Input type="number" inputMode="decimal" step="any" min={0} value={v.quantity} onChange={set("quantity")} className="h-10 w-24" aria-label="Quantity" />
        <select value={v.unit} onChange={set("unit")} className="h-10 rounded-lg border border-input bg-input/30 px-3 text-sm" aria-label="Unit">
          {SERVING_UNITS.map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {(
          [
            ["calories", "kcal"],
            ["protein", "Protein g"],
            ["carbs", "Carbs g"],
            ["fat", "Fat g"],
          ] as const
        ).map(([k, label]) => (
          <div key={k} className="space-y-1">
            <Label htmlFor={`q-${k}`} className="text-[11px] text-muted-foreground">
              {label}
            </Label>
            <Input id={`q-${k}`} type="number" inputMode="decimal" step="any" min={0} value={v[k]} onChange={set(k)} required={k === "calories"} className="h-10" />
          </div>
        ))}
      </div>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox checked={save} onCheckedChange={(c) => setSave(c === true)} />
        Save as a custom food for next time
      </label>
      <Button type="submit" className="h-11 w-full" disabled={pending || !v.name.trim()}>
        {pending && <Loader2 className="animate-spin" />}
        Add entry
      </Button>
    </form>
  );
}
