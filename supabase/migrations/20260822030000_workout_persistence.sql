-- Durable active-workout persistence and programme-template support.
alter table public.exercise_library
  add column if not exists load_increment_kg numeric(4, 2) not null default 2.5
    check (load_increment_kg in (0.5, 1, 1.25, 2, 2.5, 5));

alter table public.exercise_prescriptions
  add column if not exists load_increment_kg numeric(4, 2)
    check (load_increment_kg is null or load_increment_kg in (0.5, 1, 1.25, 2, 2.5, 5));

alter table public.training_sessions
  add column if not exists client_session_id uuid,
  add column if not exists active_snapshot jsonb not null default '{}'::jsonb
    check (jsonb_typeof(active_snapshot) = 'object'),
  add column if not exists completion_summary jsonb,
  add column if not exists completed_client_at timestamptz;

create unique index if not exists training_sessions_user_client_session_idx
  on public.training_sessions (user_id, client_session_id);

alter table public.training_set_logs
  add column if not exists performance_flags jsonb not null default '{}'::jsonb
    check (jsonb_typeof(performance_flags) = 'object');

create table public.programme_templates (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,80}$'),
  name text not null check (char_length(trim(name)) between 3 and 120),
  description text not null check (char_length(description) between 20 and 1000),
  proposal jsonb not null check (jsonb_typeof(proposal) = 'object'),
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.training_session_edits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  training_session_id uuid not null references public.training_sessions(id) on delete cascade,
  reason text not null check (char_length(trim(reason)) between 3 and 500),
  before_snapshot jsonb not null check (jsonb_typeof(before_snapshot) = 'object'),
  after_snapshot jsonb not null check (jsonb_typeof(after_snapshot) = 'object'),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists training_session_edits_user_session_idx
  on public.training_session_edits (user_id, training_session_id, created_at desc);

alter table public.programme_templates enable row level security;
alter table public.training_session_edits enable row level security;

create policy "Authenticated members can view active programme templates"
  on public.programme_templates for select to authenticated using (is_active);
create policy "Members own training session edits"
  on public.training_session_edits for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create trigger programme_templates_set_updated_at before update on public.programme_templates
  for each row execute procedure public.handle_updated_at();
