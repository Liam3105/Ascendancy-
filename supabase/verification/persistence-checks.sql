-- Read-only production-persistence verification for Supabase SQL Editor.
-- Run after every file in supabase/migrations has completed successfully.

with required_tables(table_name) as (
  values
    ('profiles'), ('goals'), ('weight_logs'), ('daily_checkins'), ('nutrition_logs'),
    ('workouts'), ('workout_sessions'), ('exercises'), ('workout_exercises'),
    ('progress_photos'), ('milestones'), ('exercise_library'), ('training_programmes'),
    ('training_blocks'), ('training_weeks'), ('training_days'), ('exercise_prescriptions'),
    ('training_sessions'), ('training_set_logs'), ('programme_revisions'),
    ('coach_conversations'), ('coach_messages'), ('programme_proposals'),
    ('brain_goals'), ('brain_memories'), ('member_timeline_events'), ('weekly_snapshots')
)
select
  required_tables.table_name,
  coalesce(pg_class.relrowsecurity, false) as rls_enabled,
  count(pg_policies.policyname) as policy_count
from required_tables
left join pg_class on pg_class.relname = required_tables.table_name
left join pg_namespace on pg_namespace.oid = pg_class.relnamespace
  and pg_namespace.nspname = 'public'
left join pg_policies on pg_policies.schemaname = 'public'
  and pg_policies.tablename = required_tables.table_name
group by required_tables.table_name, pg_class.relrowsecurity
order by required_tables.table_name;

select
  id as bucket_id,
  public as is_public,
  file_size_limit,
  allowed_mime_types
from storage.buckets
where id = 'progress-photos';

select
  tablename,
  policyname,
  cmd as operation,
  roles
from pg_policies
where (schemaname = 'public' and tablename in (
  'profiles', 'goals', 'training_sessions', 'training_set_logs',
  'coach_conversations', 'coach_messages', 'brain_memories', 'progress_photos'
)) or (schemaname = 'storage' and tablename = 'objects')
order by schemaname, tablename, policyname;
