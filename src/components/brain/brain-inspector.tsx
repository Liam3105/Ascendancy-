"use client";

import { LoaderCircle } from "lucide-react";
import { useMemo } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useBrainData } from "@/hooks/use-brain-data";
import { useTrainingDataSource } from "@/hooks/use-training-data";
import { createBrainInsights } from "@/lib/brain/insight-service";
import { createRecommendations } from "@/lib/brain/recommendation-service";
import { selectCoachContext } from "@/lib/brain/context-service";

function InspectorSection({ title, value }: { title: string; value: unknown }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <h2 className="text-sm font-medium">{title}</h2>
      <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-words rounded-xl bg-black/20 p-3 text-xs leading-5 text-muted-foreground">
        {JSON.stringify(value, null, 2)}
      </pre>
    </section>
  );
}

/** Development-only tool for inspecting the exact, scoped context used by Coach. */
export function BrainInspector() {
  const { user, isConfigured } = useAuth();
  const referenceDate = useMemo(() => new Date(), []);
  const training = useTrainingDataSource(user?.id, referenceDate);
  const brain = useBrainData(user?.id, training.data, referenceDate);

  if (!isConfigured) {
    return (
      <p className="rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">
        Connect Supabase to inspect a real member context.
      </p>
    );
  }
  if (!user) {
    return (
      <p className="rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">
        Sign in to inspect your private Brain context.
      </p>
    );
  }
  if (brain.isLoading) {
    return (
      <div className="grid min-h-40 place-items-center">
        <LoaderCircle className="size-5 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (brain.error) {
    return (
      <p className="rounded-2xl border border-amber-300/15 bg-amber-300/[0.06] p-4 text-sm text-amber-100/80">
        {brain.error.message}
      </p>
    );
  }
  if (!brain.data) return null;

  return (
    <div className="space-y-4">
      <InspectorSection title="Aggregated UserContext" value={brain.data} />
      <InspectorSection
        title="Programme-generation Coach context"
        value={selectCoachContext(brain.data, "programme_generation")}
      />
      <InspectorSection
        title="Deterministic recommendations"
        value={createRecommendations(brain.data, referenceDate)}
      />
      <InspectorSection
        title="Deterministic insights"
        value={createBrainInsights(brain.data)}
      />
    </div>
  );
}
