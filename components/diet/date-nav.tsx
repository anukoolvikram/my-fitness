"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { addDays, formatDate } from "@/lib/utils/dates";

export function DateNav({ date, today, basePath }: { date: string; today: string; basePath: string }) {
  const router = useRouter();
  const href = (d: string) => (d === today ? basePath : `${basePath}?date=${d}`);
  const label =
    date === today ? "Today" : date === addDays(today, -1) ? "Yesterday" : formatDate(date, { weekday: "short", day: "numeric", month: "short" });

  return (
    <div className="flex items-center gap-1 rounded-xl border border-border bg-card p-1">
      <Button asChild variant="ghost" size="icon" aria-label="Previous day">
        <Link href={href(addDays(date, -1))}>
          <ChevronLeft />
        </Link>
      </Button>
      <label className="relative min-w-28 cursor-pointer px-2 text-center text-sm font-medium">
        {label}
        <input
          type="date"
          value={date}
          max={today}
          onChange={(e) => e.target.value && router.push(href(e.target.value))}
          className="absolute inset-0 cursor-pointer opacity-0"
          aria-label="Pick a date"
        />
      </label>
      <Button asChild variant="ghost" size="icon" aria-label="Next day" disabled={date >= today}>
        <Link href={href(addDays(date, 1))} aria-disabled={date >= today} className={date >= today ? "pointer-events-none opacity-40" : ""}>
          <ChevronRight />
        </Link>
      </Button>
    </div>
  );
}
