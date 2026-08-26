-- System-owned exercise records used by the built-in programme templates and local Coach.
insert into public.exercise_library (
  is_global, name, movement_pattern, primary_muscles, secondary_muscles, equipment,
  technique_instructions, common_mistakes, default_rest_seconds, load_increment_kg
)
select true, seed.name, seed.movement_pattern, seed.primary_muscles, seed.secondary_muscles,
  seed.equipment,
  'Use a controlled, pain-free range of motion. Keep the target muscles engaged and stop the set if technique breaks down.',
  array['Using momentum', 'Ignoring a pain signal'], seed.default_rest_seconds, seed.load_increment_kg
from (
  values
    ('Machine Chest Press', 'Horizontal Press', array['Chest'], array['Triceps'], 'Machine', 120, 2.5),
    ('Chest-Supported Row', 'Horizontal Pull', array['Back'], array['Biceps'], 'Machine', 120, 2.5),
    ('Incline Dumbbell Press', 'Incline Press', array['Upper Chest'], array['Triceps'], 'Dumbbells', 120, 2),
    ('Cable Lateral Raise', 'Shoulder Isolation', array['Shoulders'], array[]::text[], 'Cable', 90, 1),
    ('Cable Curl', 'Elbow Flexion', array['Biceps'], array[]::text[], 'Cable', 90, 1),
    ('Leg Press', 'Knee Dominant', array['Quads'], array['Glutes'], 'Machine', 120, 5),
    ('Romanian Deadlift', 'Hip Hinge', array['Hamstrings'], array['Glutes'], 'Barbell', 120, 2.5),
    ('Seated Leg Curl', 'Knee Flexion', array['Hamstrings'], array[]::text[], 'Machine', 90, 2.5),
    ('Leg Extension', 'Knee Extension', array['Quads'], array[]::text[], 'Machine', 90, 2.5),
    ('Neutral-Grip Lat Pulldown', 'Vertical Pull', array['Back'], array['Biceps'], 'Cable', 120, 2.5),
    ('Machine Shoulder Press', 'Vertical Press', array['Shoulders'], array['Triceps'], 'Machine', 120, 2.5),
    ('Reverse Pec Deck', 'Shoulder Isolation', array['Rear Delts'], array[]::text[], 'Machine', 90, 2.5),
    ('Rope Pressdown', 'Elbow Extension', array['Triceps'], array[]::text[], 'Cable', 90, 1),
    ('Incline Dumbbell Curl', 'Elbow Flexion', array['Biceps'], array[]::text[], 'Dumbbells', 90, 2),
    ('Incline Machine Press', 'Incline Press', array['Upper Chest'], array['Triceps'], 'Machine', 120, 2.5),
    ('Cable Fly', 'Chest Isolation', array['Chest'], array[]::text[], 'Cable', 90, 1),
    ('Machine Preacher Curl', 'Elbow Flexion', array['Biceps'], array[]::text[], 'Machine', 90, 2.5),
    ('Cable Overhead Extension', 'Elbow Extension', array['Triceps'], array[]::text[], 'Cable', 90, 1)
) as seed(name, movement_pattern, primary_muscles, secondary_muscles, equipment, default_rest_seconds, load_increment_kg)
where not exists (select 1 from public.exercise_library where exercise_library.name = seed.name and is_global);
