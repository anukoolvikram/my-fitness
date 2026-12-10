"use client";

import { Play, Plus, Timer, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatDuration } from "@/lib/utils/format";

export const REST_OPTIONS = [60, 90, 120, 180];

/**
 * Rest timer state lives in localStorage (end timestamp), so it survives a refresh.
 * Returns controls; render <RestTimerBar> with them.
 */
export function useRestTimer(sessionId: number) {
  const key = `rest-timer:${sessionId}`;
  const prefKey = "rest-timer:duration";
  const [endAt, setEndAt] = useState<number | null>(null);
  const [duration, setDurationState] = useState(90);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    // Restore persisted timer state from localStorage after mount (not available during SSR).
    const saved = Number(localStorage.getItem(key));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time sync from localStorage
    if (saved && saved > Date.now()) setEndAt(saved);
    const pref = Number(localStorage.getItem(prefKey));
    if (REST_OPTIONS.includes(pref)) setDurationState(pref);
  }, [key]);

  useEffect(() => {
    if (!endAt) return;
    const t = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (n >= endAt) {
        // Rest is over: clear the timer and alert the user.
        setEndAt(null);
        localStorage.removeItem(key);
        if ("vibrate" in navigator) navigator.vibrate?.([200, 100, 200]);
        playBeep();
      }
    }, 250);
    return () => clearInterval(t);
  }, [endAt, key]);

  const remaining = endAt ? Math.max(0, Math.ceil((endAt - now) / 1000)) : 0;

  const startTimer = useCallback(
    (seconds = duration) => {
      const end = Date.now() + seconds * 1000;
      setNow(Date.now());
      setEndAt(end);
      localStorage.setItem(key, String(end));
    },
    [duration, key],
  );
  const addTime = (seconds: number) => {
    if (!endAt) return;
    const end = endAt + seconds * 1000;
    setEndAt(end);
    localStorage.setItem(key, String(end));
  };
  const stop = () => {
    setEndAt(null);
    localStorage.removeItem(key);
  };
  const setDuration = (s: number) => {
    setDurationState(s);
    localStorage.setItem(prefKey, String(s));
  };

  return { running: !!endAt, remaining, duration, setDuration, startTimer, addTime, stop };
}

function playBeep() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.value = 0.1;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch {
    // Audio not available; vibration/visual cue is enough.
  }
}

export function RestTimerBar({ timer }: { timer: ReturnType<typeof useRestTimer> }) {
  const pct = timer.running ? (timer.remaining / Math.max(timer.duration, timer.remaining)) * 100 : 0;
  return (
    <div className="pb-safe fixed inset-x-0 bottom-[60px] z-20 px-3 md:bottom-4 md:left-60 md:px-8">
      <div className="mx-auto max-w-5xl overflow-hidden rounded-2xl border border-border bg-card/95 shadow-xl backdrop-blur">
        {timer.running && (
          <div className="h-1 bg-muted">
            <div className="h-full bg-primary transition-[width] duration-300" style={{ width: `${pct}%` }} />
          </div>
        )}
        <div className="flex items-center gap-2 px-3 py-2.5">
          <Timer className={cn("size-5 shrink-0", timer.running ? "text-primary" : "text-muted-foreground")} />
          {timer.running ? (
            <>
              <span className="text-lg font-semibold tabular-nums">{formatDuration(timer.remaining)}</span>
              <span className="text-xs text-muted-foreground">rest</span>
              <div className="ml-auto flex gap-1.5">
                <Button size="sm" variant="secondary" onClick={() => timer.addTime(15)}>
                  <Plus /> 15s
                </Button>
                <Button size="sm" variant="secondary" onClick={timer.stop}>
                  <X /> Skip
                </Button>
              </div>
            </>
          ) : (
            <>
              <span className="text-sm text-muted-foreground">Rest</span>
              <div className="flex gap-1">
                {REST_OPTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => timer.setDuration(s)}
                    className={cn(
                      "rounded-md px-2 py-1 text-xs tabular-nums transition-colors",
                      timer.duration === s ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {s < 120 ? `${s}s` : `${s / 60}m`}
                  </button>
                ))}
              </div>
              <Button size="sm" variant="secondary" className="ml-auto" onClick={() => timer.startTimer()}>
                <Play /> Start rest
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
