import { cn } from "@/lib/utils";

/** Simple horizontal progress bar. `color` is any CSS colour (e.g. "var(--protein)"). */
export function ProgressBar({
  value,
  max,
  color = "var(--primary)",
  className,
}: {
  value: number;
  max: number | null;
  color?: string;
  className?: string;
}) {
  const pct = max && max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  const over = !!max && value > max;
  return (
    <div
      className={cn("h-2 w-full overflow-hidden rounded-full bg-muted", className)}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max ?? undefined}
      aria-valuenow={Math.round(value)}
    >
      <div
        className="h-full rounded-full transition-[width] duration-500 ease-out"
        style={{ width: `${pct}%`, backgroundColor: over ? "var(--carbs)" : color }}
      />
    </div>
  );
}
