"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import { formatShortDate } from "@/lib/utils/dates";
import { fmt } from "@/lib/utils/format";

const AXIS = { stroke: "var(--muted-foreground)", fontSize: 11, tickLine: false, axisLine: false } as const;

function ChartTooltip({ active, payload, label, unit }: Partial<TooltipContentProps<number, string>> & { unit: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-lg">
      <p className="text-muted-foreground">{formatShortDate(String(label))}</p>
      <p className="mt-0.5 font-semibold text-foreground tabular-nums">
        {fmt(Number(payload[0].value), 1)} {unit}
      </p>
    </div>
  );
}

export function WeightChart({ data, target }: { data: { date: string; weight: number }[]; target: number | null }) {
  // Round the axis to a "nice" step so ticks are evenly spaced.
  const values = data.map((d) => d.weight).concat(target ? [target] : []);
  const lo = Math.min(...values) - 0.5;
  const hi = Math.max(...values) + 0.5;
  const step = [0.5, 1, 2, 5, 10, 20].find((s) => (hi - lo) / s <= 6) ?? 50;
  const min = Math.floor(lo / step) * step;
  const max = Math.ceil(hi / step) * step;
  const ticks = Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => Math.round((min + i * step) * 10) / 10);
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="0" vertical={false} />
          <XAxis dataKey="date" tickFormatter={formatShortDate} minTickGap={24} {...AXIS} />
          <YAxis domain={[min, max]} ticks={ticks} {...AXIS} />
          {target && (
            <ReferenceLine
              y={target}
              stroke="var(--muted-foreground)"
              strokeDasharray="4 4"
              label={{ value: `Goal ${target} kg`, position: "insideTopRight", fill: "var(--muted-foreground)", fontSize: 11 }}
            />
          )}
          <Tooltip content={<ChartTooltip unit="kg" />} cursor={{ stroke: "var(--muted-foreground)", strokeWidth: 1 }} />
          <Line
            type="monotone"
            dataKey="weight"
            stroke="var(--primary)"
            strokeWidth={2}
            dot={data.length <= 31 ? { r: 3, fill: "var(--primary)", stroke: "var(--card)", strokeWidth: 2 } : false}
            activeDot={{ r: 5, fill: "var(--primary)", stroke: "var(--card)", strokeWidth: 2 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CaloriesChart({ data, target }: { data: { date: string; calories: number }[]; target: number | null }) {
  return (
    <div className="h-52 w-full">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }} barCategoryGap={4}>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey="date" tickFormatter={(d: string) => formatShortDate(d).split(" ")[0]} interval={1} {...AXIS} />
          <YAxis {...AXIS} />
          {target && (
            <ReferenceLine
              y={target}
              stroke="var(--muted-foreground)"
              strokeDasharray="4 4"
              label={{ value: "Target", position: "insideTopRight", fill: "var(--muted-foreground)", fontSize: 11 }}
            />
          )}
          <Tooltip content={<ChartTooltip unit="kcal" />} cursor={{ fill: "var(--muted)", opacity: 0.5 }} />
          <Bar dataKey="calories" fill="var(--primary)" radius={[4, 4, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function WorkoutsChart({ data }: { data: { week: string; workouts: number }[] }) {
  return (
    <div className="h-52 w-full">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -24 }}>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey="week" tickFormatter={formatShortDate} {...AXIS} />
          <YAxis allowDecimals={false} {...AXIS} />
          <Tooltip
            cursor={{ fill: "var(--muted)", opacity: 0.5 }}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-lg">
                  <p className="text-muted-foreground">Week of {formatShortDate(String(label))}</p>
                  <p className="mt-0.5 font-semibold text-foreground">{payload[0].value} workouts</p>
                </div>
              ) : null
            }
          />
          <Bar dataKey="workouts" fill="var(--primary)" radius={[4, 4, 0, 0]} maxBarSize={32} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
