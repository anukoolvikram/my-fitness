"use client";

import { Loader2, Play } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { startWorkout } from "@/lib/actions/workout";

export function StartWorkoutButton({
  templateId,
  label = "Start Workout",
  resume = false,
  variant = "default",
  className,
}: {
  templateId: number | null;
  label?: string;
  resume?: boolean;
  variant?: "default" | "secondary" | "outline";
  className?: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  return (
    <Button
      variant={variant}
      className={className}
      disabled={pending}
      onClick={() =>
        start(async () => {
          if (resume) {
            router.push("/workout/session");
            return;
          }
          const res = await startWorkout({ templateId });
          if (!res.ok) {
            toast.error(res.error);
            return;
          }
          if (res.data.resumed) toast.info("You already have a workout in progress — resuming it.");
          router.push("/workout/session");
        })
      }
    >
      {pending ? <Loader2 className="animate-spin" /> : <Play className="fill-current" />}
      {resume ? "Resume Workout" : label}
    </Button>
  );
}
