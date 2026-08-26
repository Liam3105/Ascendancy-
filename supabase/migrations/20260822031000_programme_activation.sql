-- Activates a validated programme proposal atomically. The browser can submit a
-- proposal, but all owner records and schedule rows are created in this transaction.
create or replace function public.activate_programme_from_proposal(p_proposal jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_programme_id uuid;
  v_block_id uuid;
  v_day_id uuid;
  v_exercise_id uuid;
  v_training_day jsonb;
  v_prescription jsonb;
  v_day_position integer := 0;
  v_week integer;
  v_productive_weeks integer;
  v_days_per_week integer;
  v_preferred_day smallint;
  v_day_name text;
  v_exercise_position integer;
  v_week_record record;
  v_day_record record;
  v_scheduled_for date;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required';
  end if;
  if jsonb_typeof(p_proposal) <> 'object' then
    raise exception 'Programme proposal must be an object';
  end if;

  v_productive_weeks := (p_proposal->>'blockLengthWeeks')::integer;
  v_days_per_week := (p_proposal->>'daysPerWeek')::integer;
  if v_productive_weeks not between 4 and 16 or v_days_per_week not between 2 and 6 then
    raise exception 'Programme proposal is outside supported safety limits';
  end if;
  if jsonb_array_length(coalesce(p_proposal->'trainingDays', '[]'::jsonb)) <> v_days_per_week then
    raise exception 'Training days do not match the programme schedule';
  end if;

  update public.training_programmes
    set status = 'completed'
    where user_id = auth.uid() and status = 'active';

  insert into public.training_programmes (user_id, name, primary_goal, secondary_goals, status, preferences)
  values (
    auth.uid(),
    p_proposal->>'programmeName',
    p_proposal->>'primaryGoal',
    coalesce(p_proposal->'secondaryGoals', '[]'::jsonb),
    'active',
    coalesce(p_proposal->'preferences', '{}'::jsonb)
  ) returning id into v_programme_id;

  insert into public.training_blocks (
    programme_id, user_id, block_number, starts_on, planned_ends_on,
    productive_weeks, deload_week_number, goals_snapshot, priority_muscles,
    training_days_per_week, session_duration_minutes, exercise_preferences,
    exercise_exclusions, progression_strategy, deload_strategy, status
  ) values (
    v_programme_id, auth.uid(), 1, current_date,
    current_date + ((v_productive_weeks + 1) * 7) - 1,
    v_productive_weeks, v_productive_weeks + 1,
    jsonb_build_object('primaryGoal', p_proposal->>'primaryGoal', 'secondaryGoals', coalesce(p_proposal->'secondaryGoals', '[]'::jsonb)),
    array(select jsonb_array_elements_text(coalesce(p_proposal->'priorityMuscles', '[]'::jsonb))),
    v_days_per_week,
    (p_proposal->>'estimatedSessionMinutes')::integer,
    coalesce(p_proposal->'preferences', '{}'::jsonb),
    array(select jsonb_array_elements_text(coalesce(p_proposal->'preferences'->'excludedExercises', '[]'::jsonb))),
    'double_progression',
    p_proposal->'deloadStrategy',
    'active'
  ) returning id into v_block_id;

  for v_week in 1..(v_productive_weeks + 1) loop
    insert into public.training_weeks (block_id, user_id, week_number, phase, starts_on, ends_on)
    values (
      v_block_id, auth.uid(), v_week,
      case when v_week = v_productive_weeks + 1 then 'deload'::public.training_week_phase else 'productive'::public.training_week_phase end,
      current_date + ((v_week - 1) * 7), current_date + (v_week * 7) - 1
    );
  end loop;

  for v_training_day in select value from jsonb_array_elements(p_proposal->'trainingDays') loop
    v_day_name := p_proposal->'preferences'->'preferredDays'->>v_day_position;
    v_preferred_day := case lower(coalesce(v_day_name, ''))
      when 'sunday' then 0 when 'monday' then 1 when 'tuesday' then 2
      when 'wednesday' then 3 when 'thursday' then 4 when 'friday' then 5
      when 'saturday' then 6 else null end;
    insert into public.training_days (
      block_id, user_id, day_order, preferred_day_of_week, name, focus, estimated_duration_minutes
    ) values (
      v_block_id, auth.uid(), v_day_position + 1, v_preferred_day,
      v_training_day->>'name', v_training_day->>'focus', (v_training_day->>'estimatedMinutes')::integer
    ) returning id into v_day_id;

    v_exercise_position := 0;
    for v_prescription in select value from jsonb_array_elements(v_training_day->'exercises') loop
      select id into v_exercise_id from public.exercise_library
      where name = v_prescription->>'exerciseName'
        and (is_global or owner_id = auth.uid())
      order by is_global desc
      limit 1;
      if v_exercise_id is null then
        raise exception 'Exercise "%" is not available in the library', v_prescription->>'exerciseName';
      end if;
      insert into public.exercise_prescriptions (
        training_day_id, user_id, exercise_id, position, working_sets, rep_min,
        rep_max, rest_seconds, load_increment_kg, target_rir, progression_method, reason_for_selection
      ) values (
        v_day_id, auth.uid(), v_exercise_id, v_exercise_position,
        (v_prescription->>'sets')::integer, (v_prescription->>'repMin')::integer,
        (v_prescription->>'repMax')::integer, (v_prescription->>'restSeconds')::integer,
        nullif(v_prescription->>'loadIncrementKg', '')::numeric,
        (v_prescription->>'targetRir')::numeric, v_prescription->>'progressionMethod',
        v_prescription->>'reasonForSelection'
      );
      v_exercise_position := v_exercise_position + 1;
    end loop;
    v_day_position := v_day_position + 1;
  end loop;

  for v_week_record in select id, starts_on from public.training_weeks where block_id = v_block_id loop
    for v_day_record in select id, preferred_day_of_week, day_order from public.training_days where block_id = v_block_id loop
      v_scheduled_for := v_week_record.starts_on + case
        when v_day_record.preferred_day_of_week is null then v_day_record.day_order - 1
        else (v_day_record.preferred_day_of_week - extract(dow from v_week_record.starts_on)::integer + 7) % 7
      end;
      insert into public.training_sessions (
        user_id, programme_id, block_id, training_week_id, training_day_id, status, scheduled_for
      ) values (
        auth.uid(), v_programme_id, v_block_id, v_week_record.id, v_day_record.id, 'planned', v_scheduled_for
      );
    end loop;
  end loop;
  return v_programme_id;
end;
$$;
