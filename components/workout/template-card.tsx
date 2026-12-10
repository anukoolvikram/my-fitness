"use client";

import { Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { Panel } from "@/components/shared/panel";
import { Button } from "@/components/ui/button";
import { deleteTemplate } from "@/lib/actions/workout";
import type { Template } from "@/lib/data/workout";
import { cn } from "@/lib/utils";
import { StartWorkoutButton } from "./start-workout-button";
import { TYPE_STYLES, WORKOUT_TYPES } from "./workout-types";

export function TemplateCard({ template, canStart }: { template: Template; canStart: boolean }) {
  const totalSets = template.exercises.reduce((s, e) => s + e.targetSets, 0);
  return (
    <Panel className="flex flex-col">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate font-semibold">{template.name}</h3>
          <p className="text-xs text-muted-foreground">
            {template.exercises.length} exercises · {totalSets} sets · ~{Math.round(totalSets * 2.5 + 5)} min
          </p>
        </div>
        <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", TYPE_STYLES[template.workoutType] ?? TYPE_STYLES.custom)}>
          {WORKOUT_TYPES.find((t) => t.value === template.workoutType)?.label ?? "Custom"}
        </span>
      </div>
      <ul className="mb-4 space-y-1 text-sm text-muted-foreground">
        {template.exercises.slice(0, 6).map((e, i) => (
          <li key={i} className="flex justify-between gap-2">
            <span className="truncate">{e.exerciseName}</span>
            <span className="shrink-0 tabular-nums">
              {e.targetSets} × {e.targetReps}
            </span>
          </li>
        ))}
        {template.exercises.length > 6 && <li className="text-xs">+{template.exercises.length - 6} more</li>}
        {template.exercises.length === 0 && <li className="text-xs">No exercises yet</li>}
      </ul>
      <div className="mt-auto flex gap-2">
        {canStart && <StartWorkoutButton templateId={template.id} label="Start" className="flex-1" />}
        <Button asChild variant="outline" size="icon" aria-label={`Edit ${template.name}`}>
          <Link href={`/workout/templates/${template.id}`}>
            <Pencil />
          </Link>
        </Button>
        <ConfirmButton
          title={`Delete “${template.name}”?`}
          description="Past workouts stay in your history. Days using this template become rest days."
          onConfirm={async () => {
            const res = await deleteTemplate({ id: template.id });
            if (res.ok) toast.success("Template deleted");
            else toast.error(res.error);
          }}
        >
          <Button variant="outline" size="icon" aria-label={`Delete ${template.name}`} className="text-muted-foreground hover:text-destructive">
            <Trash2 />
          </Button>
        </ConfirmButton>
      </div>
    </Panel>
  );
}
