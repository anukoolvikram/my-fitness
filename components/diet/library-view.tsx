"use client";

import { Apple, BookmarkPlus, Loader2, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { EmptyState } from "@/components/shared/empty-state";
import { Panel } from "@/components/shared/panel";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { deleteFood, deleteSavedMeal, saveSavedMeal } from "@/lib/actions/diet";
import type { Food, SavedMeal } from "@/lib/data/diet";
import { fmt } from "@/lib/utils/format";
import { servingLabel, sumMacros } from "@/lib/utils/nutrition";
import { FoodForm } from "./food-form";
import { FoodQuantityForm, FoodSearch, SourceBadge } from "./food-picker";

export function LibraryView({
  myFoods,
  starterFoods,
  savedMeals,
  initialTab,
}: {
  myFoods: Food[];
  starterFoods: Food[];
  savedMeals: SavedMeal[];
  initialTab: string;
}) {
  const router = useRouter();
  const [editingFood, setEditingFood] = useState<Food | "new" | null>(null);
  const [editingMeal, setEditingMeal] = useState<SavedMeal | "new" | null>(null);
  const [filter, setFilter] = useState("");

  const filteredStarter = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return q ? starterFoods.filter((f) => f.name.toLowerCase().includes(q) || f.category?.toLowerCase().includes(q)) : starterFoods;
  }, [filter, starterFoods]);

  return (
    <>
      <Tabs defaultValue={initialTab}>
        <TabsList>
          <TabsTrigger value="foods">My foods</TabsTrigger>
          <TabsTrigger value="meals">Saved meals</TabsTrigger>
          <TabsTrigger value="database">Food database</TabsTrigger>
        </TabsList>

        <TabsContent value="foods" className="pt-4">
          <div className="mb-3 flex justify-end">
            <Button onClick={() => setEditingFood("new")}>
              <Plus /> New custom food
            </Button>
          </div>
          {myFoods.length ? (
            <FoodList foods={myFoods} onEdit={setEditingFood} deletable />
          ) : (
            <EmptyState
              icon={Apple}
              title="No custom foods yet"
              description="Add foods you eat often — homemade dishes, protein bars, your brand of milk — with their nutrition per 100 g or per serving."
              action={<Button onClick={() => setEditingFood("new")}>Create custom food</Button>}
            />
          )}
        </TabsContent>

        <TabsContent value="meals" className="pt-4">
          <div className="mb-3 flex justify-end">
            <Button onClick={() => setEditingMeal("new")}>
              <Plus /> New saved meal
            </Button>
          </div>
          {savedMeals.length ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {savedMeals.map((m) => (
                <Panel key={m.id} className="p-4">
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{m.name}</p>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {fmt(m.calories, 0)} kcal · {fmt(m.protein, 0)} g protein · {m.items.length} items
                      </p>
                    </div>
                    <div className="flex shrink-0">
                      <Button variant="ghost" size="icon" aria-label={`Edit ${m.name}`} onClick={() => setEditingMeal(m)}>
                        <Pencil />
                      </Button>
                      <ConfirmButton
                        title={`Delete “${m.name}”?`}
                        description="Diary entries already logged from this meal are kept."
                        onConfirm={async () => {
                          const res = await deleteSavedMeal({ id: m.id });
                          if (res.ok) toast.success("Meal deleted");
                          else toast.error(res.error);
                        }}
                      >
                        <Button variant="ghost" size="icon" aria-label={`Delete ${m.name}`} className="text-muted-foreground hover:text-destructive">
                          <Trash2 />
                        </Button>
                      </ConfirmButton>
                    </div>
                  </div>
                  <ul className="space-y-0.5 text-sm text-muted-foreground">
                    {m.items.map((i, idx) => (
                      <li key={idx} className="flex justify-between gap-2">
                        <span className="truncate">
                          {i.foodName} <span className="text-xs">· {fmt(i.quantity, 2)} {i.unit}</span>
                        </span>
                        <span className="shrink-0 tabular-nums">{fmt(i.calories, 0)} kcal</span>
                      </li>
                    ))}
                  </ul>
                </Panel>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={BookmarkPlus}
              title="No saved meals"
              description="Combine foods you often eat together (e.g. “Usual breakfast”) and add them to your diary with one tap."
              action={<Button onClick={() => setEditingMeal("new")}>Build a meal</Button>}
            />
          )}
        </TabsContent>

        <TabsContent value="database" className="pt-4">
          <p className="mb-3 text-sm text-muted-foreground">
            Shared starter foods with approximate values from USDA FoodData Central and IFCT 2017. Home-cooked dishes vary by recipe — correct
            them here or per entry when logging.
          </p>
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter foods" className="h-10 pl-9" />
          </div>
          <FoodList foods={filteredStarter} onEdit={setEditingFood} />
        </TabsContent>
      </Tabs>

      <Dialog open={editingFood !== null} onOpenChange={(o) => !o && setEditingFood(null)}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingFood === "new" ? "New custom food" : "Edit food"}</DialogTitle>
            <DialogDescription>Enter nutrition for the reference amount (e.g. per 100 g or per 1 piece).</DialogDescription>
          </DialogHeader>
          {editingFood !== null && (
            <FoodForm
              food={editingFood === "new" ? undefined : editingFood}
              onCancel={() => setEditingFood(null)}
              onSaved={() => {
                setEditingFood(null);
                router.refresh();
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={editingMeal !== null} onOpenChange={(o) => !o && setEditingMeal(null)}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
          {editingMeal !== null && (
            <SavedMealEditor meal={editingMeal === "new" ? undefined : editingMeal} onDone={() => setEditingMeal(null)} />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function FoodList({ foods, onEdit, deletable }: { foods: Food[]; onEdit: (f: Food) => void; deletable?: boolean }) {
  if (!foods.length) return <p className="py-6 text-center text-sm text-muted-foreground">No foods match.</p>;
  return (
    <Panel className="p-2">
      <ul className="divide-y divide-border">
        {foods.map((f) => (
          <li key={f.id} className="flex items-center gap-3 px-2 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-sm font-medium">
                <span className="truncate">{f.name}</span>
                <SourceBadge source={f.source} />
              </p>
              <p className="truncate text-xs text-muted-foreground tabular-nums">
                per {servingLabel(f)}: {fmt(f.calories, 0)} kcal · P {fmt(f.protein)} · C {fmt(f.carbs)} · F {fmt(f.fat)}
                {f.householdUnit && ` · 1 ${f.householdUnit}`}
              </p>
            </div>
            <Button variant="ghost" size="icon" aria-label={`Edit ${f.name}`} onClick={() => onEdit(f)}>
              <Pencil />
            </Button>
            {deletable && (
              <ConfirmButton
                title={`Delete “${f.name}”?`}
                description="Past diary entries keep their nutrition values."
                onConfirm={async () => {
                  const res = await deleteFood({ id: f.id });
                  if (res.ok) toast.success("Food deleted");
                  else toast.error(res.error);
                }}
              >
                <Button variant="ghost" size="icon" aria-label={`Delete ${f.name}`} className="text-muted-foreground hover:text-destructive">
                  <Trash2 />
                </Button>
              </ConfirmButton>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

type Item = SavedMeal["items"][number];

function SavedMealEditor({ meal, onDone }: { meal?: SavedMeal; onDone: () => void }) {
  const [name, setName] = useState(meal?.name ?? "");
  const [items, setItems] = useState<Item[]>(meal?.items ?? []);
  const [picking, setPicking] = useState<Food | "search" | null>(meal ? null : "search");
  const [pending, start] = useTransition();
  const total = sumMacros(items);

  const scaleItem = (index: number, quantity: number) =>
    setItems((list) =>
      list.map((it, i) => {
        if (i !== index || !(quantity > 0) || !(it.quantity > 0)) return it;
        const f = quantity / it.quantity;
        return { ...it, quantity, calories: it.calories * f, protein: it.protein * f, carbs: it.carbs * f, fat: it.fat * f };
      }),
    );

  const save = () =>
    start(async () => {
      const res = await saveSavedMeal({
        id: meal?.id,
        name,
        items: items.map((i) => ({
          foodId: i.foodId,
          foodName: i.foodName,
          quantity: i.quantity,
          unit: i.unit,
          calories: i.calories,
          protein: i.protein,
          carbs: i.carbs,
          fat: i.fat,
          source: (["database", "custom", "manual", "edited"].includes(i.source) ? i.source : "database") as "database",
        })),
      });
      if (res.ok) {
        toast.success("Meal saved");
        onDone();
      } else toast.error(res.error);
    });

  return (
    <div className="space-y-4">
      <DialogHeader>
        <DialogTitle>{meal ? "Edit saved meal" : "New saved meal"}</DialogTitle>
        <DialogDescription>Combine foods you usually eat together.</DialogDescription>
      </DialogHeader>
      <div className="space-y-1.5">
        <Label htmlFor="meal-name">Meal name</Label>
        <Input id="meal-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Usual breakfast" className="h-10" />
      </div>

      {picking === "search" ? (
        <div className="rounded-xl border border-border p-3">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-medium">Add a food</p>
            {items.length > 0 && (
              <Button variant="ghost" size="icon-sm" aria-label="Close search" onClick={() => setPicking(null)}>
                <X />
              </Button>
            )}
          </div>
          <FoodSearch onSelect={setPicking} />
        </div>
      ) : picking ? (
        <div className="rounded-xl border border-border p-3">
          <FoodQuantityForm
            food={picking}
            onBack={() => setPicking("search")}
            submitLabel="Add to meal"
            onSubmit={(r) => {
              setItems((list) => [
                ...list,
                {
                  foodId: picking.id,
                  foodName: picking.name,
                  quantity: r.quantity,
                  unit: r.unit,
                  ...r.macros,
                  source: r.override ? "edited" : picking.isMine ? "custom" : "database",
                },
              ]);
              setPicking(null);
            }}
          />
        </div>
      ) : (
        <>
          <ul className="divide-y divide-border rounded-xl border border-border">
            {items.map((it, i) => (
              <li key={`${i}-${it.foodName}-${it.quantity}`} className="flex items-center gap-2 p-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{it.foodName}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {fmt(it.calories, 0)} kcal · P {fmt(it.protein)} · C {fmt(it.carbs)} · F {fmt(it.fat)}
                  </p>
                </div>
                <Input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min={0}
                  defaultValue={it.quantity}
                  onBlur={(e) => scaleItem(i, Number(e.target.value))}
                  className="h-9 w-20"
                  aria-label={`${it.foodName} quantity`}
                />
                <span className="w-16 truncate text-xs text-muted-foreground">{it.unit}</span>
                <Button variant="ghost" size="icon-sm" aria-label={`Remove ${it.foodName}`} onClick={() => setItems((l) => l.filter((_, x) => x !== i))}>
                  <Trash2 />
                </Button>
              </li>
            ))}
            {items.length === 0 && <li className="p-4 text-center text-sm text-muted-foreground">No foods yet</li>}
          </ul>
          <Button variant="outline" className="w-full" onClick={() => setPicking("search")}>
            <Plus /> Add food
          </Button>
        </>
      )}

      <div className="flex items-center justify-between border-t border-border pt-4">
        <p className="text-sm text-muted-foreground tabular-nums">
          Total: <span className="font-medium text-foreground">{fmt(total.calories, 0)} kcal</span> · {fmt(total.protein, 0)} g protein
        </p>
        <Button onClick={save} disabled={pending || !name.trim() || items.length === 0}>
          {pending && <Loader2 className="animate-spin" />}
          Save meal
        </Button>
      </div>
    </div>
  );
}
