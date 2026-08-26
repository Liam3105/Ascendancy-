-- Adaptive training engine. Programme data is owned by the member and all proposed
-- changes remain reviewable before they become active programme records.
create type public.programme_status as enum ('draft', 'planned', 'active', 'paused', 'completed');
create type public.training_block_status as enum ('planned', 'active', 'deload', 'review', 'completed');
create type public.training_week_phase as enum ('productive', 'deload', 'review');
create type public.training_session_status as enum ('planned', 'in_progress', 'completed', 'skipped');
create type public.programme_proposal_status as enum ('draft', 'proposed', 'accepted', 'rejected', 'applied');

create table public.exercise_library (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade,
  is_global boolean not null default false,
  name text not null check (char_length(trim(name)) between 2 and 120),
  movement_pattern text not null check (char_length(trim(movement_pattern)) between 2 and 80),
  primary_muscles text[] not null check (cardinality(primary_muscles) between 1 and 4),
  secondary_muscles text[] not null default '{}',
  equipment text not null check (char_length(trim(equipment)) between 2 and 80),
  technique_instructions text not null check (char_length(technique_instructions) between 20 and 6000),
  common_mistakes text[] not null default '{}',
  default_rest_seconds integer not null default 90 check (default_rest_seconds between 30 and 300),
  demonstration_video_url text check (demonstration_video_url ~ '^https?://'),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  check ((is_global and owner_id is null) or (not is_global and owner_id is not null))
);

create table public.exercise_alternatives (
  id uuid primary key default gen_random_uuid(),
  exercise_id uuid not null references public.exercise_library(id) on delete cascade,
  alternative_exercise_id uuid not null references public.exercise_library(id) on delete cascade,
  rationale text check (char_length(rationale) <= 500),
  created_at timestamptz not null default timezone('utc', now()),
  unique (exercise_id, alternative_exercise_id),
  check (exercise_id <> alternative_exercise_id)
);

create table public.training_programmes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 3 and 120),
  primary_goal text not null check (char_length(trim(primary_goal)) between 3 and 160),
  secondary_goals jsonb not null default '[]'::jsonb check (jsonb_typeof(secondary_goals) = 'array'),
  status public.programme_status not null default 'draft',
  preferences jsonb not null default '{}'::jsonb check (jsonb_typeof(preferences) = 'object'),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.training_blocks (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.training_programmes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  block_number integer not null check (block_number >= 1),
  starts_on date not null,
  planned_ends_on date not null,
  productive_weeks integer not null check (productive_weeks between 4 and 16),
  deload_week_number integer not null check (deload_week_number between 5 and 17),
  goals_snapshot jsonb not null default '{}'::jsonb check (jsonb_typeof(goals_snapshot) = 'object'),
  priority_muscles text[] not null default '{}',
  training_days_per_week integer not null check (training_days_per_week between 2 and 6),
  session_duration_minutes integer not null check (session_duration_minutes between 30 and 180),
  exercise_preferences jsonb not null default '{}'::jsonb check (jsonb_typeof(exercise_preferences) = 'object'),
  exercise_exclusions text[] not null default '{}',
  progression_strategy text not null default 'double_progression' check (progression_strategy in ('double_progression', 'load_progression', 'rep_progression')),
  deload_strategy jsonb not null check (jsonb_typeof(deload_strategy) = 'object'),
  status public.training_block_status not null default 'planned',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (programme_id, block_number),
  check (deload_week_number = productive_weeks + 1),
  check (planned_ends_on >= starts_on)
);

create table public.training_weeks (
  id uuid primary key default gen_random_uuid(),
  block_id uuid not null references public.training_blocks(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  week_number integer not null check (week_number between 1 and 17),
  phase public.training_week_phase not null default 'productive',
  starts_on date not null,
  ends_on date not null,
  created_at timestamptz not null default timezone('utc', now()),
  unique (block_id, week_number),
  check (ends_on >= starts_on)
);

create table public.training_days (
  id uuid primary key default gen_random_uuid(),
  block_id uuid not null references public.training_blocks(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  day_order integer not null check (day_order between 1 and 7),
  preferred_day_of_week smallint check (preferred_day_of_week between 0 and 6),
  name text not null check (char_length(trim(name)) between 2 and 80),
  focus text not null check (char_length(trim(focus)) between 2 and 160),
  estimated_duration_minutes integer not null check (estimated_duration_minutes between 20 and 180),
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (block_id, day_order)
);

create table public.exercise_prescriptions (
  id uuid primary key default gen_random_uuid(),
  training_day_id uuid not null references public.training_days(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  exercise_id uuid not null references public.exercise_library(id) on delete restrict,
  position integer not null check (position >= 0),
  working_sets integer not null check (working_sets between 1 and 8),
  rep_min integer not null check (rep_min between 1 and 30),
  rep_max integer not null check (rep_max between 1 and 30),
  rest_seconds integer not null check (rest_seconds between 30 and 300),
  target_rir numeric(2,1) not null check (target_rir between 0 and 5),
  progression_method text not null default 'double_progression' check (progression_method in ('double_progression', 'load_progression', 'rep_progression')),
  reason_for_selection text not null check (char_length(reason_for_selection) between 12 and 500),
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (training_day_id, position),
  check (rep_max >= rep_min)
);

create table public.training_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  programme_id uuid not null references public.training_programmes(id) on delete cascade,
  block_id uuid not null references public.training_blocks(id) on delete cascade,
  training_week_id uuid references public.training_weeks(id) on delete set null,
  training_day_id uuid not null references public.training_days(id) on delete restrict,
  status public.training_session_status not null default 'planned',
  scheduled_for date,
  started_at timestamptz,
  completed_at timestamptz,
  duration_minutes integer check (duration_minutes between 1 and 720),
  perceived_exertion smallint check (perceived_exertion between 1 and 10),
  note text check (char_length(note) <= 2000),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.training_set_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  training_session_id uuid not null references public.training_sessions(id) on delete cascade,
  prescription_id uuid not null references public.exercise_prescriptions(id) on delete restrict,
  set_number integer not null check (set_number >= 1),
  is_warmup boolean not null default false,
  load_kg numeric(7,2) check (load_kg between 0 and 1000),
  repetitions integer check (repetitions between 0 and 100),
  rir numeric(2,1) check (rir between 0 and 10),
  rpe numeric(2,1) check (rpe between 1 and 10),
  completed boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (training_session_id, prescription_id, set_number, is_warmup)
);

create table public.block_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  block_id uuid not null unique references public.training_blocks(id) on delete cascade,
  metrics jsonb not null default '{}'::jsonb check (jsonb_typeof(metrics) = 'object'),
  feedback jsonb not null default '{}'::jsonb check (jsonb_typeof(feedback) = 'object'),
  coach_analysis text check (char_length(coach_analysis) <= 4000),
  completed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.programme_revisions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  programme_id uuid not null references public.training_programmes(id) on delete cascade,
  revision_number integer not null check (revision_number >= 1),
  source text not null check (source in ('coach', 'member', 'block_review', 'system')),
  reason text not null check (char_length(reason) between 3 and 1000),
  before_snapshot jsonb not null check (jsonb_typeof(before_snapshot) = 'object'),
  after_snapshot jsonb not null check (jsonb_typeof(after_snapshot) = 'object'),
  approved_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  unique (programme_id, revision_number)
);

create table public.coach_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  programme_id uuid references public.training_programmes(id) on delete set null,
  context text not null default 'programme_creation' check (context in ('programme_creation', 'programme_change', 'block_review', 'general')),
  collected_inputs jsonb not null default '{}'::jsonb check (jsonb_typeof(collected_inputs) = 'object'),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.coach_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.coach_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('coach', 'user')),
  content text not null check (char_length(trim(content)) between 1 and 8000),
  structured_payload jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create table public.programme_proposals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  programme_id uuid references public.training_programmes(id) on delete set null,
  conversation_id uuid references public.coach_conversations(id) on delete set null,
  status public.programme_proposal_status not null default 'draft',
  proposal jsonb not null check (jsonb_typeof(proposal) = 'object'),
  validation_summary jsonb not null default '{}'::jsonb check (jsonb_typeof(validation_summary) = 'object'),
  requested_change text check (char_length(requested_change) <= 1000),
  accepted_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index training_programmes_user_status_idx on public.training_programmes (user_id, status, updated_at desc);
create index training_blocks_user_status_idx on public.training_blocks (user_id, status, starts_on desc);
create index training_weeks_user_dates_idx on public.training_weeks (user_id, starts_on desc);
create index training_days_user_block_idx on public.training_days (user_id, block_id, day_order);
create index exercise_prescriptions_user_day_idx on public.exercise_prescriptions (user_id, training_day_id, position);
create index training_sessions_user_dates_idx on public.training_sessions (user_id, scheduled_for desc, completed_at desc);
create index training_set_logs_user_session_idx on public.training_set_logs (user_id, training_session_id, prescription_id);
create index programme_revisions_user_programme_idx on public.programme_revisions (user_id, programme_id, revision_number desc);
create index coach_messages_user_conversation_idx on public.coach_messages (user_id, conversation_id, created_at);
create index programme_proposals_user_status_idx on public.programme_proposals (user_id, status, created_at desc);

alter table public.exercise_library enable row level security;
alter table public.exercise_alternatives enable row level security;
alter table public.training_programmes enable row level security;
alter table public.training_blocks enable row level security;
alter table public.training_weeks enable row level security;
alter table public.training_days enable row level security;
alter table public.exercise_prescriptions enable row level security;
alter table public.training_sessions enable row level security;
alter table public.training_set_logs enable row level security;
alter table public.block_reviews enable row level security;
alter table public.programme_revisions enable row level security;
alter table public.coach_conversations enable row level security;
alter table public.coach_messages enable row level security;
alter table public.programme_proposals enable row level security;

create policy "Members can view global and their own exercises" on public.exercise_library for select to authenticated using (is_global or owner_id = (select auth.uid()));
create policy "Members can create private exercises" on public.exercise_library for insert to authenticated with check (not is_global and owner_id = (select auth.uid()));
create policy "Members can update their private exercises" on public.exercise_library for update to authenticated using (not is_global and owner_id = (select auth.uid())) with check (not is_global and owner_id = (select auth.uid()));
create policy "Members can delete their private exercises" on public.exercise_library for delete to authenticated using (not is_global and owner_id = (select auth.uid()));
create policy "Members can view accessible alternatives" on public.exercise_alternatives for select to authenticated using (exists (select 1 from public.exercise_library where id = exercise_id and (is_global or owner_id = (select auth.uid()))));

create policy "Members own training programmes" on public.training_programmes for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Members own training blocks" on public.training_blocks for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Members own training weeks" on public.training_weeks for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Members own training days" on public.training_days for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Members own exercise prescriptions" on public.exercise_prescriptions for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Members own training sessions" on public.training_sessions for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Members own training set logs" on public.training_set_logs for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Members own block reviews" on public.block_reviews for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Members own programme revisions" on public.programme_revisions for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Members own coach conversations" on public.coach_conversations for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Members own coach messages" on public.coach_messages for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Members own programme proposals" on public.programme_proposals for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create trigger exercise_library_set_updated_at before update on public.exercise_library for each row execute procedure public.handle_updated_at();
create trigger training_programmes_set_updated_at before update on public.training_programmes for each row execute procedure public.handle_updated_at();
create trigger training_blocks_set_updated_at before update on public.training_blocks for each row execute procedure public.handle_updated_at();
create trigger training_days_set_updated_at before update on public.training_days for each row execute procedure public.handle_updated_at();
create trigger exercise_prescriptions_set_updated_at before update on public.exercise_prescriptions for each row execute procedure public.handle_updated_at();
create trigger training_sessions_set_updated_at before update on public.training_sessions for each row execute procedure public.handle_updated_at();
create trigger training_set_logs_set_updated_at before update on public.training_set_logs for each row execute procedure public.handle_updated_at();
create trigger block_reviews_set_updated_at before update on public.block_reviews for each row execute procedure public.handle_updated_at();
create trigger coach_conversations_set_updated_at before update on public.coach_conversations for each row execute procedure public.handle_updated_at();
create trigger programme_proposals_set_updated_at before update on public.programme_proposals for each row execute procedure public.handle_updated_at();
