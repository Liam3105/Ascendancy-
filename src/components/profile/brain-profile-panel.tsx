"use client";

import {
  BrainCircuit,
  Check,
  ChevronDown,
  History,
  LoaderCircle,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { useBrainData } from "@/hooks/use-brain-data";
import type { BrainMemoryCategory } from "@/lib/brain/types";

const memoryCategories: Array<{ value: BrainMemoryCategory; label: string }> = [
  { value: "training_preference", label: "Training preference" },
  { value: "exercise_preference", label: "Exercise preference" },
  { value: "exercise_dislike", label: "Exercise to avoid" },
  { value: "schedule", label: "Schedule" },
  { value: "equipment", label: "Equipment" },
  { value: "nutrition_preference", label: "Nutrition preference" },
  { value: "lifestyle_context", label: "Lifestyle" },
  { value: "recovery_context", label: "Recovery" },
  { value: "other", label: "Other" },
];

function readableValue(value: Record<string, unknown>) {
  const stringValue = Object.values(value).find(
    (item): item is string => typeof item === "string" && item.trim().length > 0,
  );
  return stringValue ?? "Saved context";
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export function BrainProfilePanel() {
  const { user, isConfigured } = useAuth();
  const referenceDate = useMemo(() => new Date(), []);
  const brain = useBrainData(user?.id, null, referenceDate);
  const [isAdding, setIsAdding] = useState(false);
  const [note, setNote] = useState("");
  const [category, setCategory] = useState<BrainMemoryCategory>("other");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function addMemory() {
    const trimmed = note.trim();
    if (!trimmed) return;
    setIsSaving(true);
    setNotice(null);
    try {
      await brain.saveMemory({
        category,
        key: trimmed
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "")
          .slice(0, 120),
        value: { note: trimmed },
        source: "explicit_user_statement",
        confidence: "high",
        importance: 3,
        userEditable: true,
      });
      setNote("");
      setIsAdding(false);
      setNotice("Saved to your coaching context.");
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "We couldn’t save that context.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function saveEdit(memoryId: string) {
    const trimmed = editingText.trim();
    if (!trimmed) return;
    const memory = brain.data?.memories.find((item) => item.id === memoryId);
    if (!memory) return;
    setIsSaving(true);
    setNotice(null);
    try {
      await brain.updateMemory(memoryId, {
        key: memory.key,
        value: { note: trimmed },
      });
      setEditingId(null);
      setNotice("Saved context updated.");
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "We couldn’t update that context.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function removeMemory(memoryId: string) {
    setIsSaving(true);
    setNotice(null);
    try {
      await brain.deleteMemory(memoryId);
      setNotice("Saved context removed.");
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "We couldn’t remove that context.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  if (!isConfigured || !user) return null;

  return (
    <section className="mt-5 rounded-3xl border border-border bg-card p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-emerald-400/10 text-emerald-300">
          <BrainCircuit className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
            Ascendancy Brain
          </p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight">
            Your coaching context
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Keep the preferences and constraints that make your plan feel personal.
          </p>
        </div>
      </div>

      <div className="mt-5 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4">
        <div className="flex gap-3">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-300" />
          <p className="text-sm leading-6 text-muted-foreground">
            This context is private to your account. You can review, change, or remove
            it at any time.
          </p>
        </div>
      </div>

      {brain.isLoading ? (
        <div className="mt-5 grid min-h-24 place-items-center">
          <LoaderCircle className="size-4 animate-spin text-muted-foreground" />
        </div>
      ) : brain.error ? (
        <p className="mt-5 rounded-2xl border border-amber-300/15 bg-amber-300/[0.06] p-4 text-sm leading-6 text-amber-100/80">
          Your Brain data is ready in the app, but the database migration still needs to
          be applied before it can load.
        </p>
      ) : (
        <>
          <div className="mt-5 space-y-2">
            {brain.data?.memories.length ? (
              brain.data.memories.map((memory) => (
                <article
                  className="rounded-2xl border border-border bg-black/10 p-3.5"
                  key={memory.id}
                >
                  {editingId === memory.id ? (
                    <div className="space-y-3">
                      <label className="sr-only" htmlFor={`memory-${memory.id}`}>
                        Saved context
                      </label>
                      <input
                        className="h-11 w-full rounded-xl border border-border bg-black/20 px-3 text-sm outline-none transition focus:border-white/35"
                        id={`memory-${memory.id}`}
                        onChange={(event) => setEditingText(event.target.value)}
                        value={editingText}
                      />
                      <div className="flex gap-2">
                        <Button
                          className="h-9 px-3"
                          disabled={isSaving || !editingText.trim()}
                          onClick={() => saveEdit(memory.id)}
                          type="button"
                        >
                          <Check className="mr-1.5 size-3.5" /> Save
                        </Button>
                        <Button
                          className="h-9 px-3"
                          disabled={isSaving}
                          onClick={() => setEditingId(null)}
                          type="button"
                          variant="ghost"
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-foreground">
                          {readableValue(memory.value)}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {memoryCategories.find(
                            (item) => item.value === memory.category,
                          )?.label ?? "Saved context"}
                          {memory.lastConfirmedAt
                            ? ` · confirmed ${formatDate(memory.lastConfirmedAt)}`
                            : ""}
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        {memory.userEditable ? (
                          <Button
                            aria-label="Edit saved context"
                            className="size-9 p-0"
                            disabled={isSaving}
                            onClick={() => {
                              setEditingId(memory.id);
                              setEditingText(readableValue(memory.value));
                            }}
                            type="button"
                            variant="ghost"
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                        ) : null}
                        <Button
                          aria-label="Remove saved context"
                          className="size-9 p-0 text-muted-foreground hover:text-red-200"
                          disabled={isSaving}
                          onClick={() => removeMemory(memory.id)}
                          type="button"
                          variant="ghost"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  )}
                </article>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-border p-4">
                <p className="text-sm font-medium">Nothing saved yet</p>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  Save an exercise preference, schedule constraint, or detail Coach
                  should keep in mind.
                </p>
              </div>
            )}
          </div>

          {isAdding ? (
            <div className="mt-4 space-y-3 rounded-2xl border border-border bg-black/10 p-3.5">
              <label className="sr-only" htmlFor="brain-memory-note">
                What should Ascendancy remember?
              </label>
              <input
                className="h-11 w-full rounded-xl border border-border bg-black/20 px-3 text-sm outline-none transition focus:border-white/35"
                id="brain-memory-note"
                maxLength={120}
                onChange={(event) => setNote(event.target.value)}
                placeholder="For example: I train before work on weekdays"
                value={note}
              />
              <div className="flex gap-2">
                <label className="sr-only" htmlFor="brain-memory-category">
                  Context category
                </label>
                <select
                  className="h-10 min-w-0 flex-1 rounded-xl border border-border bg-black/20 px-3 text-sm text-foreground outline-none"
                  id="brain-memory-category"
                  onChange={(event) =>
                    setCategory(event.target.value as BrainMemoryCategory)
                  }
                  value={category}
                >
                  {memoryCategories.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
                <Button
                  className="h-10 px-3"
                  disabled={isSaving || !note.trim()}
                  onClick={addMemory}
                  type="button"
                >
                  {isSaving ? <LoaderCircle className="size-4 animate-spin" /> : "Save"}
                </Button>
              </div>
            </div>
          ) : (
            <Button
              className="mt-4 h-11 w-full"
              onClick={() => setIsAdding(true)}
              type="button"
              variant="ghost"
            >
              <Plus className="mr-2 size-4" /> Add something Coach should remember
            </Button>
          )}
        </>
      )}

      {notice ? (
        <p className="mt-4 text-sm text-emerald-300" role="status">
          {notice}
        </p>
      ) : null}
      {brain.data?.timeline.length ? (
        <details className="group mt-6 border-t border-border pt-5">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium text-foreground">
            <History className="size-4 text-muted-foreground" />
            Journey timeline
            <ChevronDown className="ml-auto size-4 text-muted-foreground transition group-open:rotate-180" />
          </summary>
          <div className="mt-4 space-y-3 border-l border-border pl-4">
            {brain.data.timeline.slice(0, 8).map((event) => (
              <div key={event.id}>
                <p className="text-sm font-medium">{event.title}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {formatDate(event.occurredAt)}
                </p>
              </div>
            ))}
          </div>
        </details>
      ) : null}
    </section>
  );
}
