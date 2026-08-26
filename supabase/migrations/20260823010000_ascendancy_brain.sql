-- Ascendancy Brain: durable, private member context. Raw health and training
-- records remain in their source tables; this schema stores only member-owned
-- summaries, intentional memories, milestones, and an auditable journey timeline.
create type public.brain_memory_category as enum (
  'training_preference', 'exercise_preference', 'exercise_dislike', 'schedule',
  'equipment', 'coaching_preference', 'goal_context', 'nutrition_preference',
  'lifestyle_context', 'recovery_context', 'milestone_context', 'other'
);
create type public.brain_memory_source as enum (
  'onboarding', 'explicit_user_statement', 'programme_feedback', 'exercise_swap',
  'block_review', 'coach_conversation', 'system_observation'
);
create type public.brain_memory_confidence as enum ('low', 'medium', 'high');
create type public.brain_goal_status as enum ('active', 'paused', 'completed', 'archived');
create type public.brain_goal_type as enum (
  'body_weight', 'body_composition', 'training_consistency', 'strength',
  'endurance', 'performance', 'nutrition', 'lifestyle', 'custom'
);
create type public.brain_timeline_event_type as enum (
  'joined_ascendancy', 'onboarding_completed', 'first_weigh_in', 'first_workout',
  'programme_activated', 'training_block_completed', 'deload_completed',
  'programme_accepted', 'weight_milestone', 'personal_record', 'goal_changed',
  'goal_achieved', 'progress_photo_milestone', 'consistency_milestone'
);
create type public.brain_timeline_significance as enum ('low', 'normal', 'high', 'major');

create table public.brain_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  legacy_goal_id uuid unique references public.goals(id) on delete set null,
  goal_type public.brain_goal_type not null,
  title text not null check (char_length(trim(title)) between 2 and 140),
  description text check (char_length(description) <= 1000),
  target_value numeric(10, 2),
  target_unit text check (char_length(target_unit) between 1 and 24),
  target_date date,
  start_date date not null default current_date,
  completed_date date,
  status public.brain_goal_status not null default 'active',
  is_primary boolean not null default false,
  source text check (char_length(source) <= 80),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  check (completed_date is null or completed_date >= start_date)
);

create table public.brain_memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category public.brain_memory_category not null,
  key text not null check (char_length(trim(key)) between 2 and 120),
  value jsonb not null check (jsonb_typeof(value) = 'object'),
  source public.brain_memory_source not null,
  confidence public.brain_memory_confidence not null default 'medium',
  importance smallint not null default 3 check (importance between 1 and 5),
  last_confirmed_at timestamptz,
  expires_at timestamptz,
  user_editable boolean not null default true,
  archived_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  check (expires_at is null or expires_at > created_at)
);

create unique index brain_memories_active_key_idx
  on public.brain_memories (user_id, category, key)
  where archived_at is null;

create table public.member_timeline_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type public.brain_timeline_event_type not null,
  occurred_at timestamptz not null default timezone('utc', now()),
  title text not null check (char_length(trim(title)) between 2 and 160),
  description text check (char_length(description) <= 2000),
  associated_entity_id uuid,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  significance public.brain_timeline_significance not null default 'normal',
  media_reference text check (char_length(media_reference) <= 2048),
  visible_to_user boolean not null default true,
  dedupe_key text not null check (char_length(trim(dedupe_key)) between 3 and 240),
  created_at timestamptz not null default timezone('utc', now()),
  unique (user_id, dedupe_key)
);

alter table public.milestones
  add column if not exists code text,
  add column if not exists category text not null default 'progress'
    check (category in ('weight', 'training', 'consistency', 'progress')),
  add column if not exists metadata jsonb not null default '{}'::jsonb
    check (jsonb_typeof(metadata) = 'object');
create unique index milestones_user_code_idx
  on public.milestones (user_id, code) where code is not null;

create table public.weekly_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  week_start date not null,
  week_end date not null,
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (user_id, week_start),
  check (week_end >= week_start)
);

create table public.brain_audit_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_name text not null check (char_length(trim(event_name)) between 3 and 120),
  entity_type text not null check (char_length(trim(entity_type)) between 3 and 80),
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default timezone('utc', now())
);

create index brain_goals_user_status_idx on public.brain_goals (user_id, status, is_primary, target_date);
create index brain_memories_user_active_idx on public.brain_memories (user_id, archived_at, category, updated_at desc);
create index member_timeline_events_user_occurred_idx on public.member_timeline_events (user_id, occurred_at desc);
create index weekly_snapshots_user_week_idx on public.weekly_snapshots (user_id, week_start desc);
create index brain_audit_events_user_created_idx on public.brain_audit_events (user_id, created_at desc);

alter table public.brain_goals enable row level security;
alter table public.brain_memories enable row level security;
alter table public.member_timeline_events enable row level security;
alter table public.weekly_snapshots enable row level security;
alter table public.brain_audit_events enable row level security;

create policy "Members own brain goals" on public.brain_goals for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Members own brain memories" on public.brain_memories for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Members own journey timeline" on public.member_timeline_events for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Members own weekly snapshots" on public.weekly_snapshots for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Members can read their brain audit trail" on public.brain_audit_events for select to authenticated
  using (user_id = (select auth.uid()));

create trigger brain_goals_set_updated_at before update on public.brain_goals
  for each row execute procedure public.handle_updated_at();
create trigger brain_memories_set_updated_at before update on public.brain_memories
  for each row execute procedure public.handle_updated_at();
create trigger weekly_snapshots_set_updated_at before update on public.weekly_snapshots
  for each row execute procedure public.handle_updated_at();

create or replace function public.record_brain_audit_event(
  p_user_id uuid,
  p_event_name text,
  p_entity_type text,
  p_entity_id uuid default null,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.brain_audit_events (user_id, event_name, entity_type, entity_id, metadata)
  values (p_user_id, p_event_name, p_entity_type, p_entity_id, p_metadata);
end;
$$;
revoke all on function public.record_brain_audit_event(uuid, text, text, uuid, jsonb) from public;

create or replace function public.record_brain_timeline_event(
  p_user_id uuid,
  p_event_type public.brain_timeline_event_type,
  p_occurred_at timestamptz,
  p_title text,
  p_description text,
  p_entity_id uuid,
  p_metadata jsonb,
  p_significance public.brain_timeline_significance,
  p_dedupe_key text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.member_timeline_events (
    user_id, event_type, occurred_at, title, description, associated_entity_id,
    metadata, significance, dedupe_key
  ) values (
    p_user_id, p_event_type, p_occurred_at, p_title, p_description, p_entity_id,
    coalesce(p_metadata, '{}'::jsonb), p_significance, p_dedupe_key
  ) on conflict (user_id, dedupe_key) do nothing;

  perform public.record_brain_audit_event(
    p_user_id, 'timeline_event_recorded', 'member_timeline_event', p_entity_id,
    jsonb_build_object('event_type', p_event_type::text, 'dedupe_key', p_dedupe_key)
  );
end;
$$;
revoke all on function public.record_brain_timeline_event(uuid, public.brain_timeline_event_type, timestamptz, text, text, uuid, jsonb, public.brain_timeline_significance, text) from public;

create or replace function public.record_brain_milestone(
  p_user_id uuid,
  p_code text,
  p_category text,
  p_title text,
  p_detail text,
  p_metadata jsonb,
  p_event_type public.brain_timeline_event_type
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_milestone_id uuid;
begin
  insert into public.milestones (
    user_id, code, category, title, detail, achieved_on, source, metadata
  ) values (
    p_user_id, p_code, p_category, p_title, p_detail, current_date, 'ascendancy_brain',
    coalesce(p_metadata, '{}'::jsonb)
  ) on conflict (user_id, code) where code is not null do nothing
  returning id into v_milestone_id;

  if v_milestone_id is not null then
    perform public.record_brain_timeline_event(
      p_user_id, p_event_type, timezone('utc', now()), p_title, p_detail, v_milestone_id,
      coalesce(p_metadata, '{}'::jsonb), 'high', p_event_type::text || ':' || p_code
    );
  end if;
end;
$$;
revoke all on function public.record_brain_milestone(uuid, text, text, text, text, jsonb, public.brain_timeline_event_type) from public;

create or replace function public.brain_profile_timeline_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform public.record_brain_timeline_event(
      new.id, 'joined_ascendancy', new.created_at, 'Joined Ascendancy', null, new.id,
      '{}'::jsonb, 'normal', 'joined_ascendancy:' || new.id::text
    );
  elsif old.onboarding_completed = false and new.onboarding_completed = true then
    perform public.record_brain_timeline_event(
      new.id, 'onboarding_completed', timezone('utc', now()), 'Onboarding completed', null,
      new.id, '{}'::jsonb, 'normal', 'onboarding_completed:' || new.id::text
    );
  end if;
  return new;
end;
$$;

create trigger brain_profile_timeline after insert or update of onboarding_completed on public.profiles
  for each row execute procedure public.brain_profile_timeline_trigger();

create or replace function public.brain_weight_timeline_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_starting_weight_kg numeric;
  v_weight_lost_kg numeric;
  v_threshold record;
begin
  if (select count(*) from public.weight_logs where user_id = new.user_id) = 1 then
    perform public.record_brain_timeline_event(
      new.user_id, 'first_weigh_in', new.created_at, 'First weigh-in logged', null, new.id,
      jsonb_build_object('weight_kg', new.weight_kg), 'normal', 'first_weigh_in:' || new.user_id::text
    );
  end if;

  select starting_weight_kg into v_starting_weight_kg
  from public.goals
  where user_id = new.user_id and is_active
  order by created_at desc
  limit 1;
  v_weight_lost_kg := greatest(0, coalesce(v_starting_weight_kg - new.weight_kg, 0));
  for v_threshold in
    select * from (values
      (2.27::numeric, 'weight-loss-5lb', 'Lost 5 lb', 'A meaningful early step toward your weight goal.'),
      (4.54::numeric, 'weight-loss-10lb', 'Lost 10 lb', 'Ten pounds of progress is on the board.'),
      (11.34::numeric, 'weight-loss-25lb', 'Lost 25 lb', 'A major weight-loss milestone achieved.'),
      (22.68::numeric, 'weight-loss-50lb', 'Lost 50 lb', 'Fifty pounds of sustained progress achieved.'),
      (34.02::numeric, 'weight-loss-75lb', 'Lost 75 lb', 'Seventy-five pounds of sustained progress achieved.'),
      (45.36::numeric, 'weight-loss-100lb', 'Lost 100 lb', 'One hundred pounds of sustained progress achieved.')
    ) as thresholds(weight_lost_kg, code, title, detail)
  loop
    if v_weight_lost_kg >= v_threshold.weight_lost_kg then
      perform public.record_brain_milestone(
        new.user_id, v_threshold.code, 'weight', v_threshold.title, v_threshold.detail,
        jsonb_build_object('weight_lost_kg', v_weight_lost_kg, 'weight_kg', new.weight_kg),
        'weight_milestone'
      );
    end if;
  end loop;
  return new;
end;
$$;

create trigger brain_weight_timeline after insert or update of weight_kg on public.weight_logs
  for each row execute procedure public.brain_weight_timeline_trigger();

create or replace function public.brain_training_timeline_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_completed_workouts integer;
  v_threshold integer;
begin
  if new.status = 'completed' and (tg_op = 'INSERT' or old.status is distinct from 'completed')
    and (select count(*) from public.training_sessions where user_id = new.user_id and status = 'completed') = 1 then
    perform public.record_brain_timeline_event(
      new.user_id, 'first_workout', coalesce(new.completed_at, timezone('utc', now())),
      'First training session completed', null, new.id, '{}'::jsonb, 'high',
      'first_workout:' || new.user_id::text
    );
  end if;
  if new.status = 'completed' and (tg_op = 'INSERT' or old.status is distinct from 'completed') then
    select count(*) into v_completed_workouts
    from public.training_sessions
    where user_id = new.user_id and status = 'completed';
    foreach v_threshold in array array[1, 10, 25, 50, 100]
    loop
      if v_completed_workouts >= v_threshold then
        perform public.record_brain_milestone(
          new.user_id, 'workouts-' || v_threshold::text, 'training',
          v_threshold::text || ' workout' || case when v_threshold = 1 then '' else 's' end || ' completed',
          'Consistency is building your training foundation.',
          jsonb_build_object('completed_workouts', v_completed_workouts), 'consistency_milestone'
        );
      end if;
    end loop;
  end if;
  return new;
end;
$$;

create trigger brain_training_timeline after insert or update of status on public.training_sessions
  for each row execute procedure public.brain_training_timeline_trigger();

create or replace function public.brain_programme_timeline_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'active' and (tg_op = 'INSERT' or old.status is distinct from 'active') then
    perform public.record_brain_timeline_event(
      new.user_id, 'programme_activated', timezone('utc', now()), 'Programme activated',
      new.name, new.id, jsonb_build_object('programme_name', new.name), 'high',
      'programme_activated:' || new.id::text
    );
  end if;
  return new;
end;
$$;

create trigger brain_programme_timeline after insert or update of status on public.training_programmes
  for each row execute procedure public.brain_programme_timeline_trigger();

-- Preserve goal history for existing members, then keep future onboarding in sync.
insert into public.brain_goals (
  user_id, legacy_goal_id, goal_type, title, target_value, target_unit, target_date,
  start_date, status, is_primary, source
)
select
  goals.user_id,
  goals.id,
  case goals.goal_type
    when 'weight_loss' then 'body_weight'::public.brain_goal_type
    when 'weight_gain' then 'body_weight'::public.brain_goal_type
    when 'maintenance' then 'body_weight'::public.brain_goal_type
    else 'performance'::public.brain_goal_type
  end,
  case goals.goal_type
    when 'weight_loss' then 'Weight loss goal'
    when 'weight_gain' then 'Weight gain goal'
    when 'maintenance' then 'Weight maintenance goal'
    else 'Performance goal'
  end,
  goals.target_weight_kg,
  'kg',
  goals.target_date,
  goals.created_at::date,
  case when goals.is_active then 'active'::public.brain_goal_status else 'archived'::public.brain_goal_status end,
  goals.is_active,
  'onboarding'
from public.goals
on conflict (legacy_goal_id) do nothing;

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
declare
  v_goal_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required';
  end if;

  insert into public.profiles (
    id, display_name, date_of_birth, height_cm, activity_level, unit_preference, onboarding_completed
  ) values (
    auth.uid(), trim(p_display_name), p_date_of_birth, p_height_cm, p_activity_level,
    p_unit_preference, true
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
  update public.brain_goals set status = 'archived', is_primary = false
    where user_id = auth.uid() and status = 'active' and is_primary;

  insert into public.goals (
    user_id, goal_type, starting_weight_kg, target_weight_kg, target_date, is_active
  ) values (
    auth.uid(), p_goal_type, p_starting_weight_kg, p_target_weight_kg, p_target_date, true
  ) returning id into v_goal_id;

  insert into public.brain_goals (
    user_id, legacy_goal_id, goal_type, title, target_value, target_unit, target_date,
    start_date, status, is_primary, source
  ) values (
    auth.uid(), v_goal_id,
    case when p_goal_type = 'performance' then 'performance'::public.brain_goal_type else 'body_weight'::public.brain_goal_type end,
    case p_goal_type
      when 'weight_loss' then 'Weight loss goal'
      when 'weight_gain' then 'Weight gain goal'
      when 'maintenance' then 'Weight maintenance goal'
      else 'Performance goal'
    end,
    p_target_weight_kg, 'kg', p_target_date, current_date, 'active', true, 'onboarding'
  );

  insert into public.weight_logs (user_id, logged_on, weight_kg)
  values (auth.uid(), current_date, p_starting_weight_kg)
  on conflict (user_id, logged_on) do update set weight_kg = excluded.weight_kg;
end;
$$;
