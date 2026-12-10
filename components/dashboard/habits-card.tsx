"use client";

import { Check, ListChecks, Footprints } from "lucide-react";
import { useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";
import { Panel, PanelTitle } from "@/components/shared/panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { setHabit, setSteps } from "@/lib/actions/daily";
import { cn } from "@/lib/utils";

export type HabitView = {
  key: "workout" | "protein" | "steps" | "water";
  label: string;
  /** Met automatically from today's data. */
  auto: boolean;
  manual: boolean;
  detail?: string;
};

export function HabitsCard({ habits, steps, stepTarget }: { habits: HabitView[]; steps: number | null; stepTarget: number | null }) {
  const [optimistic, setOptimistic] = useOptimistic(
    habits,
    (state, update: { key: string; completed: boolean }) =>
      state.map((h) => (h.key === update.key ? { ...h, manual: update.completed } : h)),
  );
  const [, start] = useTransition();
  const [stepInput, setStepInput] = useState(steps?.toString() ?? "");
  const [savingSteps, startSteps] = useTransition();

  const toggle = (h: HabitView) => {
    if (h.auto) return;
    start(async () => {
      setOptimistic({ key: h.key, completed: !h.manual });
      const res = await setHabit({ habit: h.key, completed: !h.manual });
      if (!res.ok) toast.error(res.error);
    });
  };

  const saveSteps = (e: React.FormEvent) => {
    e.preventDefault();
    startSteps(async () => {
      const res = await setSteps({ steps: Number(stepInput || 0) });
      if (res.ok) toast.success("Steps saved");
      else toast.error(res.error);
    });
  };

  const done = optimistic.filter((h) => h.auto || h.manual).length;

  return (
    <Panel>
      <PanelTitle icon={ListChecks} action={<span className="text-xs text-muted-foreground tabular-nums">{done}/{optimistic.length} done</span>}>
        Daily habits
      </PanelTitle>
      <ul className="space-y-1">
        {optimistic.map((h) => {
          const checked = h.auto || h.manual;
          return (
            <li key={h.key}>
              <button
                type="button"
                onClick={() => toggle(h)}
                aria-pressed={checked}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors",
                  !h.auto && "hover:bg-muted/60",
                  h.auto && "cursor-default",
                )}
              >
                <span
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-lg border transition-colors",
                    checked ? "border-primary bg-primary text-primary-foreground" : "border-input",
                  )}
                >
                  {checked && <Check className="size-4" strokeWidth={3} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block text-sm", checked && "text-muted-foreground line-through decoration-muted-foreground/50")}>
                    {h.label}
                  </span>
                  {h.detail && <span className="block text-xs text-muted-foreground">{h.detail}</span>}
                </span>
                {h.auto && <span className="text-[11px] font-medium text-primary">Auto</span>}
              </button>
            </li>
          );
        })}
      </ul>
      <form onSubmit={saveSteps} className="mt-4 flex items-center gap-2 border-t border-border pt-4">
        <Footprints className="size-4 shrink-0 text-muted-foreground" />
        <Input
          type="number"
          inputMode="numeric"
          min={0}
          placeholder="Steps today"
          value={stepInput}
          onChange={(e) => setStepInput(e.target.value)}
          className="h-9 max-w-48"
          aria-label="Steps today"
        />
        <Button type="submit" variant="secondary" disabled={savingSteps} className="h-9">
          Save
        </Button>
        {stepTarget ? <span className="hidden text-xs whitespace-nowrap text-muted-foreground sm:inline">/ {stepTarget.toLocaleString()}</span> : null}
      </form>
    </Panel>
  );
}
