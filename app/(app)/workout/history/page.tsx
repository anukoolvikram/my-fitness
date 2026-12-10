import { History, Trophy } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Panel, PanelTitle } from "@/components/shared/panel";
import { Button } from "@/components/ui/button";
import { HistoryList } from "@/components/workout/history-list";
import { requireUser } from "@/lib/auth";
import { getHistory, getPersonalRecords } from "@/lib/data/workout";
import { formatShortDate } from "@/lib/utils/dates";
import { fmt } from "@/lib/utils/format";

export const metadata: Metadata = { title: "Workout history" };

export default async function HistoryPage() {
  const user = await requireUser();
  const [history, prs] = await Promise.all([getHistory(user.id, 50), getPersonalRecords(user.id)]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="History"
        description="Your completed workouts and personal records."
        action={
          <Button asChild variant="outline">
            <Link href="/workout">Back to workouts</Link>
          </Button>
        }
      />
      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <div>
          {history.length ? (
            <HistoryList items={history} />
          ) : (
            <EmptyState
              icon={History}
              title="No workouts yet"
              description="Finish your first workout and it'll show up here with duration, sets and volume."
              action={
                <Button asChild>
                  <Link href="/workout">Start a workout</Link>
                </Button>
              }
            />
          )}
        </div>
        <Panel className="h-fit">
          <PanelTitle icon={Trophy}>Personal records</PanelTitle>
          {prs.length ? (
            <ul className="divide-y divide-border">
              {prs.map((pr) => (
                <li key={pr.exercise} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{pr.exercise}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatShortDate(pr.date)} · est. 1RM {fmt(pr.e1rm, 0)} kg
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold text-primary tabular-nums">
                    {fmt(pr.weight)} kg × {pr.reps}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Complete sets with weight and reps to set your first PRs.</p>
          )}
        </Panel>
      </div>
    </div>
  );
}
