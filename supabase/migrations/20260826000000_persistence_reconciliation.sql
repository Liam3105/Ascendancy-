-- Reconciles the durable Coach and Brain activity paths without altering or
-- deleting member data. All writes remain constrained by the existing RLS
-- policies from the training-engine and Brain migrations.

create index if not exists coach_conversations_user_updated_idx
  on public.coach_conversations (user_id, updated_at desc);
create index if not exists programme_proposals_user_conversation_updated_idx
  on public.programme_proposals (user_id, conversation_id, updated_at desc);

create or replace function public.brain_goal_timeline_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title text;
  v_description text;
begin
  v_title := case new.goal_type
    when 'weight_loss' then 'Weight loss goal set'
    when 'weight_gain' then 'Weight gain goal set'
    when 'maintenance' then 'Weight maintenance goal set'
    else 'Performance goal set'
  end;
  v_description := case
    when new.target_weight_kg is not null then
      'Target: ' || trim(to_char(new.target_weight_kg, 'FM999999990.00')) || ' kg'
        || case when new.target_date is null then '' else ' by ' || new.target_date::text end
    else null
  end;

  if tg_op = 'INSERT' then
    insert into public.member_timeline_events (
      user_id, event_type, occurred_at, title, description, associated_entity_id,
      metadata, significance, dedupe_key
    ) values (
      new.user_id, 'goal_changed', new.created_at, v_title, v_description, new.id,
      jsonb_build_object('goal_type', new.goal_type, 'target_weight_kg', new.target_weight_kg),
      'normal', 'goal_created:' || new.id::text
    ) on conflict (user_id, dedupe_key) do nothing;
  elsif old.target_weight_kg is distinct from new.target_weight_kg
    or old.target_date is distinct from new.target_date
    or old.goal_type is distinct from new.goal_type
    or old.is_active is distinct from new.is_active then
    insert into public.member_timeline_events (
      user_id, event_type, occurred_at, title, description, associated_entity_id,
      metadata, significance, dedupe_key
    ) values (
      new.user_id, 'goal_changed', timezone('utc', now()), v_title, v_description, new.id,
      jsonb_build_object('goal_type', new.goal_type, 'target_weight_kg', new.target_weight_kg),
      'normal', 'goal_changed:' || new.id::text || ':' || new.updated_at::text
    ) on conflict (user_id, dedupe_key) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists brain_goal_timeline on public.goals;
create trigger brain_goal_timeline
  after insert or update of target_weight_kg, target_date, goal_type, is_active on public.goals
  for each row execute procedure public.brain_goal_timeline_trigger();

create or replace function public.brain_programme_proposal_timeline_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status in ('accepted'::public.programme_proposal_status, 'applied'::public.programme_proposal_status)
    and (tg_op = 'INSERT' or old.status not in ('accepted'::public.programme_proposal_status, 'applied'::public.programme_proposal_status)) then
    insert into public.member_timeline_events (
      user_id, event_type, occurred_at, title, description, associated_entity_id,
      metadata, significance, dedupe_key
    ) values (
      new.user_id, 'programme_accepted', coalesce(new.accepted_at, timezone('utc', now())),
      'Programme accepted', new.proposal->>'programmeName', coalesce(new.programme_id, new.id),
      jsonb_build_object('proposal_id', new.id, 'programme_name', new.proposal->>'programmeName'),
      'high', 'programme_accepted:' || new.id::text
    ) on conflict (user_id, dedupe_key) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists brain_programme_proposal_timeline on public.programme_proposals;
create trigger brain_programme_proposal_timeline
  after insert or update of status on public.programme_proposals
  for each row execute procedure public.brain_programme_proposal_timeline_trigger();

-- Backfill a single timeline event for goals created before this reconciliation
-- migration. The unique dedupe key keeps re-runs safe.
insert into public.member_timeline_events (
  user_id, event_type, occurred_at, title, description, associated_entity_id,
  metadata, significance, dedupe_key
)
select
  goals.user_id,
  'goal_changed'::public.brain_timeline_event_type,
  goals.created_at,
  case goals.goal_type
    when 'weight_loss' then 'Weight loss goal set'
    when 'weight_gain' then 'Weight gain goal set'
    when 'maintenance' then 'Weight maintenance goal set'
    else 'Performance goal set'
  end,
  case
    when goals.target_weight_kg is not null then
      'Target: ' || trim(to_char(goals.target_weight_kg, 'FM999999990.00')) || ' kg'
        || case when goals.target_date is null then '' else ' by ' || goals.target_date::text end
    else null
  end,
  goals.id,
  jsonb_build_object('goal_type', goals.goal_type, 'target_weight_kg', goals.target_weight_kg),
  'normal'::public.brain_timeline_significance,
  'goal_created:' || goals.id::text
from public.goals
on conflict (user_id, dedupe_key) do nothing;
