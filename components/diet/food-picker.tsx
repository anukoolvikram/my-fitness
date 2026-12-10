"use client";

import { ArrowLeft, Info, Loader2, Pencil, Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { searchFoods } from "@/lib/actions/diet";
import type { Food } from "@/lib/data/diet";
import { cn } from "@/lib/utils";
import { fmt } from "@/lib/utils/format";
import { scaleFood, servingLabel, unitLabel, type Macros, type UnitMode } from "@/lib/utils/nutrition";

export function SourceBadge({ source, className }: { source: "reference" | "custom"; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-md px-1.5 py-0.5 text-[10px] font-medium",
        source === "reference" ? "bg-protein/12 text-protein" : "bg-primary/12 text-primary",
        className,
      )}
    >
      {source === "reference" ? "Reference · approx." : "Custom"}
    </span>
  );
}

/** Search box + results. Shows frequently used foods when the query is empty. */
export function FoodSearch({ onSelect, autoFocus = true }: { onSelect: (food: Food) => void; autoFocus?: boolean }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Food[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  useEffect(() => {
    const id = ++requestId.current;
    const t = setTimeout(async () => {
      const res = await searchFoods({ query });
      if (id !== requestId.current) return; // a newer search started
      setLoading(false);
      if (res.ok) {
        setResults(res.data);
        setError(null);
      } else setError(res.error);
    }, query ? 250 : 0);
    return () => clearTimeout(t);
  }, [query]);

  return (
    <div className="flex min-h-0 flex-col gap-3">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          autoFocus={autoFocus}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setLoading(true);
          }}
          placeholder="Search foods — e.g. dosa, paneer, banana"
          className="h-11 pl-9"
          aria-label="Search foods"
        />
        {loading && <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
      </div>
      <p className="text-xs text-muted-foreground">{query ? "Results" : "Frequently used"}</p>
      <div className="-mx-1 max-h-[45vh] min-h-24 overflow-y-auto px-1">
        {error && <p className="py-6 text-center text-sm text-destructive">{error}</p>}
        {!error && results && results.length === 0 && !loading && (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {query ? "No foods found. Try another name, or add it as a custom food." : "Foods you log often will appear here. Start typing to search."}
          </p>
        )}
        <ul className="space-y-1">
          {results?.map((f) => (
            <li key={f.id}>
              <button
                type="button"
                onClick={() => onSelect(f)}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-muted/70"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{f.name}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {servingLabel(f)} · {fmt(f.calories, 0)} kcal · P {fmt(f.protein)} · C {fmt(f.carbs)} · F {fmt(f.fat)}
                  </p>
                </div>
                <SourceBadge source={f.source} />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export type QuantityResult = {
  quantity: number;
  unitMode: UnitMode;
  unit: string;
  macros: Macros;
  /** Set when the user corrected the calculated nutrition by hand. */
  override?: Macros;
};

/** Pick a quantity of a food; nutrition recalculates live and can be corrected manually. */
export function FoodQuantityForm({
  food,
  onBack,
  onSubmit,
  submitLabel,
  pending,
  children,
}: {
  food: Food;
  onBack?: () => void;
  onSubmit: (r: QuantityResult) => void;
  submitLabel: string;
  pending?: boolean;
  children?: React.ReactNode;
}) {
  const [unitMode, setUnitMode] = useState<UnitMode>(food.householdUnit ? "household" : "base");
  const [quantity, setQuantity] = useState(() => (food.householdUnit || food.servingSize === 1 ? "1" : String(food.servingSize)));
  const [editing, setEditing] = useState(false);
  const qty = Number(quantity);
  const valid = Number.isFinite(qty) && qty > 0;
  const computed = useMemo(() => scaleFood(food, valid ? qty : 0, unitMode), [food, qty, valid, unitMode]);
  const [manual, setManual] = useState<Record<keyof Macros, string>>({ calories: "", protein: "", carbs: "", fat: "" });

  const startEditing = () => {
    setManual({
      calories: String(computed.calories),
      protein: String(computed.protein),
      carbs: String(computed.carbs),
      fat: String(computed.fat),
    });
    setEditing(true);
  };

  const shown: Macros = editing
    ? { calories: Number(manual.calories) || 0, protein: Number(manual.protein) || 0, carbs: Number(manual.carbs) || 0, fat: Number(manual.fat) || 0 }
    : computed;

  const changeUnit = (mode: UnitMode) => {
    if (mode === unitMode) return;
    // Convert the current amount so the portion stays the same.
    if (valid && food.householdSize) {
      const next = mode === "household" ? qty / food.householdSize : qty * food.householdSize;
      setQuantity(String(Math.round(next * 100) / 100));
    }
    setUnitMode(mode);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        onSubmit({
          quantity: qty,
          unitMode,
          unit: unitLabel(food, unitMode),
          macros: shown,
          override: editing ? shown : undefined,
        });
      }}
      className="space-y-4"
    >
      <div className="flex items-start gap-2">
        {onBack && (
          <Button type="button" variant="ghost" size="icon" onClick={onBack} aria-label="Back to search" className="-ml-2">
            <ArrowLeft />
          </Button>
        )}
        <div className="min-w-0 flex-1">
          <p className="font-medium">{food.name}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <SourceBadge source={food.source} />
            <span>
              per {servingLabel(food)}: {fmt(food.calories, 0)} kcal
            </span>
          </div>
          {food.sourceNote && (
            <p className="mt-1.5 flex items-start gap-1 text-[11px] text-muted-foreground">
              <Info className="mt-px size-3 shrink-0" /> {food.sourceNote}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-[1fr_auto] gap-2">
        <div className="space-y-1.5">
          <Label htmlFor="qty">Quantity</Label>
          <Input
            id="qty"
            type="number"
            inputMode="decimal"
            step="any"
            min={0}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="h-11 text-base"
            autoFocus
            aria-invalid={!valid}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Unit</Label>
          <div className="flex h-11 rounded-lg border border-input p-1">
            {(["base", "household"] as const)
              .filter((m) => m === "base" || food.householdUnit)
              .map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => changeUnit(m)}
                  className={cn(
                    "max-w-40 truncate rounded-md px-2.5 text-sm transition-colors",
                    unitMode === m ? "bg-primary/15 font-medium text-primary" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {unitLabel(food, m)}
                </button>
              ))}
          </div>
        </div>
      </div>

      <div className="rounded-xl bg-muted/50 p-3">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-xs text-muted-foreground">{editing ? "Corrected nutrition" : "Calculated nutrition"}</p>
          {editing ? (
            <button type="button" className="text-xs text-primary hover:underline" onClick={() => setEditing(false)}>
              Use calculated
            </button>
          ) : (
            <button type="button" className="flex items-center gap-1 text-xs text-primary hover:underline" onClick={startEditing}>
              <Pencil className="size-3" /> Correct values
            </button>
          )}
        </div>
        {editing ? (
          <div className="grid grid-cols-4 gap-2">
            {(["calories", "protein", "carbs", "fat"] as const).map((k) => (
              <div key={k} className="space-y-1">
                <Label htmlFor={`m-${k}`} className="text-[11px] text-muted-foreground capitalize">
                  {k === "calories" ? "kcal" : `${k} g`}
                </Label>
                <Input
                  id={`m-${k}`}
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min={0}
                  value={manual[k]}
                  onChange={(e) => setManual((m) => ({ ...m, [k]: e.target.value }))}
                  className="h-9"
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-2 text-center">
            <MacroStat label="kcal" value={shown.calories} digits={0} />
            <MacroStat label="Protein" value={shown.protein} color="var(--protein)" />
            <MacroStat label="Carbs" value={shown.carbs} color="var(--carbs)" />
            <MacroStat label="Fat" value={shown.fat} color="var(--fat)" />
          </div>
        )}
      </div>

      {children}

      <Button type="submit" className="h-11 w-full" disabled={!valid || pending}>
        {pending && <Loader2 className="animate-spin" />}
        {submitLabel}
      </Button>
    </form>
  );
}

function MacroStat({ label, value, color, digits = 1 }: { label: string; value: number; color?: string; digits?: number }) {
  return (
    <div>
      <p className="text-base font-semibold tabular-nums" style={color ? { color } : undefined}>
        {fmt(value, digits)}
      </p>
      <p className="text-[11px] text-muted-foreground">{label}</p>
    </div>
  );
}
