"use client";

import { Calculator, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Panel } from "@/components/shared/panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateProfile } from "@/lib/actions/profile";

type Values = {
  displayName: string;
  age: string;
  gender: "" | "male" | "female" | "other";
  heightCm: string;
  currentWeight: string;
  targetWeight: string;
  calorieTarget: string;
  proteinTarget: string;
  carbTarget: string;
  fatTarget: string;
  waterTarget: string;
  stepTarget: string;
};

const s = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v));

export function ProfileForm({
  initial,
}: {
  initial: {
    displayName: string;
    age: number | null;
    gender: string | null;
    heightCm: number | null;
    currentWeight: number | null;
    targetWeight: number | null;
    calorieTarget: number | null;
    proteinTarget: number | null;
    carbTarget: number | null;
    fatTarget: number | null;
    waterTarget: number | null;
    stepTarget: number | null;
  };
}) {
  const form = useForm<Values>({
    defaultValues: {
      displayName: initial.displayName,
      age: s(initial.age),
      gender: (initial.gender ?? "") as Values["gender"],
      heightCm: s(initial.heightCm),
      currentWeight: s(initial.currentWeight),
      targetWeight: s(initial.targetWeight),
      calorieTarget: s(initial.calorieTarget),
      proteinTarget: s(initial.proteinTarget),
      carbTarget: s(initial.carbTarget),
      fatTarget: s(initial.fatTarget),
      waterTarget: s(initial.waterTarget),
      stepTarget: s(initial.stepTarget),
    },
  });
  const { register, handleSubmit, formState, setValue, getValues, setError } = form;

  const onSubmit = handleSubmit(async (values) => {
    const res = await updateProfile(values);
    if (res.ok) {
      toast.success("Profile saved");
      form.reset(values);
    } else {
      const [field] = res.error.split(":");
      if (field in values) setError(field as keyof Values, { message: res.error.split(": ").slice(1).join(": ") });
      toast.error(res.error);
    }
  });

  /** Mifflin-St Jeor BMR × 1.55 (moderately active), adjusted toward the goal weight. */
  const estimate = () => {
    const v = getValues();
    const weight = Number(v.currentWeight);
    const height = Number(v.heightCm);
    const age = Number(v.age);
    if (!weight || !height || !age) {
      toast.error("Enter age, height and current weight first");
      return;
    }
    const bmr = 10 * weight + 6.25 * height - 5 * age + (v.gender === "female" ? -161 : v.gender === "male" ? 5 : -78);
    let calories = bmr * 1.55;
    const target = Number(v.targetWeight);
    if (target && target < weight - 1) calories -= 400;
    else if (target && target > weight + 1) calories += 300;
    calories = Math.round(calories / 50) * 50;
    const protein = Math.round(weight * 1.8);
    const fat = Math.round((calories * 0.25) / 9);
    const carbs = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4));
    const opts = { shouldDirty: true };
    setValue("calorieTarget", String(calories), opts);
    setValue("proteinTarget", String(protein), opts);
    setValue("fatTarget", String(fat), opts);
    setValue("carbTarget", String(carbs), opts);
    if (!v.waterTarget) setValue("waterTarget", String(Math.round((weight * 35) / 250) * 250), opts);
    if (!v.stepTarget) setValue("stepTarget", "8000", opts);
    toast.info("Estimated targets filled in — review and save.");
  };

  const field = (name: keyof Values, label: string, props: React.ComponentProps<"input"> & { suffix?: string } = {}) => {
    const { suffix, ...inputProps } = props;
    const error = formState.errors[name]?.message;
    return (
      <div className="space-y-1.5">
        <Label htmlFor={name}>{label}</Label>
        <div className="relative">
          <Input
            id={name}
            type="number"
            inputMode="decimal"
            step="any"
            aria-invalid={!!error}
            className={suffix ? "h-10 pr-12" : "h-10"}
            {...inputProps}
            {...register(name)}
          />
          {suffix && (
            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">
              {suffix}
            </span>
          )}
        </div>
        {error && <p className="text-xs text-destructive">{error}</p>}
      </div>
    );
  };

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <Panel>
        <h2 className="mb-4 font-medium">About you</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="displayName">Display name</Label>
            <Input id="displayName" className="h-10" {...register("displayName", { required: "Required" })} />
            {formState.errors.displayName && <p className="text-xs text-destructive">{formState.errors.displayName.message}</p>}
          </div>
          {field("age", "Age", { inputMode: "numeric", suffix: "yrs" })}
          <div className="space-y-1.5">
            <Label htmlFor="gender">Gender (optional)</Label>
            <select
              id="gender"
              className="h-10 w-full rounded-lg border border-input bg-input/30 px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              {...register("gender")}
            >
              <option value="">Prefer not to say</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </div>
          {field("heightCm", "Height", { suffix: "cm" })}
          {field("currentWeight", "Current weight", { suffix: "kg" })}
          {field("targetWeight", "Target weight", { suffix: "kg" })}
        </div>
      </Panel>

      <Panel>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-medium">Daily targets</h2>
          <Button type="button" variant="outline" size="sm" onClick={estimate}>
            <Calculator /> Estimate from my stats
          </Button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {field("calorieTarget", "Calories", { inputMode: "numeric", suffix: "kcal" })}
          {field("proteinTarget", "Protein", { inputMode: "numeric", suffix: "g" })}
          {field("carbTarget", "Carbs", { inputMode: "numeric", suffix: "g" })}
          {field("fatTarget", "Fat", { inputMode: "numeric", suffix: "g" })}
          {field("waterTarget", "Water", { inputMode: "numeric", suffix: "ml" })}
          {field("stepTarget", "Steps", { inputMode: "numeric", suffix: "steps" })}
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          Estimates use the Mifflin-St Jeor formula for a moderately active person and are only a starting point.
        </p>
      </Panel>

      <div className="sticky bottom-20 z-10 flex justify-end md:bottom-4">
        <Button type="submit" size="lg" className="h-11 px-6 shadow-lg" disabled={formState.isSubmitting || !formState.isDirty}>
          {formState.isSubmitting && <Loader2 className="animate-spin" />}
          Save changes
        </Button>
      </div>
    </form>
  );
}
