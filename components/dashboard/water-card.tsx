"use client";

import { Droplets, Minus, Plus, Undo2 } from "lucide-react";
import Link from "next/link";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { Panel, PanelTitle } from "@/components/shared/panel";
import { ProgressRing } from "@/components/shared/progress-ring";
import { Button } from "@/components/ui/button";
import { addWater, undoWater } from "@/lib/actions/daily";

export function WaterCard({ totalMl, targetMl, lastAmount }: { totalMl: number; targetMl: number | null; lastAmount: number | null }) {
  const [optimisticTotal, setOptimistic] = useOptimistic(totalMl);
  const [pending, start] = useTransition();

  const change = (amount: number) =>
    start(async () => {
      setOptimistic(Math.max(0, optimisticTotal + amount));
      const res = await addWater({ amountMl: amount });
      if (!res.ok) toast.error(res.error);
    });

  const undo = () =>
    start(async () => {
      if (lastAmount !== null) setOptimistic(Math.max(0, optimisticTotal - lastAmount));
      const res = await undoWater();
      if (!res.ok) toast.error(res.error);
    });

  const pct = targetMl ? Math.round((optimisticTotal / targetMl) * 100) : null;

  return (
    <Panel>
      <PanelTitle
        icon={Droplets}
        action={
          lastAmount !== null && (
            <Button variant="ghost" size="sm" onClick={undo} disabled={pending} className="text-muted-foreground">
              <Undo2 /> Undo
            </Button>
          )
        }
      >
        Water
      </PanelTitle>
      <div className="flex items-center gap-5">
        <ProgressRing value={optimisticTotal} max={targetMl} size={88} stroke={8} color="var(--water)">
          <span className="text-sm font-semibold tabular-nums">{pct !== null ? `${Math.min(pct, 999)}%` : "—"}</span>
        </ProgressRing>
        <div className="min-w-0">
          <p className="text-2xl font-semibold tabular-nums">
            {(optimisticTotal / 1000).toFixed(2).replace(/0$/, "")} L
          </p>
          <p className="text-sm text-muted-foreground">
            {targetMl ? (
              <>of {(targetMl / 1000).toFixed(1)} L goal</>
            ) : (
              <Link href="/profile" className="text-primary hover:underline">
                Set a water goal
              </Link>
            )}
          </p>
        </div>
      </div>
      <div className="mt-5 grid grid-cols-[auto_1fr_1fr] gap-2">
        <Button
          variant="outline"
          size="icon-lg"
          aria-label="Remove 250 ml"
          disabled={pending || optimisticTotal <= 0}
          onClick={() => change(-250)}
        >
          <Minus />
        </Button>
        <Button variant="secondary" size="lg" disabled={pending} onClick={() => change(250)}>
          <Plus /> 250 ml
        </Button>
        <Button variant="secondary" size="lg" disabled={pending} onClick={() => change(500)}>
          <Plus /> 500 ml
        </Button>
      </div>
    </Panel>
  );
}
