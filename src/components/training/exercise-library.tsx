"use client";

import { Search, Video } from "lucide-react";
import { useMemo, useState } from "react";

const exercises = [
  {
    name: "Machine Chest Press",
    pattern: "Horizontal Press",
    muscles: "Chest · Triceps",
    equipment: "Machine",
    rest: "120 sec",
    instructions:
      "Set the seat so handles meet mid-chest. Keep your shoulder blades gently back and press through a comfortable range.",
    mistakes: "Shrugging shoulders, bouncing the stack",
  },
  {
    name: "Chest-Supported Row",
    pattern: "Horizontal Pull",
    muscles: "Back · Biceps",
    equipment: "Machine / Dumbbells",
    rest: "120 sec",
    instructions:
      "Keep your chest anchored, lead with elbows, and pause briefly with your upper back engaged.",
    mistakes: "Pulling with momentum, losing chest contact",
  },
  {
    name: "Leg Press",
    pattern: "Knee Dominant",
    muscles: "Quads · Glutes",
    equipment: "Machine",
    rest: "120 sec",
    instructions:
      "Use a stance that allows a controlled depth while keeping the pelvis stable against the pad.",
    mistakes: "Locking knees aggressively, lifting hips from the pad",
  },
  {
    name: "Romanian Deadlift",
    pattern: "Hip Hinge",
    muscles: "Hamstrings · Glutes",
    equipment: "Barbell / Dumbbells",
    rest: "120 sec",
    instructions:
      "Push the hips back, keep the load close, and stop when hamstring tension limits a neutral spine.",
    mistakes: "Turning it into a squat, rounding the lower back",
  },
  {
    name: "Cable Lateral Raise",
    pattern: "Shoulder Isolation",
    muscles: "Side Delts",
    equipment: "Cable",
    rest: "90 sec",
    instructions:
      "Raise with a soft elbow and a controlled arc. Keep your torso still and work in a pain-free range.",
    mistakes: "Swinging the torso, shrugging into the ear",
  },
  {
    name: "Cable Curl",
    pattern: "Elbow Flexion",
    muscles: "Biceps",
    equipment: "Cable",
    rest: "90 sec",
    instructions:
      "Keep upper arms quiet and curl through a full comfortable range with controlled lowering.",
    mistakes: "Drifting elbows, using hip drive",
  },
] as const;

export function ExerciseLibrary() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const filtered = useMemo(
    () =>
      exercises.filter((exercise) =>
        `${exercise.name} ${exercise.pattern} ${exercise.muscles} ${exercise.equipment}`
          .toLowerCase()
          .includes(query.toLowerCase()),
      ),
    [query],
  );
  return (
    <div className="space-y-5 pb-2">
      <section>
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
          Exercise library
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-[-0.04em]">
          Built for informed substitutions
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Global movements are read-only. Personal exercises remain private to the
          member who creates them.
        </p>
      </section>
      <label className="relative block">
        <Search className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted-foreground" />
        <input
          className="h-11 w-full rounded-xl border border-border bg-card pl-10 pr-3 text-sm outline-none focus:border-white/35"
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search exercises, equipment, or muscle"
          value={query}
        />
      </label>
      <section className="space-y-2">
        {filtered.map((exercise) => (
          <article
            className="rounded-2xl border border-border bg-card p-4"
            key={exercise.name}
          >
            <button
              className="flex w-full items-start justify-between gap-3 text-left"
              onClick={() => setOpen(open === exercise.name ? null : exercise.name)}
              type="button"
            >
              <div>
                <h2 className="text-base font-medium">{exercise.name}</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {exercise.pattern} · {exercise.muscles}
                </p>
              </div>
              <span className="rounded-lg bg-white/[0.06] px-2 py-1 text-xs text-muted-foreground">
                {exercise.equipment}
              </span>
            </button>
            {open === exercise.name ? (
              <div className="mt-4 border-t border-border pt-4">
                <p className="text-sm leading-6 text-muted-foreground">
                  {exercise.instructions}
                </p>
                <div className="mt-3 grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
                  <p className="rounded-xl bg-white/[0.045] p-3">
                    <span className="font-medium text-foreground">
                      Common mistake:{" "}
                    </span>
                    {exercise.mistakes}
                  </p>
                  <p className="rounded-xl bg-white/[0.045] p-3">
                    <span className="font-medium text-foreground">Default rest: </span>
                    {exercise.rest}
                  </p>
                </div>
                <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Video className="size-3.5" />
                  Demonstration video can be attached by the exercise record.
                </p>
              </div>
            ) : null}
          </article>
        ))}
      </section>
      {!filtered.length ? (
        <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          No exercise matches that search.
        </p>
      ) : null}
    </div>
  );
}
