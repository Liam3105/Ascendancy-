export type Json =
  string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type UnitPreference = "metric" | "imperial";
export type ActivityLevel =
  "sedentary" | "lightly_active" | "moderately_active" | "very_active" | "athlete";
export type GoalType = "weight_loss" | "weight_gain" | "maintenance" | "performance";
export type MealType = "breakfast" | "lunch" | "dinner" | "snack";
export type MeasurementType =
  "waist" | "chest" | "hips" | "left_arm" | "right_arm" | "left_thigh" | "right_thigh";
export type BrainMemoryCategory =
  | "training_preference"
  | "exercise_preference"
  | "exercise_dislike"
  | "schedule"
  | "equipment"
  | "coaching_preference"
  | "goal_context"
  | "nutrition_preference"
  | "lifestyle_context"
  | "recovery_context"
  | "milestone_context"
  | "other";
export type BrainMemorySource =
  | "onboarding"
  | "explicit_user_statement"
  | "programme_feedback"
  | "exercise_swap"
  | "block_review"
  | "coach_conversation"
  | "system_observation";
export type BrainMemoryConfidence = "low" | "medium" | "high";
export type BrainGoalStatus = "active" | "paused" | "completed" | "archived";
export type BrainGoalType =
  | "body_weight"
  | "body_composition"
  | "training_consistency"
  | "strength"
  | "endurance"
  | "performance"
  | "nutrition"
  | "lifestyle"
  | "custom";
export type BrainTimelineEventType =
  | "joined_ascendancy"
  | "onboarding_completed"
  | "first_weigh_in"
  | "first_workout"
  | "programme_activated"
  | "training_block_completed"
  | "deload_completed"
  | "programme_accepted"
  | "weight_milestone"
  | "personal_record"
  | "goal_changed"
  | "goal_achieved"
  | "progress_photo_milestone"
  | "consistency_milestone";
export type BrainTimelineSignificance = "low" | "normal" | "high" | "major";

type Table<
  Row extends Record<string, unknown>,
  Insert extends Record<string, unknown>,
  Update extends Record<string, unknown>,
> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "12";
  };
  public: {
    Tables: {
      profiles: Table<
        {
          id: string;
          display_name: string | null;
          date_of_birth: string | null;
          height_cm: number | null;
          unit_preference: UnitPreference;
          activity_level: ActivityLevel | null;
          onboarding_completed: boolean;
          avatar_url: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id: string;
          display_name?: string | null;
          date_of_birth?: string | null;
          height_cm?: number | null;
          unit_preference?: UnitPreference;
          activity_level?: ActivityLevel | null;
          onboarding_completed?: boolean;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        },
        {
          display_name?: string | null;
          date_of_birth?: string | null;
          height_cm?: number | null;
          unit_preference?: UnitPreference;
          activity_level?: ActivityLevel | null;
          onboarding_completed?: boolean;
          avatar_url?: string | null;
          updated_at?: string;
        }
      >;
      goals: Table<
        {
          id: string;
          user_id: string;
          goal_type: GoalType;
          starting_weight_kg: number | null;
          target_weight_kg: number | null;
          target_date: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          goal_type?: GoalType;
          starting_weight_kg?: number | null;
          target_weight_kg?: number | null;
          target_date?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        },
        {
          goal_type?: GoalType;
          starting_weight_kg?: number | null;
          target_weight_kg?: number | null;
          target_date?: string | null;
          is_active?: boolean;
          updated_at?: string;
        }
      >;
      weight_logs: Table<
        {
          id: string;
          user_id: string;
          logged_on: string;
          weight_kg: number;
          note: string | null;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          logged_on: string;
          weight_kg: number;
          note?: string | null;
          created_at?: string;
        },
        { logged_on?: string; weight_kg?: number; note?: string | null }
      >;
      daily_checkins: Table<
        {
          id: string;
          user_id: string;
          checked_in_on: string;
          sleep_hours: number | null;
          energy_level: number | null;
          mood_level: number | null;
          stress_level: number | null;
          note: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          checked_in_on: string;
          sleep_hours?: number | null;
          energy_level?: number | null;
          mood_level?: number | null;
          stress_level?: number | null;
          note?: string | null;
          created_at?: string;
          updated_at?: string;
        },
        {
          checked_in_on?: string;
          sleep_hours?: number | null;
          energy_level?: number | null;
          mood_level?: number | null;
          stress_level?: number | null;
          note?: string | null;
          updated_at?: string;
        }
      >;
      workouts: Table<
        {
          id: string;
          user_id: string;
          title: string;
          description: string | null;
          estimated_duration_minutes: number | null;
          is_archived: boolean;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          title: string;
          description?: string | null;
          estimated_duration_minutes?: number | null;
          is_archived?: boolean;
          created_at?: string;
          updated_at?: string;
        },
        {
          title?: string;
          description?: string | null;
          estimated_duration_minutes?: number | null;
          is_archived?: boolean;
          updated_at?: string;
        }
      >;
      workout_sessions: Table<
        {
          id: string;
          user_id: string;
          workout_id: string | null;
          performed_at: string;
          duration_minutes: number | null;
          perceived_exertion: number | null;
          note: string | null;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          workout_id?: string | null;
          performed_at?: string;
          duration_minutes?: number | null;
          perceived_exertion?: number | null;
          note?: string | null;
          created_at?: string;
        },
        {
          workout_id?: string | null;
          performed_at?: string;
          duration_minutes?: number | null;
          perceived_exertion?: number | null;
          note?: string | null;
        }
      >;
      exercises: Table<
        {
          id: string;
          user_id: string;
          name: string;
          muscle_group: string | null;
          equipment: string | null;
          instructions: string | null;
          is_archived: boolean;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          name: string;
          muscle_group?: string | null;
          equipment?: string | null;
          instructions?: string | null;
          is_archived?: boolean;
          created_at?: string;
          updated_at?: string;
        },
        {
          name?: string;
          muscle_group?: string | null;
          equipment?: string | null;
          instructions?: string | null;
          is_archived?: boolean;
          updated_at?: string;
        }
      >;
      workout_exercises: Table<
        {
          id: string;
          user_id: string;
          workout_id: string;
          exercise_id: string;
          position: number;
          sets: Json;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          workout_id: string;
          exercise_id: string;
          position?: number;
          sets?: Json;
          created_at?: string;
          updated_at?: string;
        },
        { exercise_id?: string; position?: number; sets?: Json; updated_at?: string }
      >;
      nutrition_logs: Table<
        {
          id: string;
          user_id: string;
          logged_at: string;
          meal_type: MealType;
          food_name: string;
          serving_description: string | null;
          calories: number | null;
          protein_g: number | null;
          carbohydrate_g: number | null;
          fat_g: number | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          logged_at?: string;
          meal_type?: MealType;
          food_name: string;
          serving_description?: string | null;
          calories?: number | null;
          protein_g?: number | null;
          carbohydrate_g?: number | null;
          fat_g?: number | null;
          created_at?: string;
          updated_at?: string;
        },
        {
          logged_at?: string;
          meal_type?: MealType;
          food_name?: string;
          serving_description?: string | null;
          calories?: number | null;
          protein_g?: number | null;
          carbohydrate_g?: number | null;
          fat_g?: number | null;
          updated_at?: string;
        }
      >;
      measurements: Table<
        {
          id: string;
          user_id: string;
          measured_on: string;
          measurement_type: MeasurementType;
          value_cm: number;
          note: string | null;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          measured_on: string;
          measurement_type: MeasurementType;
          value_cm: number;
          note?: string | null;
          created_at?: string;
        },
        {
          measured_on?: string;
          measurement_type?: MeasurementType;
          value_cm?: number;
          note?: string | null;
        }
      >;
      progress_photos: Table<
        {
          id: string;
          user_id: string;
          storage_path: string;
          captured_on: string;
          caption: string | null;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          storage_path: string;
          captured_on: string;
          caption?: string | null;
          created_at?: string;
        },
        { storage_path?: string; captured_on?: string; caption?: string | null }
      >;
      milestones: Table<
        {
          id: string;
          user_id: string;
          title: string;
          detail: string | null;
          achieved_on: string;
          source: string | null;
          code: string | null;
          category: "weight" | "training" | "consistency" | "progress";
          metadata: Json;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          title: string;
          detail?: string | null;
          achieved_on?: string;
          source?: string | null;
          code?: string | null;
          category?: "weight" | "training" | "consistency" | "progress";
          metadata?: Json;
          created_at?: string;
        },
        {
          title?: string;
          detail?: string | null;
          achieved_on?: string;
          source?: string | null;
          code?: string | null;
          category?: "weight" | "training" | "consistency" | "progress";
          metadata?: Json;
        }
      >;
      brain_goals: Table<
        {
          id: string;
          user_id: string;
          legacy_goal_id: string | null;
          goal_type: BrainGoalType;
          title: string;
          description: string | null;
          target_value: number | null;
          target_unit: string | null;
          target_date: string | null;
          start_date: string;
          completed_date: string | null;
          status: BrainGoalStatus;
          is_primary: boolean;
          source: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          legacy_goal_id?: string | null;
          goal_type: BrainGoalType;
          title: string;
          description?: string | null;
          target_value?: number | null;
          target_unit?: string | null;
          target_date?: string | null;
          start_date?: string;
          completed_date?: string | null;
          status?: BrainGoalStatus;
          is_primary?: boolean;
          source?: string | null;
          created_at?: string;
          updated_at?: string;
        },
        {
          title?: string;
          description?: string | null;
          target_value?: number | null;
          target_unit?: string | null;
          target_date?: string | null;
          completed_date?: string | null;
          status?: BrainGoalStatus;
          is_primary?: boolean;
          source?: string | null;
          updated_at?: string;
        }
      >;
      brain_memories: Table<
        {
          id: string;
          user_id: string;
          category: BrainMemoryCategory;
          key: string;
          value: Json;
          source: BrainMemorySource;
          confidence: BrainMemoryConfidence;
          importance: number;
          last_confirmed_at: string | null;
          expires_at: string | null;
          user_editable: boolean;
          archived_at: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          category: BrainMemoryCategory;
          key: string;
          value: Json;
          source: BrainMemorySource;
          confidence?: BrainMemoryConfidence;
          importance?: number;
          last_confirmed_at?: string | null;
          expires_at?: string | null;
          user_editable?: boolean;
          archived_at?: string | null;
          created_at?: string;
          updated_at?: string;
        },
        {
          category?: BrainMemoryCategory;
          key?: string;
          value?: Json;
          source?: BrainMemorySource;
          confidence?: BrainMemoryConfidence;
          importance?: number;
          last_confirmed_at?: string | null;
          expires_at?: string | null;
          user_editable?: boolean;
          archived_at?: string | null;
          updated_at?: string;
        }
      >;
      member_timeline_events: Table<
        {
          id: string;
          user_id: string;
          event_type: BrainTimelineEventType;
          occurred_at: string;
          title: string;
          description: string | null;
          associated_entity_id: string | null;
          metadata: Json;
          significance: BrainTimelineSignificance;
          media_reference: string | null;
          visible_to_user: boolean;
          dedupe_key: string;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          event_type: BrainTimelineEventType;
          occurred_at?: string;
          title: string;
          description?: string | null;
          associated_entity_id?: string | null;
          metadata?: Json;
          significance?: BrainTimelineSignificance;
          media_reference?: string | null;
          visible_to_user?: boolean;
          dedupe_key: string;
          created_at?: string;
        },
        {
          occurred_at?: string;
          title?: string;
          description?: string | null;
          metadata?: Json;
          significance?: BrainTimelineSignificance;
          media_reference?: string | null;
          visible_to_user?: boolean;
        }
      >;
      weekly_snapshots: Table<
        {
          id: string;
          user_id: string;
          week_start: string;
          week_end: string;
          snapshot: Json;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          week_start: string;
          week_end: string;
          snapshot: Json;
          created_at?: string;
          updated_at?: string;
        },
        { week_end?: string; snapshot?: Json; updated_at?: string }
      >;
      brain_audit_events: Table<
        {
          id: string;
          user_id: string;
          event_name: string;
          entity_type: string;
          entity_id: string | null;
          metadata: Json;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          event_name: string;
          entity_type: string;
          entity_id?: string | null;
          metadata?: Json;
          created_at?: string;
        },
        Record<never, never>
      >;
    };
    Views: { [_ in never]: never };
    Functions: {
      complete_onboarding: {
        Args: {
          p_activity_level: ActivityLevel;
          p_date_of_birth: string;
          p_display_name: string;
          p_goal_type: GoalType;
          p_height_cm: number;
          p_starting_weight_kg: number;
          p_target_date: string;
          p_target_weight_kg: number;
          p_unit_preference: UnitPreference;
        };
        Returns: undefined;
      };
    };
    Enums: {
      activity_level: ActivityLevel;
      goal_type: GoalType;
      meal_type: MealType;
      measurement_type: MeasurementType;
      unit_preference: UnitPreference;
      brain_goal_status: BrainGoalStatus;
      brain_goal_type: BrainGoalType;
      brain_memory_category: BrainMemoryCategory;
      brain_memory_confidence: BrainMemoryConfidence;
      brain_memory_source: BrainMemorySource;
      brain_timeline_event_type: BrainTimelineEventType;
      brain_timeline_significance: BrainTimelineSignificance;
    };
    CompositeTypes: { [_ in never]: never };
  };
};
