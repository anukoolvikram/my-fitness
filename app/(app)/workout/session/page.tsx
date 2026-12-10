import { Dumbbell } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { SessionView } from "@/components/workout/session-view";
import { requireUser } from "@/lib/auth";
import { getActiveSession, getKnownExercises } from "@/lib/data/workout";

export const metadata: Metadata = { title: "Workout session" };

export default async function SessionPage() {
  const user = await requireUser();
  const [session, known] = await Promise.all([getActiveSession(user.id), getKnownExercises(user.id)]);

  if (!session) {
    return (
      <div className="pt-10">
        <EmptyState
          icon={Dumbbell}
          title="No workout in progress"
          description="Start a workout from one of your templates or begin a custom one."
          action={
            <Button asChild>
              <Link href="/workout">Choose a workout</Link>
            </Button>
          }
        />
      </div>
    );
  }
  return <SessionView key={session.id} session={session} knownExercises={known} />;
}
