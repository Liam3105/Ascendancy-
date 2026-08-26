"use client";

import {
  Check,
  ChevronDown,
  Clock3,
  MessageCircle,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { ProgrammeProposal } from "@/lib/training/types";

interface ProgrammeProposalProps {
  proposal: ProgrammeProposal;
  accepted?: boolean;
  isSaving?: boolean;
  onAccept: () => void;
  onAskCoach: (prompt: string) => void;
  onSaveDraft: () => void;
}

export function ProgrammeProposalCard({
  proposal,
  accepted = false,
  isSaving = false,
  onAccept,
  onAskCoach,
  onSaveDraft,
}: ProgrammeProposalProps) {
  const [openDay, setOpenDay] = useState<string | null>(
    proposal.trainingDays[0]?.id ?? null,
  );

  return (
    <section className="rounded-3xl border border-white/[0.12] bg-card p-5 shadow-[0_20px_60px_rgba(0,0,0,0.16)] sm:p-6">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-emerald-400/10 text-emerald-300">
          <Sparkles className="size-4" />
        </span>
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
            Your proposed programme
          </p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight">
            {proposal.programmeName}
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            {proposal.rationale}
          </p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl bg-white/[0.045] p-3">
          <p className="text-xs text-muted-foreground">Schedule</p>
          <p className="mt-1 text-sm font-medium">{proposal.daysPerWeek} days/week</p>
        </div>
        <div className="rounded-2xl bg-white/[0.045] p-3">
          <p className="text-xs text-muted-foreground">Block</p>
          <p className="mt-1 text-sm font-medium">
            {proposal.blockLengthWeeks} weeks + deload
          </p>
        </div>
        <div className="rounded-2xl bg-white/[0.045] p-3">
          <p className="text-xs text-muted-foreground">Session</p>
          <p className="mt-1 text-sm font-medium">
            {proposal.estimatedSessionMinutes} min
          </p>
        </div>
        <div className="rounded-2xl bg-white/[0.045] p-3">
          <p className="text-xs text-muted-foreground">Priority</p>
          <p className="mt-1 truncate text-sm font-medium">
            {proposal.priorityMuscles.join(" + ")}
          </p>
        </div>
      </div>

      <div className="mt-5 space-y-2">
        {proposal.trainingDays.map((day) => {
          const isOpen = openDay === day.id;
          return (
            <div
              className="overflow-hidden rounded-2xl border border-border"
              key={day.id}
            >
              <button
                className="flex w-full items-center justify-between gap-3 p-4 text-left"
                onClick={() => setOpenDay(isOpen ? null : day.id)}
                type="button"
              >
                <span>
                  <span className="text-sm font-medium">{day.name}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {day.focus} · {day.estimatedMinutes} min
                  </span>
                </span>
                <ChevronDown
                  className={
                    "size-4 text-muted-foreground transition " +
                    (isOpen ? "rotate-180" : "")
                  }
                />
              </button>
              {isOpen ? (
                <div className="border-t border-border px-4 pb-3 pt-2">
                  {day.exercises.map((exercise) => (
                    <div
                      className="flex items-center justify-between gap-3 py-2.5"
                      key={exercise.id}
                    >
                      <div>
                        <p className="text-sm text-foreground">
                          {exercise.exerciseName}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {exercise.sets} sets · {exercise.repMin}–{exercise.repMax}{" "}
                          reps · {exercise.targetRir} RIR
                        </p>
                      </div>
                      <button
                        aria-label={`Ask to replace ${exercise.exerciseName}`}
                        className="rounded-lg p-2 text-muted-foreground hover:bg-white/[0.06] hover:text-foreground"
                        onClick={() =>
                          onAskCoach(`Replace ${exercise.exerciseName} in ${day.name}.`)
                        }
                        type="button"
                      >
                        <RotateCcw className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="mt-5 rounded-2xl border border-amber-300/15 bg-amber-300/[0.045] p-3.5">
        <div className="flex gap-2.5">
          <Clock3 className="mt-0.5 size-4 shrink-0 text-amber-200" />
          <p className="text-sm leading-6 text-muted-foreground">
            <span className="font-medium text-amber-100">
              Deload week follows week {proposal.blockLengthWeeks}.
            </span>{" "}
            Working sets reduce by about {proposal.deloadStrategy.setReductionPercent}%
            and load by {proposal.deloadStrategy.loadReductionPercent}% so recovery is
            deliberate, not a setback.
          </p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap">
        <Button
          className="h-11"
          disabled={accepted || isSaving}
          onClick={onAccept}
          type="button"
        >
          <Check className="mr-2 size-4" />
          {accepted ? "Programme accepted" : isSaving ? "Saving…" : "Accept programme"}
        </Button>
        <Button
          className="h-11"
          onClick={() => onAskCoach("Can you explain this programme?")}
          type="button"
          variant="ghost"
        >
          <MessageCircle className="mr-2 size-4" />
          Ask Coach
        </Button>
        <Button className="h-11" onClick={onSaveDraft} type="button" variant="ghost">
          <Save className="mr-2 size-4" />
          Save draft
        </Button>
        <Button
          className="h-11"
          onClick={() => onAskCoach("I want to make a programme change.")}
          type="button"
          variant="ghost"
        >
          <Plus className="mr-2 size-4" />
          Request change
        </Button>
      </div>
    </section>
  );
}
