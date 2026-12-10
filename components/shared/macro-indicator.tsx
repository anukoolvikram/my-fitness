import { fmt } from "@/lib/utils/format";
import { ProgressBar } from "./progress-bar";

export const MACRO_COLORS = {
  protein: "var(--protein)",
  carbs: "var(--carbs)",
  fat: "var(--fat)",
} as const;

export function MacroIndicator({
  label,
  consumed,
  target,
  color,
}: {
  label: string;
  consumed: number;
  target: number | null;
  color: string;
}) {
  return (
    <div className="min-w-0 space-y-2">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <span className="size-2 rounded-full" style={{ backgroundColor: color }} />
        {label}
      </div>
      <p className="truncate text-sm font-semibold tabular-nums">
        {fmt(consumed, 0)}
        <span className="font-normal text-muted-foreground"> / {target ? `${target}g` : "—"}</span>
      </p>
      <ProgressBar value={consumed} max={target} color={color} className="h-1.5" />
    </div>
  );
}
