"use client";

import { ArrowDown, ArrowUp, Loader2, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Panel } from "@/components/shared/panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveTemplate } from "@/lib/actions/workout";
import { WORKOUT_TYPES } from "./workout-types";

type Exercise = { key: number; exerciseName: string; targetSets: number; targetReps: string };

let nextKey = 1;

export function TemplateEditor({
  template,
  knownExercises,
}: {
  template?: { id: number; name: string; workoutType: string; exercises: Omit<Exercise, "key">[] };
  knownExercises: string[];
}) {
  const router = useRouter();
  const [name, setName] = useState(template?.name ?? "");
  const [type, setType] = useState(template?.workoutType ?? "custom");
  const [exercises, setExercises] = useState<Exercise[]>(
    template?.exercises.map((e) => ({ ...e, key: nextKey++ })) ?? [
      { key: nextKey++, exerciseName: "", targetSets: 3, targetReps: "8-12" },
    ],
  );
  const [pending, start] = useTransition();

  const update = (key: number, patch: Partial<Exercise>) =>
    setExercises((list) => list.map((e) => (e.key === key ? { ...e, ...patch } : e)));
  const move = (index: number, dir: -1 | 1) =>
    setExercises((list) => {
      const next = [...list];
      const [item] = next.splice(index, 1);
      next.splice(index + dir, 0, item);
      return next;
    });

  const save = () =>
    start(async () => {
      const res = await saveTemplate({
        id: template?.id,
        name,
        workoutType: type as "push",
        exercises: exercises
          .filter((e) => e.exerciseName.trim())
          .map(({ exerciseName, targetSets, targetReps }) => ({ exerciseName, targetSets, targetReps })),
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Template saved");
      router.push("/workout");
    });

  return (
    <div className="space-y-5">
      <Panel className="grid gap-4 sm:grid-cols-[1fr_200px]">
        <div className="space-y-1.5">
          <Label htmlFor="tpl-name">Template name</Label>
          <Input id="tpl-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Upper Body" className="h-10" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="tpl-type">Workout type</Label>
          <select
            id="tpl-type"
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="h-10 w-full rounded-lg border border-input bg-input/30 px-3 text-sm outline-none focus-visible:border-ring"
          >
            {WORKOUT_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
      </Panel>

      <Panel>
        <h2 className="mb-4 font-medium">Exercises</h2>
        <datalist id="known-exercises">
          {knownExercises.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
        <div className="space-y-3">
          <div className="hidden grid-cols-[1fr_80px_90px_auto] gap-2 px-1 text-xs text-muted-foreground sm:grid">
            <span>Exercise</span>
            <span>Sets</span>
            <span>Reps</span>
          </div>
          {exercises.map((e, i) => (
            <div key={e.key} className="grid grid-cols-[1fr_auto] gap-2 rounded-xl border border-border p-2.5 sm:grid-cols-[1fr_80px_90px_auto] sm:border-0 sm:p-0">
              <Input
                value={e.exerciseName}
                onChange={(ev) => update(e.key, { exerciseName: ev.target.value })}
                placeholder="Exercise name"
                list="known-exercises"
                className="col-span-2 h-10 sm:col-span-1"
                aria-label="Exercise name"
              />
              <div className="flex items-center gap-2 sm:contents">
                <Input
                  type="number"
                  min={1}
                  max={20}
                  value={e.targetSets}
                  onChange={(ev) => update(e.key, { targetSets: Number(ev.target.value) })}
                  className="h-10 w-20"
                  aria-label="Target sets"
                />
                <span className="text-xs text-muted-foreground sm:hidden">sets ×</span>
                <Input
                  value={e.targetReps}
                  onChange={(ev) => update(e.key, { targetReps: ev.target.value })}
                  className="h-10 w-[90px]"
                  aria-label="Target reps"
                />
              </div>
              <div className="flex items-center justify-end">
                <Button variant="ghost" size="icon" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowUp />
                </Button>
                <Button variant="ghost" size="icon" aria-label="Move down" disabled={i === exercises.length - 1} onClick={() => move(i, 1)}>
                  <ArrowDown />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Remove exercise"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => setExercises((list) => list.filter((x) => x.key !== e.key))}
                >
                  <Trash2 />
                </Button>
              </div>
            </div>
          ))}
        </div>
        <Button
          variant="outline"
          className="mt-4 w-full"
          onClick={() => setExercises((l) => [...l, { key: nextKey++, exerciseName: "", targetSets: 3, targetReps: "8-12" }])}
        >
          <Plus /> Add exercise
        </Button>
      </Panel>

      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button onClick={save} disabled={pending || !name.trim()}>
          {pending && <Loader2 className="animate-spin" />}
          Save template
        </Button>
      </div>
    </div>
  );
}
