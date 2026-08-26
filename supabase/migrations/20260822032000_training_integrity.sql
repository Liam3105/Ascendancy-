-- Completed training data is immutable through ordinary table access. Explicit
-- session edits must use the audited function below.
drop policy if exists "Members own training sessions" on public.training_sessions;
create policy "Members read their training sessions"
  on public.training_sessions for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Members create their training sessions"
  on public.training_sessions for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "Members update active training sessions"
  on public.training_sessions for update to authenticated
  using (user_id = (select auth.uid()) and status <> 'completed'::public.training_session_status)
  with check (user_id = (select auth.uid()));
create policy "Members delete active training sessions"
  on public.training_sessions for delete to authenticated
  using (user_id = (select auth.uid()) and status <> 'completed'::public.training_session_status);

drop policy if exists "Members own training set logs" on public.training_set_logs;
create policy "Members read their training set logs"
  on public.training_set_logs for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Members create active training set logs"
  on public.training_set_logs for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.training_sessions
      where id = training_session_id
        and user_id = (select auth.uid())
        and status <> 'completed'::public.training_session_status
    )
  );
create policy "Members update active training set logs"
  on public.training_set_logs for update to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.training_sessions
      where id = training_session_id
        and user_id = (select auth.uid())
        and status <> 'completed'::public.training_session_status
    )
  ) with check (user_id = (select auth.uid()));
create policy "Members delete active training set logs"
  on public.training_set_logs for delete to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.training_sessions
      where id = training_session_id
        and user_id = (select auth.uid())
        and status <> 'completed'::public.training_session_status
    )
  );

create or replace function public.open_block_review_after_deload()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.status not in ('completed'::public.training_session_status, 'skipped'::public.training_session_status) then
    return new;
  end if;
  if not exists (
    select 1 from public.training_weeks
    where id = new.training_week_id and phase = 'deload'::public.training_week_phase
  ) then
    return new;
  end if;
  if not exists (
    select 1 from public.training_sessions
    where training_week_id = new.training_week_id
      and status not in ('completed'::public.training_session_status, 'skipped'::public.training_session_status)
  ) then
    update public.training_blocks
      set status = 'review'::public.training_block_status
      where id = new.block_id and status in ('active'::public.training_block_status, 'deload'::public.training_block_status);
  end if;
  return new;
end;
$$;

drop trigger if exists training_sessions_open_block_review_after_deload on public.training_sessions;
create trigger training_sessions_open_block_review_after_deload
  after update of status on public.training_sessions
  for each row execute procedure public.open_block_review_after_deload();

create or replace function public.edit_completed_training_session(
  p_session_id uuid,
  p_reason text,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_before jsonb;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required';
  end if;
  select jsonb_build_object(
    'note', note,
    'completionSummary', completion_summary,
    'activeSnapshot', active_snapshot
  ) into v_before
  from public.training_sessions
  where id = p_session_id and user_id = auth.uid() and status = 'completed'::public.training_session_status
  for update;
  if v_before is null then
    raise exception 'Completed workout not found';
  end if;
  if char_length(trim(coalesce(p_reason, ''))) < 3 then
    raise exception 'An edit reason is required';
  end if;

  insert into public.training_session_edits (
    user_id, training_session_id, reason, before_snapshot, after_snapshot
  ) values (
    auth.uid(), p_session_id, trim(p_reason), v_before,
    jsonb_build_object(
      'note', p_note,
      'completionSummary', v_before->'completionSummary',
      'activeSnapshot', v_before->'activeSnapshot'
    )
  );
  update public.training_sessions
    set note = p_note
    where id = p_session_id and user_id = auth.uid();
end;
$$;

revoke all on function public.edit_completed_training_session(uuid, text, text) from public;
grant execute on function public.edit_completed_training_session(uuid, text, text) to authenticated;
