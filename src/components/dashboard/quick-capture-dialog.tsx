"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Camera, Scale, Utensils, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { QuickAction } from "@/components/dashboard/quick-actions";
import type { DashboardUnits } from "@/lib/dashboard/types";

interface QuickCaptureDialogProps {
  action: Exclude<QuickAction, "workout"> | null;
  units: DashboardUnits;
  onClose: () => void;
  onLogNutrition: (calories: number, protein: number) => Promise<void>;
  onLogWeight: (weight: number) => Promise<void>;
  onPhotoSelected: (file: File) => Promise<"saved" | "local">;
}

const copy = {
  weight: {
    title: "Log weight",
    description: "Add today’s weigh-in to refresh your trend.",
  },
  nutrition: {
    title: "Log nutrition",
    description: "Add a quick calorie and protein total for today.",
  },
  photo: {
    title: "Add progress photo",
    description: "Choose a photo to keep with today’s progress.",
  },
};

export function QuickCaptureDialog({
  action,
  units,
  onClose,
  onLogNutrition,
  onLogWeight,
  onPhotoSelected,
}: QuickCaptureDialogProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function saveWeight(formData: FormData) {
    const value = Number(formData.get("weight"));
    if (!Number.isFinite(value) || value <= 0) {
      setError("Enter a valid weight to continue.");
      return;
    }
    setError(null);
    setIsSaving(true);
    try {
      await onLogWeight(value);
      onClose();
    } catch (submissionError) {
      setError(
        submissionError instanceof Error
          ? submissionError.message
          : "Unable to save weight.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function saveNutrition(formData: FormData) {
    const calories = Number(formData.get("calories"));
    const protein = Number(formData.get("protein"));
    if (
      !Number.isFinite(calories) ||
      calories < 0 ||
      !Number.isFinite(protein) ||
      protein < 0
    ) {
      setError("Enter valid calorie and protein amounts.");
      return;
    }
    setError(null);
    setIsSaving(true);
    try {
      await onLogNutrition(calories, protein);
      onClose();
    } catch (submissionError) {
      setError(
        submissionError instanceof Error
          ? submissionError.message
          : "Unable to save nutrition.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function savePhoto(formData: FormData) {
    const entry = formData.get("photo");
    if (!(entry instanceof File) || entry.size === 0) {
      setError("Choose an image to continue.");
      return;
    }
    setError(null);
    setNotice(null);
    setIsSaving(true);
    try {
      const result = await onPhotoSelected(entry);
      setNotice(
        result === "saved"
          ? "Photo added to today’s progress."
          : "Photo selected for this local session. Connect storage to keep it permanently.",
      );
    } catch (submissionError) {
      setError(
        submissionError instanceof Error
          ? submissionError.message
          : "Unable to add photo.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <AnimatePresence>
      {action ? (
        <motion.div
          animate={{ opacity: 1 }}
          className="fixed inset-0 z-50 flex items-end bg-black/70 p-3 backdrop-blur-sm sm:items-center sm:justify-center"
          exit={{ opacity: 0 }}
          initial={{ opacity: 0 }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
        >
          <motion.div
            animate={{ opacity: 1, y: 0 }}
            aria-labelledby="quick-capture-title"
            aria-modal="true"
            className="w-full max-w-md rounded-3xl border border-white/[0.13] bg-[#1b1d22] p-5 shadow-2xl sm:p-6"
            exit={{ opacity: 0, y: 16 }}
            initial={{ opacity: 0, y: 20 }}
            role="dialog"
            transition={{ duration: 0.2, ease: "easeOut" }}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex gap-3">
                <span className="grid size-10 place-items-center rounded-2xl bg-white/[0.07] text-foreground">
                  {action === "weight" ? (
                    <Scale className="size-5" />
                  ) : action === "nutrition" ? (
                    <Utensils className="size-5" />
                  ) : (
                    <Camera className="size-5" />
                  )}
                </span>
                <div>
                  <h2
                    className="text-lg font-semibold tracking-tight"
                    id="quick-capture-title"
                  >
                    {copy[action].title}
                  </h2>
                  <p className="mt-1 text-sm leading-5 text-muted-foreground">
                    {copy[action].description}
                  </p>
                </div>
              </div>
              <Button
                aria-label="Close"
                onClick={onClose}
                size="icon"
                type="button"
                variant="ghost"
              >
                <X className="size-4" />
              </Button>
            </div>

            {action === "weight" ? (
              <form action={saveWeight} className="mt-6 space-y-4">
                <label className="block">
                  <span className="text-sm font-medium">
                    Weight ({units === "imperial" ? "lb" : "kg"})
                  </span>
                  <input
                    autoFocus
                    className="mt-2 h-12 w-full rounded-xl border border-border bg-black/20 px-3 text-base outline-none transition focus:border-white/35"
                    inputMode="decimal"
                    min="1"
                    name="weight"
                    placeholder={units === "imperial" ? "e.g. 220.0" : "e.g. 100.0"}
                    step="0.1"
                    type="number"
                  />
                </label>
                {error ? <p className="text-sm text-rose-300">{error}</p> : null}
                <Button className="h-12 w-full" disabled={isSaving} type="submit">
                  {isSaving ? "Saving…" : "Save weight"}
                </Button>
              </form>
            ) : null}

            {action === "nutrition" ? (
              <form action={saveNutrition} className="mt-6 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-sm font-medium">Calories</span>
                    <input
                      autoFocus
                      className="mt-2 h-12 w-full rounded-xl border border-border bg-black/20 px-3 text-base outline-none transition focus:border-white/35"
                      inputMode="numeric"
                      min="0"
                      name="calories"
                      placeholder="0"
                      type="number"
                    />
                  </label>
                  <label className="block">
                    <span className="text-sm font-medium">Protein (g)</span>
                    <input
                      className="mt-2 h-12 w-full rounded-xl border border-border bg-black/20 px-3 text-base outline-none transition focus:border-white/35"
                      inputMode="numeric"
                      min="0"
                      name="protein"
                      placeholder="0"
                      type="number"
                    />
                  </label>
                </div>
                {error ? <p className="text-sm text-rose-300">{error}</p> : null}
                <Button className="h-12 w-full" disabled={isSaving} type="submit">
                  {isSaving ? "Saving…" : "Save nutrition"}
                </Button>
              </form>
            ) : null}

            {action === "photo" ? (
              <form action={savePhoto} className="mt-6 space-y-4">
                <label className="block">
                  <span className="text-sm font-medium">Photo</span>
                  <input
                    accept="image/jpeg,image/png,image/webp"
                    className="mt-2 block w-full rounded-xl border border-dashed border-border bg-black/20 px-3 py-3 text-sm text-muted-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-white/[0.08] file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-foreground"
                    name="photo"
                    type="file"
                  />
                </label>
                {error ? <p className="text-sm text-rose-300">{error}</p> : null}
                {notice ? <p className="text-sm text-emerald-300">{notice}</p> : null}
                <Button className="h-12 w-full" disabled={isSaving} type="submit">
                  {isSaving ? "Adding…" : "Add photo"}
                </Button>
              </form>
            ) : null}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
