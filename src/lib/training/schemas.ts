import { z } from "zod";

export const progressionMethodSchema = z.enum([
  "double_progression",
  "load_progression",
  "rep_progression",
]);

export const deloadStrategySchema = z.object({
  setReductionPercent: z.number().min(25).max(70),
  loadReductionPercent: z.number().min(5).max(30),
  targetRir: z.number().min(2).max(5),
  guidance: z.string().min(20).max(500),
});

export const programmePreferencesSchema = z.object({
  experience: z.enum(["beginner", "intermediate", "advanced"]),
  daysPerWeek: z.number().int().min(2).max(6),
  preferredDays: z.array(z.string().min(2).max(20)).max(7),
  maximumSessionMinutes: z.number().int().min(30).max(180),
  equipment: z.array(z.string().min(1).max(80)).max(20),
  preferredExercises: z.array(z.string().min(1).max(120)).max(30),
  excludedExercises: z.array(z.string().min(1).max(120)).max(30),
  priorityMuscles: z.array(z.string().min(1).max(80)).min(1).max(6),
  trainingStyle: z.string().max(160).nullable(),
  constraints: z.string().max(500).nullable(),
});

export const exercisePrescriptionSchema = z
  .object({
    id: z.string().min(1),
    exerciseId: z.string().min(1),
    exerciseName: z.string().min(2).max(120),
    movementPattern: z.string().min(2).max(80),
    primaryMuscles: z.array(z.string().min(2).max(80)).min(1).max(4),
    sets: z.number().int().min(1).max(8),
    repMin: z.number().int().min(1).max(30),
    repMax: z.number().int().min(1).max(30),
    restSeconds: z.number().int().min(30).max(300),
    loadIncrementKg: z
      .number()
      .refine(
        (value) => [0.5, 1, 1.25, 2, 2.5, 5].includes(value),
        "Load increment must match usable gym equipment.",
      ),
    targetRir: z.number().min(0).max(5),
    progressionMethod: progressionMethodSchema,
    reasonForSelection: z.string().min(12).max(400),
  })
  .refine((exercise) => exercise.repMax >= exercise.repMin, {
    message: "Maximum reps must be greater than or equal to minimum reps.",
    path: ["repMax"],
  });

export const trainingDayPlanSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(2).max(80),
  focus: z.string().min(2).max(160),
  estimatedMinutes: z.number().int().min(20).max(180),
  exercises: z.array(exercisePrescriptionSchema).min(3).max(10),
});

export const programmeProposalSchema = z
  .object({
    id: z.string().min(1),
    programmeName: z.string().min(3).max(120),
    primaryGoal: z.string().min(3).max(160),
    secondaryGoals: z.array(z.string().min(2).max(160)).max(5),
    daysPerWeek: z.number().int().min(2).max(6),
    blockLengthWeeks: z.number().int().min(4).max(16),
    deloadWeek: z.number().int().min(5).max(17),
    estimatedSessionMinutes: z.number().int().min(30).max(180),
    priorityMuscles: z.array(z.string().min(2).max(80)).min(1).max(6),
    preferences: programmePreferencesSchema,
    trainingDays: z.array(trainingDayPlanSchema).min(2).max(6),
    deloadStrategy: deloadStrategySchema,
    rationale: z.string().min(30).max(1200),
    generatedAt: z.string().datetime(),
  })
  .superRefine((proposal, context) => {
    if (proposal.deloadWeek !== proposal.blockLengthWeeks + 1) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "The deload must follow the productive training weeks.",
        path: ["deloadWeek"],
      });
    }
    if (proposal.trainingDays.length !== proposal.daysPerWeek) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Training-day count must match days per week.",
        path: ["trainingDays"],
      });
    }
    if (
      proposal.trainingDays.some(
        (day) => day.estimatedMinutes > proposal.estimatedSessionMinutes + 15,
      )
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "A session exceeds the stated time preference by too much.",
        path: ["trainingDays"],
      });
    }
  });

export type ProgrammeProposalInput = z.infer<typeof programmeProposalSchema>;
