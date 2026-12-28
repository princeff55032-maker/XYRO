"use client";

import { useEffect, useState } from "react";
import { Check, Timer, RotateCcw, Plus } from "lucide-react";

type ExerciseItem = {
  id: string;
  dayOfWeek: string;
  exerciseName: string;
  muscleGroup: string | null;
  sets: number;
  reps: string;
  weight: string | null;
  restSeconds: number;
};

const REST_PRESETS = [45, 60, 90, 120] as const;

function getTodayWorkoutStorageKey(): string {
  return `xyro-workout-${new Date().toISOString().slice(0, 10)}`;
}

function getTodayShortDay(): string {
  return new Date().toLocaleDateString("en-US", { weekday: "short" }).toUpperCase().slice(0, 3);
}

function playRestCompleteCue() {
  try {
    navigator.vibrate?.([120, 60, 120]);
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.value = 0.06;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.18);
  } catch {
    // Ignore audio/vibration errors on restricted browsers
  }
}

export function WorkoutSessionCard({
  exercises,
}: {
  exercises: ExerciseItem[];
}) {
  const availableDays = Array.from(
    new Set(exercises.map((e) => e.dayOfWeek.toUpperCase().slice(0, 3)))
  );
  const [selectedDay, setSelectedDay] = useState<string>("ALL");
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [restLeft, setRestLeft] = useState<number>(0);
  const [restTotal, setRestTotal] = useState<number>(60);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const today = getTodayShortDay();
      if (availableDays.includes(today)) {
        setSelectedDay(today);
      }
      try {
        const saved = window.localStorage.getItem(getTodayWorkoutStorageKey());
        if (saved) {
          setCompletedIds(JSON.parse(saved) as string[]);
        }
      } catch {
        // Ignore storage access errors
      }
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (restLeft <= 0) return;
    const t = window.setInterval(() => {
      setRestLeft((prev) => {
        if (prev <= 1) {
          playRestCompleteCue();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [restLeft]);

  const visibleExercises =
    selectedDay === "ALL"
      ? exercises
      : exercises.filter((e) => e.dayOfWeek.toUpperCase().slice(0, 3) === selectedDay);

  const visibleDoneCount = visibleExercises.filter((e) => completedIds.includes(e.id)).length;
  const visiblePct =
    visibleExercises.length > 0 ? Math.round((visibleDoneCount / visibleExercises.length) * 100) : 0;

  function startRest(secs: number) {
    setRestTotal(secs);
    setRestLeft(secs);
  }

  function extendRest(extra: number) {
    setRestTotal((prev) => Math.max(prev + extra, restLeft + extra));
    setRestLeft((prev) => prev + extra);
  }

  function toggleExercise(id: string) {
    setCompletedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        window.localStorage.setItem(getTodayWorkoutStorageKey(), JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }

  return (
    <div className="space-y-4">
      {/* Day-of-Week Filter Tabs */}
      {availableDays.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          <button
            type="button"
            onClick={() => setSelectedDay("ALL")}
            className={`shrink-0 rounded-full border px-3 py-1 font-mono text-[11px] font-bold transition cursor-pointer ${
              selectedDay === "ALL"
                ? "border-[#8B5E34] bg-[#8B5E34] text-white"
                : "border-[#E5D9C5] bg-white text-[#5C4D40] hover:border-[#8B5E34]"
            }`}
          >
            ALL ({exercises.length})
          </button>
          {availableDays.map((day) => (
            <button
              key={day}
              type="button"
              onClick={() => setSelectedDay(day)}
              className={`shrink-0 rounded-full border px-3 py-1 font-mono text-[11px] font-bold transition cursor-pointer ${
                selectedDay === day
                  ? "border-[#8B5E34] bg-[#8B5E34] text-white"
                  : "border-[#E5D9C5] bg-white text-[#5C4D40] hover:border-[#8B5E34]"
              }`}
            >
              {day}
            </button>
          ))}
        </div>
      )}

      {/* Session Progress Indicator */}
      {visibleExercises.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#33281E]">
              Today&apos;s Progress
            </span>
            <span className="font-mono font-bold text-[#8B5E34] tabular-nums">
              {visibleDoneCount} / {visibleExercises.length} done ({visiblePct}%)
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[#F3EFEA]">
            <div
              className="h-full rounded-full bg-[#8B5E34] transition-all duration-300"
              style={{ width: `${visiblePct}%` }}
            />
          </div>
        </div>
      )}

      {/* Built-in Rest Countdown Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E5D9C5] bg-[#F9F8F6] px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#33281E]">
          <Timer className="h-4 w-4 text-[#8B5E34]" />
          <span className="tabular-nums">{restLeft > 0 ? `Rest: ${restLeft}s` : "Rest Timer"}</span>
        </div>
        <div className="flex items-center gap-1.5">
          {REST_PRESETS.map((secs) => (
            <button
              key={secs}
              type="button"
              onClick={() => startRest(secs)}
              className="min-h-[40px] min-w-[44px] rounded-lg border border-[#E5D9C5] bg-white px-2.5 font-mono text-[11px] font-semibold text-[#33281E] hover:border-[#8B5E34] cursor-pointer"
            >
              {secs}s
            </button>
          ))}
          {restLeft > 0 && (
            <button
              type="button"
              onClick={() => setRestLeft(0)}
              aria-label="Reset rest timer"
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[#E5D9C5] bg-white text-[#5C4D40] hover:text-[#33281E] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Tap-to-Check Exercise List (44px+ sweaty-finger targets) */}
      <div className="space-y-2.5">
        {visibleExercises.map((ex) => {
          const done = completedIds.includes(ex.id);
          return (
            <button
              key={ex.id}
              type="button"
              onClick={() => toggleExercise(ex.id)}
              className={`flex min-h-[60px] w-full items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition cursor-pointer ${
                done
                  ? "border-emerald-200 bg-emerald-50/70"
                  : "border-[#E5D9C5] bg-[#F9F8F6] hover:bg-[#F3EFEA]"
              }`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition ${
                    done
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-[#D4C3A9] bg-white text-transparent"
                  }`}
                >
                  <Check className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-[#8B5E34]/15 px-2 py-0.5 font-mono text-[10px] font-bold text-[#8B5E34]">
                      {ex.dayOfWeek}
                    </span>
                    <p
                      className={`font-bold text-sm truncate ${
                        done ? "line-through text-[#5C4D40]" : "text-[#33281E]"
                      }`}
                    >
                      {ex.exerciseName}
                    </p>
                  </div>
                  <p className="mt-1 text-xs text-[#5C4D40] tabular-nums">
                    {ex.muscleGroup ? `${ex.muscleGroup} · ` : ""}
                    {ex.sets} Sets × {ex.reps} Reps
                    {ex.weight ? ` @ ${ex.weight}` : ""}
                  </p>
                </div>
              </div>
              <span className="shrink-0 text-xs font-mono text-[#5C4D40] tabular-nums">
                {ex.restSeconds}s
              </span>
            </button>
          );
        })}
      </div>

      {/* Persistent Floating Rest Timer Bar (docked above mobile tab bar) */}
      {restLeft > 0 && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-4 right-4 z-[35] overflow-hidden rounded-2xl border border-[#8B5E34] bg-[#33281E] text-white shadow-xl md:bottom-6 md:left-auto md:right-6 md:w-80"
        >
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <Timer className="h-5 w-5 text-[#E5D9C5]" />
              <div>
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#E5D9C5]">
                  Rest Countdown
                </p>
                <p className="font-display text-xl font-bold leading-tight tabular-nums">
                  {restLeft}s
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => extendRest(15)}
                aria-label="Add 15 seconds"
                className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#5C4D40] bg-[#46382B] px-3 font-mono text-xs font-bold text-white hover:bg-[#5C4D40] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                15s
              </button>
              <button
                type="button"
                onClick={() => setRestLeft(0)}
                aria-label="Stop rest timer"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#5C4D40] bg-[#46382B] text-[#E5D9C5] hover:bg-[#5C4D40] hover:text-white cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="h-1 w-full bg-[#46382B]">
            <div
              className="h-full bg-[#D4A373] transition-all duration-1000 ease-linear"
              style={{
                width: `${Math.max(0, Math.min(100, (restLeft / Math.max(1, restTotal)) * 100))}%`,
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
