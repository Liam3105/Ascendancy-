-- Ascendancy data foundation. Values are normalized to metric units in storage.
create extension if not exists pgcrypto;

create type public.unit_preference as enum ('metric', 'imperial');
create type public.activity_level as enum ('sedentary', 'lightly_active', 'moderately_active', 'very_active', 'athlete');
create type public.goal_type as enum ('weight_loss', 'weight_gain', 'maintenance', 'performance');
create type public.meal_type as enum ('breakfast', 'lunch', 'dinner', 'snack');
create type public.measurement_type as enum ('waist', 'chest', 'hips', 'left_arm', 'right_arm', 'left_thigh', 'right_thigh');

alter table public.profiles
  add column if not exists date_of_birth date,
  add column if not exists height_cm numeric(5, 1) check (height_cm between 50 and 300),
  add column if not exists unit_preference public.unit_preference not null default 'metric',
  add column if not exists activity_level public.activity_level,
  add column if not exists onboarding_completed boolean not null default false;

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  goal_type public.goal_type not null default 'weight_loss',
  starting_weight_kg numeric(5, 2) check (starting_weight_kg between 20 and 500),
  target_weight_kg numeric(5, 2) check (target_weight_kg between 20 and 500),
  target_date date,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.weight_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  logged_on date not null default current_date,
  weight_kg numeric(5, 2) not null check (weight_kg between 20 and 500),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default timezone('utc', now()),
  unique (user_id, logged_on)
);

create table public.daily_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  checked_in_on date not null default current_date,
  sleep_hours numeric(3, 1) check (sleep_hours between 0 and 24),
  energy_level smallint check (energy_level between 1 and 5),
  mood_level smallint check (mood_level between 1 and 5),
  stress_level smallint check (stress_level between 1 and 5),
  note text check (char_length(note) <= 1000),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (user_id, checked_in_on)
);

create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 120),
  description text check (char_length(description) <= 2000),
  estimated_duration_minutes integer check (estimated_duration_minutes between 1 and 480),
  is_archived boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  workout_id uuid references public.workouts(id) on delete set null,
  performed_at timestamptz not null default timezone('utc', now()),
  duration_minutes integer check (duration_minutes between 1 and 720),
  perceived_exertion smallint check (perceived_exertion between 1 and 10),
  note text check (char_length(note) <= 2000),
  created_at timestamptz not null default timezone('utc', now())
);

create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  muscle_group text check (char_length(muscle_group) <= 80),
  equipment text check (char_length(equipment) <= 80),
  instructions text check (char_length(instructions) <= 5000),
  is_archived boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.workout_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  workout_id uuid not null references public.workouts(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id) on delete restrict,
  position integer not null default 0 check (position >= 0),
  sets jsonb not null default '[]'::jsonb check (jsonb_typeof(sets) = 'array'),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (workout_id, position)
);

create table public.nutrition_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  logged_at timestamptz not null default timezone('utc', now()),
  meal_type public.meal_type not null default 'snack',
  food_name text not null check (char_length(trim(food_name)) between 1 and 160),
  serving_description text check (char_length(serving_description) <= 240),
  calories integer check (calories between 0 and 10000),
  protein_g numeric(6, 1) check (protein_g between 0 and 2000),
  carbohydrate_g numeric(6, 1) check (carbohydrate_g between 0 and 2000),
  fat_g numeric(6, 1) check (fat_g between 0 and 2000),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  measured_on date not null default current_date,
  measurement_type public.measurement_type not null,
  value_cm numeric(5, 1) not null check (value_cm between 1 and 300),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default timezone('utc', now()),
  unique (user_id, measured_on, measurement_type)
);

create table public.progress_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null unique check (storage_path ~ ('^' || user_id::text || '/')),
  captured_on date not null default current_date,
  caption text check (char_length(caption) <= 500),
  created_at timestamptz not null default timezone('utc', now())
);

create table public.milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 140),
  detail text check (char_length(detail) <= 1000),
  achieved_on date not null default current_date,
  source text check (char_length(source) <= 80),
  created_at timestamptz not null default timezone('utc', now())
);

create index goals_user_active_idx on public.goals (user_id, is_active, target_date);
create index weight_logs_user_logged_on_idx on public.weight_logs (user_id, logged_on desc);
create index daily_checkins_user_checked_in_on_idx on public.daily_checkins (user_id, checked_in_on desc);
create index workouts_user_created_at_idx on public.workouts (user_id, created_at desc);
create index workout_sessions_user_performed_at_idx on public.workout_sessions (user_id, performed_at desc);
create index exercises_user_name_idx on public.exercises (user_id, name);
create index workout_exercises_user_workout_idx on public.workout_exercises (user_id, workout_id, position);
create index nutrition_logs_user_logged_at_idx on public.nutrition_logs (user_id, logged_at desc);
create index measurements_user_measured_on_idx on public.measurements (user_id, measured_on desc);
create index progress_photos_user_captured_on_idx on public.progress_photos (user_id, captured_on desc);
create index milestones_user_achieved_on_idx on public.milestones (user_id, achieved_on desc);

-- Every application table is private to its authenticated owner.
drop policy if exists "Profiles are viewable by their owner" on public.profiles;
drop policy if exists "Profiles are created by their owner" on public.profiles;
drop policy if exists "Profiles are updated by their owner" on public.profiles;
alter table public.profiles enable row level security;
create policy "Users can select their own profile" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "Users can insert their own profile" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy "Users can update their own profile" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "Users can delete their own profile" on public.profiles for delete to authenticated using ((select auth.uid()) = id);

alter table public.goals enable row level security;
alter table public.weight_logs enable row level security;
alter table public.daily_checkins enable row level security;
alter table public.workouts enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.exercises enable row level security;
alter table public.workout_exercises enable row level security;
alter table public.nutrition_logs enable row level security;
alter table public.measurements enable row level security;
alter table public.progress_photos enable row level security;
alter table public.milestones enable row level security;

create policy "Users own goals" on public.goals for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users own weight logs" on public.weight_logs for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users own daily checkins" on public.daily_checkins for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users own workouts" on public.workouts for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users own workout sessions" on public.workout_sessions for all to authenticated using ((select auth.uid()) = user_id) with check (
  (select auth.uid()) = user_id
  and (
    workout_id is null
    or exists (
      select 1 from public.workouts
      where workouts.id = workout_sessions.workout_id
        and workouts.user_id = (select auth.uid())
    )
  )
);
create policy "Users own exercises" on public.exercises for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users own workout exercises" on public.workout_exercises for all to authenticated using ((select auth.uid()) = user_id) with check (
  (select auth.uid()) = user_id
  and exists (
    select 1 from public.workouts
    where workouts.id = workout_exercises.workout_id
      and workouts.user_id = (select auth.uid())
  )
  and exists (
    select 1 from public.exercises
    where exercises.id = workout_exercises.exercise_id
      and exercises.user_id = (select auth.uid())
  )
);
create policy "Users own nutrition logs" on public.nutrition_logs for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users own measurements" on public.measurements for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users own progress photos" on public.progress_photos for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users own milestones" on public.milestones for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create or replace function public.handle_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create trigger goals_set_updated_at before update on public.goals for each row execute procedure public.handle_updated_at();
create trigger daily_checkins_set_updated_at before update on public.daily_checkins for each row execute procedure public.handle_updated_at();
create trigger workouts_set_updated_at before update on public.workouts for each row execute procedure public.handle_updated_at();
create trigger exercises_set_updated_at before update on public.exercises for each row execute procedure public.handle_updated_at();
create trigger workout_exercises_set_updated_at before update on public.workout_exercises for each row execute procedure public.handle_updated_at();
create trigger nutrition_logs_set_updated_at before update on public.nutrition_logs for each row execute procedure public.handle_updated_at();

create or replace function public.complete_onboarding(
  p_display_name text,
  p_date_of_birth date,
  p_height_cm numeric,
  p_starting_weight_kg numeric,
  p_target_weight_kg numeric,
  p_target_date date,
  p_activity_level public.activity_level,
  p_unit_preference public.unit_preference,
  p_goal_type public.goal_type
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication is required';
  end if;

  insert into public.profiles (
    id,
    display_name,
    date_of_birth,
    height_cm,
    activity_level,
    unit_preference,
    onboarding_completed
  ) values (
    auth.uid(),
    trim(p_display_name),
    p_date_of_birth,
    p_height_cm,
    p_activity_level,
    p_unit_preference,
    true
  ) on conflict (id) do update set
    display_name = excluded.display_name,
    date_of_birth = excluded.date_of_birth,
    height_cm = excluded.height_cm,
    activity_level = excluded.activity_level,
    unit_preference = excluded.unit_preference,
    onboarding_completed = true,
    updated_at = timezone('utc', now());

  update public.goals set is_active = false, updated_at = timezone('utc', now())
    where user_id = auth.uid() and is_active;

  insert into public.goals (
    user_id,
    goal_type,
    starting_weight_kg,
    target_weight_kg,
    target_date,
    is_active
  ) values (
    auth.uid(),
    p_goal_type,
    p_starting_weight_kg,
    p_target_weight_kg,
    p_target_date,
    true
  );

  insert into public.weight_logs (user_id, logged_on, weight_kg)
  values (auth.uid(), current_date, p_starting_weight_kg)
  on conflict (user_id, logged_on) do update set weight_kg = excluded.weight_kg;
end;
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('progress-photos', 'progress-photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "Users can view their own progress photos" on storage.objects for select to authenticated using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid()::text));
create policy "Users can upload their own progress photos" on storage.objects for insert to authenticated with check (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid()::text));
create policy "Users can update their own progress photos" on storage.objects for update to authenticated using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid()::text)) with check (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid()::text));
create policy "Users can delete their own progress photos" on storage.objects for delete to authenticated using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid()::text));
