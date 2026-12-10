import { Library } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { DateNav } from "@/components/diet/date-nav";
import { Diary } from "@/components/diet/diary";
import { MACRO_COLORS } from "@/components/shared/macro-indicator";
import { PageHeader } from "@/components/shared/page-header";
import { Panel } from "@/components/shared/panel";
import { ProgressBar } from "@/components/shared/progress-bar";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { getProfile } from "@/lib/data/dashboard";
import { getDiary, getSavedMeals } from "@/lib/data/diet";
import { isValidDateString } from "@/lib/utils/dates";
import { fmt } from "@/lib/utils/format";
import { sumMacros } from "@/lib/utils/nutrition";

export const metadata: Metadata = { title: "Diet" };

export default async function DietPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const user = await requireUser();
  const { date: dateParam } = await searchParams;
  const date = isValidDateString(dateParam) && dateParam <= user.today ? dateParam : user.today;

  const [profile, entries, savedMeals] = await Promise.all([
    getProfile(user.id),
    getDiary(user.id, date),
    getSavedMeals(user.id),
  ]);
  const totals = sumMacros(entries);
  const remaining = profile.calorieTarget !== null ? profile.calorieTarget - totals.calories : null;

  const macros = [
    { label: "Protein", value: totals.protein, target: profile.proteinTarget, color: MACRO_COLORS.protein },
    { label: "Carbs", value: totals.carbs, target: profile.carbTarget, color: MACRO_COLORS.carbs },
    { label: "Fat", value: totals.fat, target: profile.fatTarget, color: MACRO_COLORS.fat },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Diet"
        action={
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="icon-lg" aria-label="Foods and meals library">
              <Link href="/diet/library">
                <Library />
              </Link>
            </Button>
            <DateNav date={date} today={user.today} basePath="/diet" />
          </div>
        }
      />

      <Panel>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs text-muted-foreground">Calories</p>
            <p className="text-3xl font-semibold tabular-nums">
              {fmt(totals.calories, 0)}
              <span className="text-base font-normal text-muted-foreground"> / {profile.calorieTarget ?? "—"} kcal</span>
            </p>
          </div>
          {remaining !== null ? (
            <p className={`text-sm font-medium tabular-nums ${remaining < 0 ? "text-carbs" : "text-primary"}`}>
              {fmt(Math.abs(remaining), 0)} kcal {remaining < 0 ? "over" : "remaining"}
            </p>
          ) : (
            <Link href="/profile" className="text-sm text-primary hover:underline">
              Set a calorie target
            </Link>
          )}
        </div>
        <ProgressBar value={totals.calories} max={profile.calorieTarget} className="mt-3 h-2.5" />
        <div className="mt-5 grid grid-cols-3 gap-4 border-t border-border pt-4">
          {macros.map((m) => (
            <div key={m.label} className="min-w-0 space-y-1.5">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="size-2 rounded-full" style={{ backgroundColor: m.color }} />
                {m.label}
              </p>
              <p className="text-sm font-semibold tabular-nums">
                {fmt(m.value, 0)}
                <span className="font-normal text-muted-foreground"> / {m.target ?? "—"} g</span>
              </p>
              <ProgressBar value={m.value} max={m.target} color={m.color} className="h-1.5" />
              {m.target !== null && (
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {m.value <= m.target ? `${fmt(m.target - m.value, 0)} g left` : `${fmt(m.value - m.target, 0)} g over`}
                </p>
              )}
            </div>
          ))}
        </div>
      </Panel>

      <Diary key={date} entries={entries} date={date} savedMeals={savedMeals} />
    </div>
  );
}
