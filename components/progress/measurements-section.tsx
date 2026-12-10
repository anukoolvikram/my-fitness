"use client";

import { Loader2, Ruler, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Panel, PanelTitle } from "@/components/shared/panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { deleteMeasurementDay, saveMeasurements } from "@/lib/actions/progress";
import type { MeasurementDay } from "@/lib/data/progress";
import { formatShortDate } from "@/lib/utils/dates";
import { fmt } from "@/lib/utils/format";

const TYPES = ["waist", "chest", "arms", "thighs", "hips"] as const;

export function MeasurementsSection({ days, today }: { days: MeasurementDay[]; today: string }) {
  const [date, setDate] = useState(today);
  const [pending, start] = useTransition();
  const existing = days.find((d) => d.date === date);
  const [values, setValues] = useState<Record<string, string>>(() => valuesFor(existing));

  function valuesFor(day?: MeasurementDay) {
    return Object.fromEntries(TYPES.map((t) => [t, day?.values[t] ? String(day.values[t].value) : ""]));
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (TYPES.every((t) => !values[t])) {
      toast.error("Enter at least one measurement");
      return;
    }
    start(async () => {
      const res = await saveMeasurements({
        date,
        values: Object.fromEntries(TYPES.map((t) => [t, values[t] || null])),
      });
      if (res.ok) toast.success("Measurements saved");
      else toast.error(res.error);
    });
  };

  const first = days.at(-1);
  const latest = days[0];

  return (
    <Panel>
      <PanelTitle icon={Ruler}>Body measurements (cm)</PanelTitle>
      <form onSubmit={submit} className="space-y-3">
        <div className="flex items-center gap-2">
          <Input
            type="date"
            value={date}
            max={today}
            onChange={(e) => {
              setDate(e.target.value);
              setValues(valuesFor(days.find((d) => d.date === e.target.value)));
            }}
            className="h-10 w-40"
            aria-label="Measurement date"
          />
          {existing && <span className="text-xs text-muted-foreground">Editing saved entry</span>}
        </div>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {TYPES.map((t) => (
            <div key={t} className="space-y-1">
              <Label htmlFor={`m-${t}`} className="text-xs text-muted-foreground capitalize">
                {t}
              </Label>
              <Input
                id={`m-${t}`}
                type="number"
                inputMode="decimal"
                step="0.1"
                min={10}
                max={300}
                value={values[t]}
                onChange={(e) => setValues((v) => ({ ...v, [t]: e.target.value }))}
                className="h-10"
              />
            </div>
          ))}
        </div>
        <Button type="submit" disabled={pending} className="h-10">
          {pending && <Loader2 className="animate-spin" />}
          Save measurements
        </Button>
      </form>

      {days.length > 0 ? (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[420px] text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th className="py-2 font-medium">Date</th>
                {TYPES.map((t) => (
                  <th key={t} className="py-2 text-right font-medium capitalize">
                    {t}
                  </th>
                ))}
                <th className="w-8" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {days.slice(0, 10).map((d) => (
                <tr key={d.date}>
                  <td className="py-2">{formatShortDate(d.date)}</td>
                  {TYPES.map((t) => (
                    <td key={t} className="py-2 text-right tabular-nums">
                      {d.values[t] ? fmt(d.values[t].value) : <span className="text-muted-foreground">—</span>}
                    </td>
                  ))}
                  <td className="py-2 text-right">
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Delete measurements for ${d.date}`}
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() =>
                        start(async () => {
                          const res = await deleteMeasurementDay({ date: d.date });
                          if (res.ok) toast.success("Measurements deleted");
                          else toast.error(res.error);
                        })
                      }
                    >
                      <Trash2 />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
            {first && latest && first.date !== latest.date && (
              <tfoot>
                <tr className="border-t border-border text-xs text-muted-foreground">
                  <td className="py-2">Change</td>
                  {TYPES.map((t) => {
                    const a = first.values[t]?.value;
                    const b = latest.values[t]?.value;
                    const diff = a !== undefined && b !== undefined ? b - a : null;
                    return (
                      <td key={t} className="py-2 text-right tabular-nums">
                        {diff === null ? "—" : `${diff > 0 ? "+" : diff < 0 ? "−" : ""}${fmt(Math.abs(diff))}`}
                      </td>
                    );
                  })}
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">Measure every 2–4 weeks at the same spots to track changes the scale misses.</p>
      )}
    </Panel>
  );
}
