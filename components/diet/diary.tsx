"use client";

import { BookmarkPlus, Copy, Loader2, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Panel } from "@/components/shared/panel";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { copyMeal, deleteEntry, saveMealFromDiary, updateEntry } from "@/lib/actions/diet";
import type { DiaryEntry, SavedMeal } from "@/lib/data/diet";
import { cn } from "@/lib/utils";
import { addDays } from "@/lib/utils/dates";
import { fmt } from "@/lib/utils/format";
import { MEAL_LABELS, MEAL_TYPES, SOURCE_LABELS, sumMacros, type MealType } from "@/lib/utils/nutrition";
import { AddFoodDialog } from "./add-food-dialog";

export function Diary({ entries, date, savedMeals }: { entries: DiaryEntry[]; date: string; savedMeals: SavedMeal[] }) {
  const [addFor, setAddFor] = useState<MealType | null>(null);
  const [lastMeal, setLastMeal] = useState<MealType>("breakfast");
  const [editing, setEditing] = useState<DiaryEntry | null>(null);
  const [savingMeal, setSavingMeal] = useState<MealType | null>(null);
  const [pending, start] = useTransition();

  const copyFromYesterday = (meal: MealType) =>
    start(async () => {
      const res = await copyMeal({ fromDate: addDays(date, -1), toDate: date, mealType: meal });
      if (res.ok) toast.success(`Copied ${res.data.count} item(s) from yesterday`);
      else toast.error(res.error);
    });

  return (
    <div className="space-y-4">
      {MEAL_TYPES.map((meal) => {
        const items = entries.filter((e) => e.mealType === meal);
        const total = sumMacros(items);
        return (
          <Panel key={meal} className="p-4">
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <h2 className="font-semibold">{MEAL_LABELS[meal]}</h2>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {items.length
                    ? `${fmt(total.calories, 0)} kcal · P ${fmt(total.protein, 0)} · C ${fmt(total.carbs, 0)} · F ${fmt(total.fat, 0)}`
                    : "Nothing logged"}
                </p>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label={`${MEAL_LABELS[meal]} options`} disabled={pending}>
                    {pending ? <Loader2 className="animate-spin" /> : <MoreHorizontal />}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => copyFromYesterday(meal)}>
                    <Copy /> Copy from yesterday
                  </DropdownMenuItem>
                  <DropdownMenuItem disabled={!items.length} onSelect={() => setSavingMeal(meal)}>
                    <BookmarkPlus /> Save as meal
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setLastMeal(meal);
                  setAddFor(meal);
                }}
              >
                <Plus /> Add food
              </Button>
            </div>
            {items.length > 0 && (
              <ul className="mt-3 divide-y divide-border border-t border-border">
                {items.map((e) => (
                  <FoodEntryRow key={e.id} entry={e} onEdit={() => setEditing(e)} />
                ))}
              </ul>
            )}
          </Panel>
        );
      })}

      <AddFoodDialog
        open={addFor !== null}
        onOpenChange={(o) => !o && setAddFor(null)}
        mealType={addFor ?? lastMeal}
        date={date}
        savedMeals={savedMeals}
      />
      <EditEntryDialog entry={editing} onClose={() => setEditing(null)} />
      <SaveMealDialog meal={savingMeal} date={date} onClose={() => setSavingMeal(null)} />
    </div>
  );
}

export function FoodEntryRow({ entry, onEdit }: { entry: DiaryEntry; onEdit: () => void }) {
  const source = SOURCE_LABELS[entry.source] ?? SOURCE_LABELS.manual;
  return (
    <li>
      <button type="button" onClick={onEdit} className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-muted/50">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{entry.foodName}</p>
          <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            <span className="tabular-nums">
              {fmt(entry.quantity, 2)} {entry.unit}
            </span>
            <span
              title={source.hint}
              className={cn(
                "rounded px-1 text-[10px] font-medium",
                entry.source === "database" && "bg-protein/12 text-protein",
                entry.source === "edited" && "bg-carbs/12 text-carbs",
                entry.source === "ai_estimate" && "bg-fat/12 text-fat",
                !["database", "edited", "ai_estimate"].includes(entry.source) && "bg-muted text-muted-foreground",
              )}
            >
              {source.label}
            </span>
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-sm font-semibold tabular-nums">{fmt(entry.calories, 0)} kcal</p>
          <p className="text-[11px] text-muted-foreground tabular-nums">
            <span className="text-protein">P {fmt(entry.protein, 0)}</span> · <span className="text-carbs">C {fmt(entry.carbs, 0)}</span> ·{" "}
            <span className="text-fat">F {fmt(entry.fat, 0)}</span>
          </p>
        </div>
      </button>
    </li>
  );
}

function EditEntryDialog({ entry, onClose }: { entry: DiaryEntry | null; onClose: () => void }) {
  return (
    <Dialog open={!!entry} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">{entry && <EditEntryForm key={entry.id} entry={entry} onClose={onClose} />}</DialogContent>
    </Dialog>
  );
}

function EditEntryForm({ entry, onClose }: { entry: DiaryEntry; onClose: () => void }) {
  const [quantity, setQuantity] = useState(String(entry.quantity));
  const [meal, setMeal] = useState(entry.mealType as MealType);
  const [manual, setManual] = useState(false);
  const [values, setValues] = useState({
    calories: String(entry.calories),
    protein: String(entry.protein),
    carbs: String(entry.carbs),
    fat: String(entry.fat),
  });
  const [pending, start] = useTransition();

  const qty = Number(quantity);
  const factor = entry.quantity > 0 && qty > 0 ? qty / entry.quantity : 1;
  const preview = manual
    ? { calories: Number(values.calories) || 0, protein: Number(values.protein) || 0, carbs: Number(values.carbs) || 0, fat: Number(values.fat) || 0 }
    : { calories: entry.calories * factor, protein: entry.protein * factor, carbs: entry.carbs * factor, fat: entry.fat * factor };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const res = await updateEntry({ id: entry.id, quantity: qty, mealType: meal, manual, ...preview });
      if (res.ok) {
        toast.success("Entry updated");
        onClose();
      } else toast.error(res.error);
    });
  };

  const remove = () =>
    start(async () => {
      const res = await deleteEntry({ id: entry.id });
      if (res.ok) {
        toast.success("Entry removed");
        onClose();
      } else toast.error(res.error);
    });

  return (
    <form onSubmit={save} className="space-y-4">
      <DialogHeader>
        <DialogTitle>{entry.foodName}</DialogTitle>
        <DialogDescription>Changing the quantity rescales the nutrition automatically.</DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <div className="space-y-1.5">
          <Label htmlFor="e-qty">Quantity ({entry.unit})</Label>
          <Input id="e-qty" type="number" inputMode="decimal" step="any" min={0} value={quantity} onChange={(e) => setQuantity(e.target.value)} className="h-10" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="e-meal">Meal</Label>
          <select id="e-meal" value={meal} onChange={(e) => setMeal(e.target.value as MealType)} className="h-10 rounded-lg border border-input bg-input/30 px-3 text-sm">
            {MEAL_TYPES.map((m) => (
              <option key={m} value={m}>
                {MEAL_LABELS[m]}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="rounded-xl bg-muted/50 p-3">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="text-muted-foreground">{manual ? "Corrected nutrition" : "Nutrition"}</span>
          <button
            type="button"
            className="text-primary hover:underline"
            onClick={() => {
              if (!manual) {
                setValues({
                  calories: String(Math.round(preview.calories * 10) / 10),
                  protein: String(Math.round(preview.protein * 10) / 10),
                  carbs: String(Math.round(preview.carbs * 10) / 10),
                  fat: String(Math.round(preview.fat * 10) / 10),
                });
              }
              setManual(!manual);
            }}
          >
            {manual ? "Scale from quantity" : "Correct values"}
          </button>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {(["calories", "protein", "carbs", "fat"] as const).map((k) =>
            manual ? (
              <div key={k} className="space-y-1">
                <Label htmlFor={`ev-${k}`} className="text-[11px] text-muted-foreground">
                  {k === "calories" ? "kcal" : `${k} g`}
                </Label>
                <Input id={`ev-${k}`} type="number" inputMode="decimal" step="any" min={0} value={values[k]} onChange={(e) => setValues((v) => ({ ...v, [k]: e.target.value }))} className="h-9" />
              </div>
            ) : (
              <div key={k} className="text-center">
                <p className="font-semibold tabular-nums">{fmt(preview[k], k === "calories" ? 0 : 1)}</p>
                <p className="text-[11px] text-muted-foreground">{k === "calories" ? "kcal" : k}</p>
              </div>
            ),
          )}
        </div>
      </div>
      <DialogFooter className="flex-row justify-between sm:justify-between">
        <Button type="button" variant="ghost" className="text-destructive hover:text-destructive" onClick={remove} disabled={pending}>
          <Trash2 /> Delete
        </Button>
        <Button type="submit" disabled={pending || !(qty > 0)}>
          {pending && <Loader2 className="animate-spin" />}
          Save
        </Button>
      </DialogFooter>
    </form>
  );
}

function SaveMealDialog({ meal, date, onClose }: { meal: MealType | null; date: string; onClose: () => void }) {
  const [name, setName] = useState("");
  const [pending, start] = useTransition();
  return (
    <Dialog
      open={!!meal}
      onOpenChange={(o) => {
        if (!o) {
          onClose();
          setName("");
        }
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!meal) return;
            start(async () => {
              const res = await saveMealFromDiary({ date, mealType: meal, name });
              if (res.ok) {
                toast.success(`Saved “${name}” — add it in one tap from Saved meals`);
                setName("");
                onClose();
              } else toast.error(res.error);
            });
          }}
          className="space-y-4"
        >
          <DialogHeader>
            <DialogTitle>Save as meal</DialogTitle>
            <DialogDescription>Save everything in {meal ? MEAL_LABELS[meal] : ""} so you can add it again with one tap.</DialogDescription>
          </DialogHeader>
          <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Usual breakfast" required className="h-10" />
          <DialogFooter>
            <Button type="submit" disabled={pending || !name.trim()}>
              {pending && <Loader2 className="animate-spin" />}
              Save meal
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
