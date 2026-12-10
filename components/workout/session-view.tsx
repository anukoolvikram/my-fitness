"use client";

import { ArrowDown, ArrowUp, Check, Cloud, CloudOff, Flag, Loader2, MoreVertical, Plus, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { Panel } from "@/components/shared/panel";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  addExercise,
  addSet,
  deleteSet,
  discardWorkout,
  finishWorkout,
  removeExercise,
  reorderExercises,
  updateSet,
} from "@/lib/actions/workout";
import type { ActiveSession, SessionExercise, SessionSet } from "@/lib/data/workout";
import { cn } from "@/lib/utils";
import { fmt, formatDuration } from "@/lib/utils/format";
import { RestTimerBar, useRestTimer } from "./rest-timer";

type SaveState = "saved" | "saving" | "error";

export function SessionView({ session, knownExercises }: { session: ActiveSession; knownExercises: string[] }) {
  const router = useRouter();
  const [exercises, setExercises] = useState<SessionExercise[]>(session.exercises);
  const [elapsed, setElapsed] = useState(() => (Date.now() - new Date(session.startedAt).getTime()) / 1000);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [newExercise, setNewExercise] = useState("");
  const [busy, startBusy] = useTransition();
  const timer = useRestTimer(session.id);

  // Debounced autosave per set.
  const pendingTimers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const latest = useRef(new Map<number, SessionSet>());
  const inFlight = useRef(0);

  useEffect(() => {
    const t = setInterval(() => setElapsed((Date.now() - new Date(session.startedAt).getTime()) / 1000), 1000);
    return () => clearInterval(t);
  }, [session.startedAt]);

  const persist = useCallback(async (set: SessionSet) => {
    inFlight.current++;
    setSaveState("saving");
    const res = await updateSet({ id: set.id, weight: set.weight, reps: set.reps, completed: set.completed });
    inFlight.current--;
    if (!res.ok) {
      setSaveState("error");
      toast.error(res.error);
    } else if (inFlight.current === 0 && pendingTimers.current.size === 0) {
      setSaveState("saved");
    }
  }, []);

  const flush = useCallback(async () => {
    const jobs: Promise<void>[] = [];
    for (const [id, t] of pendingTimers.current) {
      clearTimeout(t);
      const s = latest.current.get(id);
      if (s) jobs.push(persist(s));
    }
    pendingTimers.current.clear();
    await Promise.all(jobs);
  }, [persist]);

  // Warn before leaving with unsaved edits.
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (pendingTimers.current.size || inFlight.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, []);

  const changeSet = (exerciseName: string, set: SessionSet, immediate = false) => {
    setExercises((list) =>
      list.map((e) => (e.name === exerciseName ? { ...e, sets: e.sets.map((s) => (s.id === set.id ? set : s)) } : e)),
    );
    latest.current.set(set.id, set);
    const existing = pendingTimers.current.get(set.id);
    if (existing) clearTimeout(existing);
    setSaveState("saving");
    if (immediate) {
      pendingTimers.current.delete(set.id);
      void persist(set);
    } else {
      pendingTimers.current.set(
        set.id,
        setTimeout(() => {
          pendingTimers.current.delete(set.id);
          void persist(set);
        }, 700),
      );
    }
  };

  const toggleComplete = (ex: SessionExercise, set: SessionSet, index: number) => {
    const completing = !set.completed;
    const prev = ex.previous[index] ?? ex.previous.at(-1);
    const next: SessionSet = {
      ...set,
      completed: completing,
      // Completing an empty set fills it from last time's numbers.
      weight: completing && set.weight === null ? (prev?.weight ?? null) : set.weight,
      reps: completing && set.reps === null ? (prev?.reps ?? null) : set.reps,
    };
    changeSet(ex.name, next, true);
    if (completing) timer.startTimer();
  };

  const onAddSet = (ex: SessionExercise) =>
    startBusy(async () => {
      await flush();
      const res = await addSet({ sessionId: session.id, exerciseName: ex.name });
      if (!res.ok) return void toast.error(res.error);
      setExercises((list) => list.map((e) => (e.name === ex.name ? { ...e, sets: [...e.sets, res.data] } : e)));
    });

  const onDeleteSet = (ex: SessionExercise, set: SessionSet) =>
    startBusy(async () => {
      const t = pendingTimers.current.get(set.id);
      if (t) clearTimeout(t);
      pendingTimers.current.delete(set.id);
      const res = await deleteSet({ id: set.id });
      if (!res.ok) return void toast.error(res.error);
      setExercises((list) =>
        list
          .map((e) =>
            e.name === ex.name
              ? {
                  ...e,
                  sets: e.sets
                    .filter((s) => s.id !== set.id)
                    .map((s) => (s.setNumber > set.setNumber ? { ...s, setNumber: s.setNumber - 1 } : s)),
                }
              : e,
          )
          .filter((e) => e.sets.length > 0),
      );
    });

  const onAddExercise = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newExercise.trim();
    if (!name) return;
    startBusy(async () => {
      const res = await addExercise({ sessionId: session.id, exerciseName: name });
      if (!res.ok) return void toast.error(res.error);
      setExercises((list) => [...list, { name, order: res.data.order, sets: [res.data.set], previous: res.data.previous }]);
      setNewExercise("");
    });
  };

  const onRemoveExercise = async (ex: SessionExercise) => {
    await flush();
    const res = await removeExercise({ sessionId: session.id, exerciseName: ex.name });
    if (!res.ok) return void toast.error(res.error);
    setExercises((list) => list.filter((e) => e.name !== ex.name));
  };

  const onMove = (index: number, dir: -1 | 1) => {
    const next = [...exercises];
    const [item] = next.splice(index, 1);
    next.splice(index + dir, 0, item);
    setExercises(next);
    startBusy(async () => {
      const res = await reorderExercises({ sessionId: session.id, names: next.map((e) => e.name) });
      if (!res.ok) toast.error(res.error);
    });
  };

  const onFinish = async () => {
    await flush();
    const res = await finishWorkout({ sessionId: session.id });
    if (!res.ok) return void toast.error(res.error);
    timer.stop();
    toast.success("Workout saved. Nice work! 💪");
    router.push("/workout/history");
  };

  const onDiscard = async () => {
    const res = await discardWorkout({ sessionId: session.id });
    if (!res.ok) return void toast.error(res.error);
    timer.stop();
    toast.success("Workout discarded");
    router.push("/workout");
  };

  const allSets = exercises.flatMap((e) => e.sets);
  const doneSets = allSets.filter((s) => s.completed);
  const volume = doneSets.reduce((v, s) => v + (s.weight ?? 0) * (s.reps ?? 0), 0);
  const incomplete = allSets.length - doneSets.length;

  return (
    <div className="space-y-4 pb-20">
      {/* Header */}
      <div className="sticky top-0 z-10 -mx-4 border-b border-border bg-background/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 md:-mx-8 md:px-8">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-semibold md:text-xl">{session.workoutName}</h1>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="font-medium text-foreground tabular-nums">{formatDuration(elapsed)}</span>
              <span className="tabular-nums">
                {doneSets.length}/{allSets.length} sets
              </span>
              <span className="tabular-nums">{fmt(volume, 0)} kg vol</span>
              <span className="flex items-center gap-1">
                {saveState === "saving" ? (
                  <>
                    <Loader2 className="size-3 animate-spin" /> Saving
                  </>
                ) : saveState === "error" ? (
                  <span className="flex items-center gap-1 text-destructive">
                    <CloudOff className="size-3" /> Not saved
                  </span>
                ) : (
                  <>
                    <Cloud className="size-3" /> Saved
                  </>
                )}
              </span>
            </div>
          </div>
          <ConfirmButton
            title="Finish workout?"
            description={
              incomplete
                ? `${incomplete} set(s) aren't marked complete. Empty sets are removed; sets with numbers are kept but don't count toward volume.`
                : "Your workout will be saved to history."
            }
            confirmLabel="Finish"
            destructive={false}
            onConfirm={onFinish}
          >
            <Button>
              <Flag /> Finish
            </Button>
          </ConfirmButton>
        </div>
      </div>

      {exercises.length === 0 && (
        <Panel className="text-center text-sm text-muted-foreground">No exercises yet. Add one below to get started.</Panel>
      )}

      {exercises.map((ex, exIndex) => {
        const done = ex.sets.filter((s) => s.completed).length;
        return (
          <Panel key={ex.name} className="p-4">
            <div className="mb-3 flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <h2 className="truncate font-semibold">{ex.name}</h2>
                <p className="text-xs text-muted-foreground">
                  {done}/{ex.sets.length} sets done
                  {ex.previous.length > 0 &&
                    ` · Last: ${ex.previous.map((p) => `${p.weight ?? 0}×${p.reps ?? 0}`).join(", ")}`}
                </p>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label={`Options for ${ex.name}`}>
                    <MoreVertical />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem disabled={exIndex === 0} onSelect={() => onMove(exIndex, -1)}>
                    <ArrowUp /> Move up
                  </DropdownMenuItem>
                  <DropdownMenuItem disabled={exIndex === exercises.length - 1} onSelect={() => onMove(exIndex, 1)}>
                    <ArrowDown /> Move down
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    onSelect={() => startBusy(() => onRemoveExercise(ex))}
                  >
                    <Trash2 /> Remove exercise
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="grid grid-cols-[28px_1fr_1fr_44px_32px] items-center gap-2 px-0.5 pb-1.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
              <span>Set</span>
              <span>Weight (kg)</span>
              <span>Reps</span>
              <span className="text-center">Done</span>
              <span />
            </div>
            <div className="space-y-1.5">
              {ex.sets.map((set, i) => {
                const prev = ex.previous[i];
                return (
                  <div
                    key={set.id}
                    className={cn(
                      "grid grid-cols-[28px_1fr_1fr_44px_32px] items-center gap-2 rounded-xl p-0.5 transition-colors",
                      set.completed && "bg-primary/[0.07]",
                    )}
                  >
                    <span className="text-center text-sm font-medium text-muted-foreground tabular-nums">{set.setNumber}</span>
                    <Input
                      type="number"
                      inputMode="decimal"
                      step="0.5"
                      min={0}
                      placeholder={prev?.weight != null ? String(prev.weight) : "–"}
                      value={set.weight ?? ""}
                      onChange={(e) => changeSet(ex.name, { ...set, weight: e.target.value === "" ? null : Number(e.target.value) })}
                      className="h-10 text-center tabular-nums"
                      aria-label={`Set ${set.setNumber} weight`}
                    />
                    <Input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      placeholder={prev?.reps != null ? String(prev.reps) : "–"}
                      value={set.reps ?? ""}
                      onChange={(e) =>
                        changeSet(ex.name, { ...set, reps: e.target.value === "" ? null : Math.round(Number(e.target.value)) })
                      }
                      className="h-10 text-center tabular-nums"
                      aria-label={`Set ${set.setNumber} reps`}
                    />
                    <button
                      type="button"
                      onClick={() => toggleComplete(ex, set, i)}
                      aria-pressed={set.completed}
                      aria-label={`Mark set ${set.setNumber} ${set.completed ? "not done" : "done"}`}
                      className={cn(
                        "mx-auto flex size-10 items-center justify-center rounded-xl border transition-colors",
                        set.completed
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-input text-muted-foreground hover:border-primary/60 hover:text-primary",
                      )}
                    >
                      <Check className="size-5" strokeWidth={3} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSet(ex, set)}
                      disabled={busy}
                      aria-label={`Delete set ${set.setNumber}`}
                      className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-destructive disabled:opacity-50"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                );
              })}
            </div>
            <Button variant="ghost" size="sm" className="mt-2 w-full text-primary" onClick={() => onAddSet(ex)} disabled={busy}>
              <Plus /> Add set
            </Button>
          </Panel>
        );
      })}

      <Panel className="p-4">
        <form onSubmit={onAddExercise} className="flex gap-2">
          <datalist id="session-exercises">
            {knownExercises
              .filter((n) => !exercises.some((e) => e.name === n))
              .map((n) => (
                <option key={n} value={n} />
              ))}
          </datalist>
          <Input
            value={newExercise}
            onChange={(e) => setNewExercise(e.target.value)}
            placeholder="Add an exercise…"
            list="session-exercises"
            className="h-10"
            aria-label="New exercise name"
          />
          <Button type="submit" variant="secondary" className="h-10" disabled={busy || !newExercise.trim()}>
            <Plus /> Add
          </Button>
        </form>
      </Panel>

      <div className="flex justify-center">
        <ConfirmButton
          title="Discard this workout?"
          description="All sets logged in this session will be deleted. This can't be undone."
          confirmLabel="Discard"
          onConfirm={onDiscard}
        >
          <Button variant="ghost" className="text-muted-foreground hover:text-destructive">
            <Trash2 /> Discard workout
          </Button>
        </ConfirmButton>
      </div>

      <RestTimerBar timer={timer} />
    </div>
  );
}
