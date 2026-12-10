"use client";

import { CalendarDays, Loader2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Panel, PanelTitle } from "@/components/shared/panel";
import { Button } from "@/components/ui/button";
import { saveSchedule } from "@/lib/actions/workout";
import { cn } from "@/lib/utils";
import { WEEKDAYS } from "@/lib/utils/dates";

export function WeeklySplit({
  schedule,
  templates,
  todayIndex,
}: {
  schedule: (number | null)[];
  templates: { id: number; name: string }[];
  todayIndex: number;
}) {
  const [value, setValue] = useState(schedule);
  const [pending, start] = useTransition();
  const dirty = value.some((v, i) => v !== schedule[i]);

  return (
    <Panel>
      <PanelTitle
        icon={CalendarDays}
        action={
          dirty && (
            <Button
              size="sm"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await saveSchedule({ schedule: value });
                  if (res.ok) toast.success("Weekly split saved");
                  else toast.error(res.error);
                })
              }
            >
              {pending && <Loader2 className="animate-spin" />}
              Save split
            </Button>
          )
        }
      >
        Weekly split
      </PanelTitle>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {WEEKDAYS.map((day, i) => (
          <label
            key={day}
            className={cn(
              "flex flex-col gap-1.5 rounded-xl border border-border bg-background/40 p-2.5",
              i === todayIndex && "border-primary/50",
            )}
          >
            <span className={cn("text-xs font-medium", i === todayIndex ? "text-primary" : "text-muted-foreground")}>
              {day}
              {i === todayIndex && " · Today"}
            </span>
            <select
              value={value[i] ?? ""}
              onChange={(e) => {
                const next = [...value];
                next[i] = e.target.value ? Number(e.target.value) : null;
                setValue(next);
              }}
              className="w-full truncate rounded-md bg-transparent text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <option value="">Rest</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
    </Panel>
  );
}
