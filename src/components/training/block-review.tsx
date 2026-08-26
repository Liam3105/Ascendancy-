"use client";

import { CheckCircle2, MessageCircle, Trophy } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { useTrainingDataSource } from "@/hooks/use-training-data";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

interface BlockReviewProps {
  referenceDate: string;
}

export function BlockReview({ referenceDate }: BlockReviewProps) {
  const { user } = useAuth();
  const { data } = useTrainingDataSource(user?.id, new Date(referenceDate));
  const [feedback, setFeedback] = useState({
    enjoyed: "",
    disliked: "",
    focus: "",
    availability: "",
    duration: "unchanged",
    changes: "",
  });
  const [notice, setNotice] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  if (!data?.block)
    return (
      <section className="rounded-3xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
        A Block Review opens once you have an active training block.
      </section>
    );
  const block = data.block;
  const recentSessions = data.recentSessions;
  const statistics = data.statistics;
  const planned = statistics?.plannedSessions ?? 0;
  const completed = statistics?.completedSessions ?? 0;
  const adherence = statistics?.adherencePercent ?? 0;
  async function saveReview() {
    setIsSaving(true);
    try {
      if (isSupabaseConfigured() && user) {
        const { error } = await createClient()
          .from("block_reviews")
          .upsert(
            {
              user_id: user.id,
              block_id: block.id,
              metrics: {
                sessionsPlanned: planned,
                sessionsCompleted: completed,
                adherence,
                totalTrainingVolume: statistics?.totalVolumeKg ?? 0,
                averageRir: statistics?.averageRir,
              },
              feedback,
              completed_at: new Date().toISOString(),
            },
            { onConflict: "block_id" },
          );
        if (error) throw new Error(error.message);
      }
      setNotice(
        isSupabaseConfigured()
          ? "Block review saved. Coach can use this in the next proposal."
          : "Block review saved for this local session. Connect Supabase to keep it with your programme history.",
      );
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Unable to save the block review.",
      );
    } finally {
      setIsSaving(false);
    }
  }
  return (
    <div className="space-y-5 pb-2">
      <section>
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
          Block review
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-[-0.04em]">
          Close the block with clarity
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Keep movements that are working. Make the next block better only where the
          data or your feedback calls for it.
        </p>
      </section>
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Sessions", value: `${completed}/${planned}` },
          { label: "Adherence", value: `${adherence}%` },
          {
            label: "Training volume",
            value: `${(statistics?.totalVolumeKg ?? 0).toLocaleString()} kg`,
          },
          {
            label: "Average RIR",
            value: statistics?.averageRir?.toFixed(1) ?? "—",
          },
        ].map((item) => (
          <div
            className="rounded-2xl border border-border bg-card p-4"
            key={item.label}
          >
            <p className="text-xs text-muted-foreground">{item.label}</p>
            <p className="mt-2 text-xl font-semibold tracking-tight">{item.value}</p>
          </div>
        ))}
      </section>
      <section className="rounded-3xl border border-border bg-card p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <Trophy className="size-4 text-amber-200" />
          <h2 className="text-lg font-semibold tracking-tight">Performance signals</h2>
        </div>
        <div className="mt-4 space-y-2">
          {recentSessions.length ? (
            <>
              <p className="rounded-xl bg-emerald-400/[0.07] p-3 text-sm text-emerald-100">
                <span className="font-medium">Attendance:</span> {completed} of{" "}
                {planned} scheduled sessions were completed in this block.
              </p>
              <p className="rounded-xl bg-white/[0.045] p-3 text-sm text-muted-foreground">
                <span className="font-medium text-foreground">Volume recorded:</span>{" "}
                {(statistics?.totalVolumeKg ?? 0).toLocaleString()} kg across completed
                working sets.
              </p>
            </>
          ) : (
            <p className="rounded-xl bg-white/[0.045] p-3 text-sm text-muted-foreground">
              Complete sessions in this block to unlock performance signals for the
              review.
            </p>
          )}
        </div>
      </section>
      <section className="rounded-3xl border border-border bg-card p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <MessageCircle className="size-4 text-muted-foreground" />
          <h2 className="text-lg font-semibold tracking-tight">
            Your input for the next block
          </h2>
        </div>
        <div className="mt-5 space-y-4">
          <label className="block text-sm">
            <span className="font-medium">What did you enjoy most?</span>
            <input
              className="mt-2 h-11 w-full rounded-xl border border-border bg-black/20 px-3 outline-none focus:border-white/35"
              onChange={(event) =>
                setFeedback({ ...feedback, enjoyed: event.target.value })
              }
              value={feedback.enjoyed}
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium">What exercises did you dislike?</span>
            <input
              className="mt-2 h-11 w-full rounded-xl border border-border bg-black/20 px-3 outline-none focus:border-white/35"
              onChange={(event) =>
                setFeedback({ ...feedback, disliked: event.target.value })
              }
              value={feedback.disliked}
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium">What would you like to focus on next?</span>
            <input
              className="mt-2 h-11 w-full rounded-xl border border-border bg-black/20 px-3 outline-none focus:border-white/35"
              onChange={(event) =>
                setFeedback({ ...feedback, focus: event.target.value })
              }
              value={feedback.focus}
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium">Has weekly availability changed?</span>
            <input
              className="mt-2 h-11 w-full rounded-xl border border-border bg-black/20 px-3 outline-none focus:border-white/35"
              onChange={(event) =>
                setFeedback({ ...feedback, availability: event.target.value })
              }
              value={feedback.availability}
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium">Session length</span>
            <select
              className="mt-2 h-11 w-full rounded-xl border border-border bg-black/20 px-3 outline-none focus:border-white/35"
              onChange={(event) =>
                setFeedback({ ...feedback, duration: event.target.value })
              }
              value={feedback.duration}
            >
              <option value="shorter">Shorter</option>
              <option value="unchanged">Unchanged</option>
              <option value="longer">Longer</option>
            </select>
          </label>
          <label className="block text-sm">
            <span className="font-medium">Anything else to change?</span>
            <textarea
              className="mt-2 min-h-24 w-full rounded-xl border border-border bg-black/20 p-3 outline-none focus:border-white/35"
              onChange={(event) =>
                setFeedback({ ...feedback, changes: event.target.value })
              }
              value={feedback.changes}
            />
          </label>
        </div>
        {notice ? <p className="mt-4 text-sm text-emerald-300">{notice}</p> : null}
        <Button
          className="mt-5 h-12 w-full"
          disabled={isSaving}
          onClick={saveReview}
          type="button"
        >
          <CheckCircle2 className="mr-2 size-4" />
          {isSaving ? "Saving…" : "Save block review"}
        </Button>
      </section>
    </div>
  );
}
