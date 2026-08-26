# Ascendancy Brain

The Ascendancy Brain is the application’s structured intelligence layer. It aggregates member-owned data into a small, task-specific `UserContext` for deterministic insights, recommendations, programme coaching, and future AI providers. It is not a raw-data prompt dump.

## What is persisted

The `20260823010000_ascendancy_brain.sql` migration adds the following member-owned records:

- `brain_goals` keeps rich active and historic goals while retaining a link to the original onboarding goal.
- `brain_memories` stores explicit preferences and carefully marked observations. Each record has a category, source, confidence, importance, expiry, confirmation time, and archive state.
- `member_timeline_events` stores deduplicated journey moments with optional linked entities and media references.
- `weekly_snapshots` stores compact weekly summaries when a scheduled job or future workflow elects to save one.
- `brain_audit_events` is an immutable, database-written audit trail for derived timeline records.

Raw source data remains in existing tables such as `weight_logs`, `daily_checkins`, `nutrition_logs`, `training_sessions`, and `progress_photos`.

## Privacy model

Every new member table has row-level security enabled and an owner-only policy based on `auth.uid()`. Timeline and audit-trigger functions are `security definer`, do not accept browser execution, and write only records tied to the originating row’s `user_id`. The browser never receives a service-role key.

Members manage their own saved context from **Profile → Ascendancy Brain**. Explicit statements are saved with high confidence. Inferred/system observations must remain reviewable and should be confirmed before being treated as a durable preference. A member can edit, archive, or permanently delete their memories.

## Context and coaching

`src/lib/brain/context-service.ts` builds `UserContext` using only typed, relevant fields. `selectCoachContext` selects a concise task-specific subset for programme generation, nutrition coaching, exercise swaps, weekly reviews, or general coaching. The existing local Coach uses this interface now; a future AI provider must receive the same scoped contract and cannot write a programme or memory without the existing validation/review path.

## Deterministic intelligence

The Brain currently includes explainable utilities for:

- active and historic goal transitions;
- current/previous seven-day weight trends;
- milestone detection and deduplication;
- prioritised recommendations;
- weight, training, nutrition, and recovery insights;
- weekly snapshots and longer-term summaries.

The development-only route `/dev/brain` exposes the aggregated context, selected coach context, recommendations, and insights for the signed-in member. It is excluded from production builds.

## Applying the migration

Apply all files in `supabase/migrations/` in filename order. For an existing project, the new migration may be run after the prior foundation and training migrations. It backfills current onboarding goals into `brain_goals`, replaces the onboarding function so future onboarding creates both records, and adds automatic timeline events for joining, onboarding completion, first weigh-in, first completed training session, and programme activation.

The migration also persists weight-loss and completed-workout milestones from database triggers. Their partial unique index makes the operation idempotent across devices and repeated writes.

After applying it, verify the tables and RLS policies in Supabase Dashboard → Database, then sign in and open `/profile` to manage private Brain context. See the repository README for the complete Supabase setup and RLS verification flow.
