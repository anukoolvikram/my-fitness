"use client";

import { Check, Loader2, Pencil, Scale, Trash2, X } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/empty-state";
import { Panel, PanelTitle } from "@/components/shared/panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { deleteWeight, logWeight, updateWeight } from "@/lib/actions/progress";
import type { WeightLog } from "@/lib/data/progress";
import { formatDate } from "@/lib/utils/dates";
import { fmt } from "@/lib/utils/format";
import { WeightChart } from "./charts";

export function WeightSection({ logs, today, target }: { logs: WeightLog[]; today: string; target: number | null }) {
  const [weight, setWeight] = useState("");
  const [date, setDate] = useState(today);
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState<number | null>(null);
  const [showAll, setShowAll] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const res = await logWeight({ weight, date });
      if (res.ok) {
        toast.success(res.data.replaced ? "Weight updated for that day" : "Weight logged");
        setWeight("");
      } else toast.error(res.error);
    });
  };

  const recent = [...logs].reverse();
  const visible = showAll ? recent : recent.slice(0, 7);

  return (
    <Panel>
      <PanelTitle icon={Scale}>Body weight</PanelTitle>
      <form onSubmit={submit} className="mb-5 flex flex-wrap gap-2">
        <div className="relative w-32">
          <Input
            type="number"
            inputMode="decimal"
            step="0.1"
            min={25}
            max={350}
            placeholder="Weight"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            required
            className="h-10 pr-9"
            aria-label="Weight in kg"
          />
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">kg</span>
        </div>
        <Input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} required className="h-10 w-40" aria-label="Date" />
        <Button type="submit" className="h-10" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          Log weight
        </Button>
      </form>

      {logs.length >= 2 ? (
        <WeightChart data={logs} target={target} />
      ) : logs.length === 0 ? (
        <EmptyState icon={Scale} title="No weigh-ins yet" description="Log your weight regularly (same time of day works best) to see your trend." />
      ) : (
        <p className="rounded-xl bg-muted/40 py-6 text-center text-sm text-muted-foreground">Log one more weigh-in to see your chart.</p>
      )}

      {logs.length > 0 && (
        <div className="mt-5">
          <p className="mb-2 text-xs font-medium text-muted-foreground">History</p>
          <ul className="divide-y divide-border">
            {visible.map((l, i) => {
              const prev = recent[i + 1];
              const diff = prev ? l.weight - prev.weight : null;
              return editing === l.id ? (
                <EditRow key={l.id} log={l} today={today} onDone={() => setEditing(null)} />
              ) : (
                <li key={l.id} className="flex items-center gap-3 py-2">
                  <span className="flex-1 text-sm">{formatDate(l.date, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</span>
                  {diff !== null && Math.abs(diff) >= 0.05 && (
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {diff > 0 ? "+" : "−"}
                      {fmt(Math.abs(diff))}
                    </span>
                  )}
                  <span className="w-20 text-right text-sm font-semibold tabular-nums">{fmt(l.weight)} kg</span>
                  <Button variant="ghost" size="icon-sm" aria-label="Edit entry" onClick={() => setEditing(l.id)}>
                    <Pencil />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Delete entry"
                    className="text-muted-foreground hover:text-destructive"
                    onClick={() =>
                      start(async () => {
                        const res = await deleteWeight({ id: l.id });
                        if (res.ok) toast.success("Entry deleted");
                        else toast.error(res.error);
                      })
                    }
                  >
                    <Trash2 />
                  </Button>
                </li>
              );
            })}
          </ul>
          {recent.length > 7 && (
            <Button variant="ghost" size="sm" className="mt-1 w-full text-muted-foreground" onClick={() => setShowAll(!showAll)}>
              {showAll ? "Show less" : `Show all ${recent.length} entries`}
            </Button>
          )}
        </div>
      )}
    </Panel>
  );
}

function EditRow({ log, today, onDone }: { log: WeightLog; today: string; onDone: () => void }) {
  const [weight, setWeight] = useState(String(log.weight));
  const [date, setDate] = useState(log.date);
  const [pending, start] = useTransition();
  return (
    <li className="flex items-center gap-2 py-2">
      <Input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} className="h-9 flex-1" aria-label="Date" />
      <Input type="number" step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} className="h-9 w-24" aria-label="Weight" />
      <Button
        size="icon-sm"
        aria-label="Save"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await updateWeight({ id: log.id, weight, date });
            if (res.ok) {
              toast.success("Entry updated");
              onDone();
            } else toast.error(res.error);
          })
        }
      >
        {pending ? <Loader2 className="animate-spin" /> : <Check />}
      </Button>
      <Button variant="ghost" size="icon-sm" aria-label="Cancel" onClick={onDone}>
        <X />
      </Button>
    </li>
  );
}
