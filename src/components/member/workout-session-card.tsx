"use client";

import { useEffect, useState } from "react";
import { Check, Timer, RotateCcw } from "lucide-react";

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

export function WorkoutSessionCard({
  exercises,
}: {
  exercises: ExerciseItem[];
}) {
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [restLeft, setRestLeft] = useState<number>(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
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
  }, []);

  useEffect(() => {
    if (restLeft <= 0) return;
    const t = window.setInterval(() => {
      setRestLeft((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [restLeft]);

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
      {/* Built-in Rest Countdown Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E5D9C5] bg-[#F9F8F6] px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#33281E]">
          <Timer className="h-4 w-4 text-[#8B5E34]" />
          <span>{restLeft > 0 ? `Rest: ${restLeft}s` : "Rest Timer"}</span>
        </div>
        <div className="flex items-center gap-1.5">
          {REST_PRESETS.map((secs) => (
            <button
              key={secs}
              type="button"
              onClick={() => setRestLeft(secs)}
              className="rounded-lg border border-[#E5D9C5] bg-white px-2.5 py-1 font-mono text-[11px] font-semibold text-[#33281E] hover:border-[#8B5E34] cursor-pointer"
            >
              {secs}s
            </button>
          ))}
          {restLeft > 0 && (
            <button
              type="button"
              onClick={() => setRestLeft(0)}
              aria-label="Reset rest timer"
              className="rounded-lg border border-[#E5D9C5] bg-white p-1.5 text-[#5C4D40] hover:text-[#33281E] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Tap-to-Check Exercise List */}
      <div className="space-y-2.5">
        {exercises.map((ex) => {
          const done = completedIds.includes(ex.id);
          return (
            <button
              key={ex.id}
              type="button"
              onClick={() => toggleExercise(ex.id)}
              className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition cursor-pointer ${
                done
                  ? "border-emerald-200 bg-emerald-50/70"
                  : "border-[#E5D9C5] bg-[#F9F8F6] hover:bg-[#F3EFEA]"
              }`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition ${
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
                  <p className="mt-1 text-xs text-[#5C4D40]">
                    {ex.muscleGroup ? `${ex.muscleGroup} • ` : ""}
                    {ex.sets} Sets × {ex.reps} Reps
                    {ex.weight ? ` @ ${ex.weight}` : ""}
                  </p>
                </div>
              </div>
              <span className="shrink-0 text-xs font-mono text-[#5C4D40]">
                {ex.restSeconds}s
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
