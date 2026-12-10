"use client";

import { ChevronDown, Clock, Dumbbell, Layers, Trash2, Weight } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { Panel } from "@/components/shared/panel";
import { Button } from "@/components/ui/button";
import { deleteSession } from "@/lib/actions/workout";
import type { HistoryItem } from "@/lib/data/workout";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/utils/dates";
import { fmt, formatMinutes } from "@/lib/utils/format";
import { TYPE_STYLES } from "./workout-types";

export function HistoryList({ items }: { items: HistoryItem[] }) {
  const [open, setOpen] = useState<number | null>(items[0]?.id ?? null);
  return (
    <div className="space-y-3">
      {items.map((w) => {
        const expanded = open === w.id;
        return (
          <Panel key={w.id} className="p-0">
            <button
              type="button"
              onClick={() => setOpen(expanded ? null : w.id)}
              className="flex w-full items-center gap-3 p-4 text-left"
              aria-expanded={expanded}
            >
              <div className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", TYPE_STYLES[w.workoutType] ?? TYPE_STYLES.custom)}>
                <Dumbbell className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{w.workoutName}</p>
                <p className="text-xs text-muted-foreground">{formatDate(w.date, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</p>
              </div>
              <div className="hidden gap-5 text-sm text-muted-foreground sm:flex">
                <span className="flex items-center gap-1.5 tabular-nums">
                  <Clock className="size-4" /> {formatMinutes(w.durationSeconds)}
                </span>
                <span className="flex items-center gap-1.5 tabular-nums">
                  <Layers className="size-4" /> {w.totalSets} sets
                </span>
                <span className="flex items-center gap-1.5 tabular-nums">
                  <Weight className="size-4" /> {fmt(w.volume, 0)} kg
                </span>
              </div>
              <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", expanded && "rotate-180")} />
            </button>
            {expanded && (
              <div className="border-t border-border px-4 pt-3 pb-4">
                <div className="mb-3 flex gap-4 text-xs text-muted-foreground sm:hidden">
                  <span>{formatMinutes(w.durationSeconds)}</span>
                  <span>{w.totalSets} sets</span>
                  <span>{fmt(w.volume, 0)} kg volume</span>
                </div>
                {w.exercises.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No completed sets were logged.</p>
                ) : (
                  <ul className="space-y-2.5">
                    {w.exercises.map((e) => (
                      <li key={e.name} className="text-sm">
                        <p className="font-medium">{e.name}</p>
                        <p className="text-muted-foreground tabular-nums">
                          {e.sets.map((s) => `${s.weight ?? 0} kg × ${s.reps ?? 0}`).join("  ·  ")}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-4 flex justify-end">
                  <ConfirmButton
                    title="Delete this workout?"
                    description="It will be removed from your history and personal records."
                    onConfirm={async () => {
                      const res = await deleteSession({ id: w.id });
                      if (res.ok) toast.success("Workout deleted");
                      else toast.error(res.error);
                    }}
                  >
                    <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive">
                      <Trash2 /> Delete
                    </Button>
                  </ConfirmButton>
                </div>
              </div>
            )}
          </Panel>
        );
      })}
    </div>
  );
}
