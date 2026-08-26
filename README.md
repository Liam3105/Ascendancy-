# Ascendancy

Ascendancy is a premium, mobile-first Progressive Web App for helping people act deliberately on their health. It includes the production application foundation and a personal Home dashboard for goals, weight trends, daily mission progress, and score-based insights.

## Stack

- Next.js 15, React 19, TypeScript, Tailwind CSS, shadcn/ui conventions
- Supabase Auth and PostgreSQL with row-level security
- Framer Motion, Recharts, React Hook Form, and Zod
- PWA manifest and production service-worker registration

## Getting started

1. Install Node.js 20.9+ and npm 10+.
2. Copy `.env.example` to `.env.local` and enter your Supabase project URL and publishable key. The legacy anonymous-key variable remains supported only for existing projects.
3. Run `npm install`.
4. Apply every migration in order from `supabase/migrations/` using the Supabase CLI or SQL editor.
5. In Supabase Auth, enable email/password sign-in, set the site URL, and add `http://localhost:3000/auth/callback`, `http://localhost:3000/auth/callback?next=/onboarding`, and `http://localhost:3000/auth/callback?next=/reset-password` plus their production equivalents to Redirect URLs.
6. Start the app with `npm run dev`.

## Quality gates

Run these before opening a pull request:

```bash
npm run format:check
npm run lint
npm run typecheck
npm run build
```

Husky and lint-staged run ESLint and Prettier against staged changes. GitHub Actions applies the same quality gates to pushes to `main` and pull requests. Dependabot submits weekly dependency updates.

## Project structure

```text
src/
  app/                  Route-level UI, metadata, and global styles
  components/
    auth/               Password auth and account-recovery experiences
    dashboard/          Composed Home dashboard cards, charts, and quick capture UI
    brain/              Scoped personal context, deterministic intelligence, and privacy utilities
    layout/             App shell and responsive navigation
    training/           Workout home, active session, Coach, review, and exercise UI
    ui/                 shadcn-compatible primitive components
  hooks/                Typed Supabase session and owner-scoped data hooks
  lib/
    dashboard/          Dashboard projections, score logic, and deterministic insights
    training/           Guarded programme schemas, coaching provider, and progression rules
    supabase/           Browser, server, and middleware clients
    utils.ts            Shared styling utilities
  types/                Generated/shared database type boundary
supabase/migrations/    Versioned PostgreSQL schema changes
public/                 PWA manifest, service worker, and icons
```

## Architecture conventions

- Server Components are the default. Mark components client-side only when they need browser APIs, interaction, or animation.
- Keep routes thin; compose feature-level UI from `components/` and business/data concerns from `lib/`.
- Use `@/` imports and the `cn` utility for class composition.
- Validate all user-controlled values with Zod at every server boundary; derive TypeScript types from the schema.
- Add migrations rather than editing applied SQL. Every user-owned table must enable RLS with narrowly scoped policies.
- Never expose a Supabase service-role key to the browser or commit `.env.local`.

## Data and authentication foundation

The foundation supports email/password sign-up, sign-in, password recovery, password reset, and sign-out. `src/hooks/use-auth.ts` owns session state; `src/hooks/use-user-data.ts` provides typed owner-scoped collection hooks for every data domain.

The second migration creates private tables for profiles, goals, weight logs, daily check-ins, workouts, workout sessions, exercises, nutrition, measurements, progress photos, and milestones. It also provisions a private `progress-photos` Storage bucket. All application records have direct owner-only RLS policies; database-enforced onboarding is a single authenticated transaction that creates the initial profile, goal, and weight log together.

## Home dashboard

The Home route composes existing owner-scoped hooks into a typed dashboard projection. It uses real profile, goal, weight, nutrition, and workout-session records when Supabase is configured. Without local Supabase variables, a clearly isolated typed fallback supplies realistic data so the interface remains usable during frontend development.

The daily Ascendancy Score and Today’s Insight are deterministic utilities in `src/lib/dashboard/`. Quick weight and nutrition capture write to Supabase when a signed-in backend is available; otherwise they update only the local fallback session. Progress photos use the private `progress-photos` bucket created by the data migration.

## Adaptive training and Coach

The training migrations add programmes, configurable blocks and deloads, training weeks and days, prescriptions, sessions and set logs, reviews, revisions, exercise library records, and auditable Coach conversations/proposals. Each member-owned record is protected by owner-scoped RLS; global exercise-library records are readable but not editable by normal users.

`src/lib/training/schemas.ts` is the boundary for Coach programme output. A proposal is parsed by Zod and passed through deterministic guardrails before it can be shown or saved. `src/lib/training/ai-provider.ts` exposes a replaceable provider contract and includes a deterministic local provider, so no AI API key is required for development. A production AI provider should run server-side, return the same schema, and never bypass proposal validation or member approval.

When Supabase is connected, Coach conversations, messages, structured programme proposals, and accepted programme revisions are saved under the authenticated member. The latest conversation restores after refresh. Clear first-person preferences—such as “I dislike lunges”—are also saved as high-confidence, editable Brain memories. Ambiguous chat is not silently promoted to memory.

### Real AI Coach

The Coach can use OpenAI's Responses API through the authenticated server route at `/api/coach/respond`. Add these **server-only** variables to `.env.local` (and to your deployment host), then restart the app:

```bash
OPENAI_API_KEY=your-openai-api-key
OPENAI_COACH_MODEL=gpt-5-mini
```

Never prefix the API key with `NEXT_PUBLIC_`, put it in a browser setting, or commit it. The route authenticates the Ascendancy member, applies a small per-process request limit, sends only the bounded Coach context and recent conversation, and validates every model-suggested programme through Zod and deterministic guardrails before it reaches the review UI. Without the key, the interface explicitly uses the local planning fallback; it never silently represents a fallback response as real AI. Add a shared rate-limit store before a multi-instance public deployment.

## Workout persistence

An authenticated programme can be activated from an accepted Coach proposal (or a system programme template through `activateProgrammeTemplate`). Activation is an atomic database function: it creates the member-owned programme, Block 1, productive and deload weeks, prescriptions, and the sessions matching the member’s chosen days.

The active-workout screen saves a user-scoped snapshot in browser storage immediately, then debounces an idempotent Supabase sync. A `client_session_id` prevents duplicate active sessions; finishing updates that same server session rather than creating another record. Completed working sets are the source for exercise history, suggested starting loads, session volume, and block adherence. A stored workout is restored automatically after refresh, navigation, or a temporary network outage. This is resilient local recovery with deferred server synchronisation; it is not a claim of full offline-first sync or multi-device conflict resolution.

To enable production persistence:

1. Create a Supabase project and copy its **Project URL** and **anon/publishable key** into a local `.env.local` using `.env.example` as the template. Never use a service-role key in this app.
2. Apply every SQL file in `supabase/migrations/` in filename order. With the Supabase CLI, link the project and run `supabase db push`; alternatively run each file in the Dashboard SQL Editor in order. This includes the exercise-library seed, `activate_programme_from_proposal` function, and the `20260826000000_persistence_reconciliation.sql` history/timeline reconciliation.
3. In Supabase Authentication, enable Email provider, configure the site URL and callback URLs listed in Getting started, then create an account from `/sign-up` and complete onboarding.
4. Open **Workouts → Coach**, provide your goal, available days, session length, and preferences, then accept the validated proposal. Select today’s workout, log sets, and finish it. The session will appear under **History** after the next data refresh.

`NEXT_PUBLIC_ENABLE_TRAINING_DEMO=true` and `NEXT_PUBLIC_ENABLE_DASHBOARD_DEMO=true` only enable their isolated fixtures in development. They are intentionally ignored in production and should never be used for real member data.

After applying migrations, run [`supabase/verification/persistence-checks.sql`](supabase/verification/persistence-checks.sql) in the Supabase SQL Editor. It is read-only and reports the required tables, whether RLS is enabled, applicable policies, and the privacy configuration of the progress-photo bucket.

### Verifying RLS

Sign in as two different test accounts. As either account, query a member-owned table (for example `training_sessions`) through the app’s anonymous key: only the current account’s rows should be returned. An insert or update using another account’s `user_id` must be rejected. The `progress-photos` bucket is private and its storage policies require the first folder segment to equal the authenticated user ID. Keep SQL migration/application access restricted to trusted administrators; the service-role key must remain server-only.

## Ascendancy Brain

The Ascendancy Brain aggregates the existing member-owned data into a typed, task-specific context for Coach, deterministic recommendations, insights, goal history, milestones, and weekly summaries. It persists only intentional context and compact derived records; raw health and training data stays in the existing source tables.

Apply `20260823010000_ascendancy_brain.sql` after the existing migrations. It creates owner-scoped Brain goals, memories, timeline events, weekly snapshots, and audit records; adds automatic early-journey, weight-loss, and workout-consistency milestones; and keeps future onboarding goals synchronized. RLS is enabled on every new table. Members can manage their saved context on **Profile**. In development, `/dev/brain` inspects the signed-in member’s structured context; the route returns 404 in production. See [the Brain architecture guide](docs/ASCENDANCY_BRAIN.md) for the data model and privacy controls.

## Design system

The permanent visual baseline is dark, calm, and high-contrast: neutral zinc surfaces, restrained white emphasis, generous spacing, rounded 16px cards, and short purposeful motion. Theme tokens live in `src/app/globals.css`; Tailwind semantic tokens map to those values in `tailwind.config.ts`.

## Deployment

Deploy to Vercel or a Node-compatible Next.js host. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and (when real Coach is enabled) `OPENAI_API_KEY` in the host environment. Build with `npm run build` and serve with `npm run start`. The service worker registers only in production to keep local development predictable.
