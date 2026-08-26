import { DEFAULT_EXERCISES } from "./defaultExercises";
import Dexie, { type Table } from "dexie";
import { MUSCLES } from "./muscles";

/* ============================================================
   MUSCLE GROUPS
   ============================================================ */

export type MuscleGroup =
  | "pecs"
  | "lats"
  | "upperBack"
  | "glutes"
  | "quads"
  | "hamstrings"
  | "sideDelts"
  | "abs"
  | "calves"
  | "biceps"
  | "triceps"
  | "forearms";

/* ============================================================
   EXERCISES
   ============================================================ */

export interface Exercise {
  id?: number;

  name: string;
  description?: string;

  /*
   * Current exercise-library classification.
   * These fields are used by the app's exercise library and
   * are intentionally part of the persisted database schema.
   */
  primaryMuscle: MuscleGroup;
  secondaryMuscle?: MuscleGroup | null;

  custom?: boolean;
  defaultKey?: string;
  createdAt?: number;

  /*
   * Legacy exercise-library fields.
   * They remain optional so existing local backups/records can
   * still be imported without breaking the database schema.
   */
  contributions?: Partial<Record<MuscleGroup, number>>;
  sfr?: number;
  fatigueCost?: number;

  minReps?: number;
  maxReps?: number;
  defaultRir?: number;

  minSets?: number;
  maxSets?: number;

  progressionMethod?:
    | "double"
    | "load"
    | "reps";

  notes?: string;
}

/* ============================================================
   WORKOUT TEMPLATES
   ============================================================ */

/*
 * A WorkoutTemplate represents one workout/day.
 *
 * It is intentionally separate from the weekly Microcycle
 * structure so an individual workout can eventually be reused
 * in multiple microcycles.
 */
export interface WorkoutTemplate {
  id?: number;

  name: string;

  exerciseIds: number[];

  createdAt: number;

  updatedAt: number;
}

/* ============================================================
   MICRO CYCLE
   ============================================================ */

/*
 * A Microcycle is the editable weekly structure.
 *
 * This is the actual "week" that the Today tab will eventually
 * pull from.
 *
 * Example:
 *
 * Mesocycle
 *   ↓
 * Mesocycle Start Template
 *   ↓
 * Microcycle
 *   ├── Day 1
 *   ├── Day 2
 *   ├── Day 3
 *   ├── Day 4
 *   ├── Day 5
 *   ├── Day 6
 *   └── Day 7
 *
 * The microcycle is saved locally and remains editable.
 */

export interface MicrocycleDayExercise {
  /*
   * Reference to the exercise library.
   */
  exerciseId: number;

  /*
   * Display/order position within this day's workout.
   */
  order: number;

  /*
   * Planned number of physical sets for this exercise.
   *
   * This is intentionally separate from effective volume.
   */
  plannedSets: number;

  /*
   * Planned RIR for this exercise at the start of the
   * microcycle.
   */
  plannedRir: number;

  /*
   * Optional starting load/reps.
   *
   * These can be populated later from previous performance.
   */
  plannedWeight?: number;

  plannedReps?: number;

  /*
   * Optional per-day-exercise rep range override.
   *
   * Already editable today from the Workouts tab. Falls back to
   * the exercise library's own minReps/maxReps when absent.
   */
  minReps?: number;
  maxReps?: number;

  /*
   * Optional notes specific to this exercise within
   * this workout.
   */
  notes?: string;

  /*
   * Per-progression-step increase applied automatically when
   * the previous week's logged RIR for this exercise supports
   * continued progression.
   *
   * Already editable today from the Workouts tab ("Weight
   * Increase" / "Rep Increase"). Declared here so the field is
   * part of the documented schema instead of only existing via
   * an `as any` write.
   */
  weightProgression?: number;
  repProgression?: number;

  /*
   * Snapshot of the values this exercise was *originally*
   * programmed with, before any Today-tab autoregulation edit
   * changed `plannedSets`/`plannedRir`/`plannedWeight`/
   * `plannedReps` above.
   *
   * Populated once, the first time a day is programmed/
   * generated, and left untouched afterward. Absent on legacy
   * records; treat a missing value as "never adjusted" (i.e.
   * equal to the current planned* value).
   */
  programmedSets?: number;
  programmedRir?: number;
  programmedWeight?: number;
  programmedReps?: number;
}

/*
 * One day of the weekly microcycle.
 */
export interface MicrocycleDay {
  /*
   * 1–7
   */
  dayNumber: number;

  /*
   * User-editable name.
   *
   * Examples:
   * "Upper A"
   * "Back Specialization"
   * "Legs"
   * "Rest"
   */
  name: string;

  /*
   * Allows the day to intentionally be a rest day.
   */
  isRestDay: boolean;

  /*
   * Exercises performed on this day.
   */
  exercises: MicrocycleDayExercise[];
}

/*
 * The complete editable week.
 */
export interface Microcycle {
  id?: number;

  /*
   * User-facing name.
   *
   * Examples:
   * "Mesocycle Start Template"
   * "Week 1"
   * "Week 2"
   */
  name: string;

  /*
   * Mesocycle this week belongs to.
   */
  mesocycleId?: number;

  /*
   * Which week of the mesocycle this microcycle represents.
   *
   * Week 1 = starting plan
   * Week 2 = first progression week
   * etc.
   */
  weekNumber: number;

  /*
   * Indicates this is the original Week 1
   * starting template.
   *
   * Kept for compatibility with the current app.
   */
  isStartTemplate: boolean;

  /*
   * Whether this is currently the microcycle
   * used by the Today tab.
   */
  active: boolean;

  /*
   * Once a week's first workout is completed,
   * that week's programming is crystallized.
   *
   * A crystallized week becomes historical/read-only.
   */
  crystallized: boolean;

  /*
   * The complete 7-day structure.
   */
  days: MicrocycleDay[];

  createdAt: number;
  updatedAt: number;

  /*
   * When the week was crystallized.
   */
  crystallizedAt?: number;

  /*
   * Post-week survey, submitted once this week is finished and
   * the user is finalizing next week. Reflects how THIS week
   * (the one that just ended) went, and feeds the suggestion
   * engine that proposes next week's volume/progression.
   *
   * Scale matches the existing Energy/Fatigue 1-5 buttons.
   */
  postWeekSurvey?: {
    overallRecovery: number;
    jointDiscomfort: number;
    motivation: number;
    submittedAt: number;
  };

  /*
   * Set once this week's plan was generated/finalized by the
   * autoregulation suggestion engine (as opposed to being a
   * blank template or a still-pending verbatim clone of the
   * prior week awaiting review). Lets the UI distinguish "next
   * week is ready to review" from "next week already reviewed
   * and confirmed."
   */
  autoregulationFinalizedAt?: number;
}

/* ============================================================
   WORKOUT PRESCRIPTIONS
   ============================================================ */

/*
 * A prescription is the editable plan for today's workout.
 *
 * It is intentionally separate from CompletedSet so changing
 * today's prescription never changes historical workout data.
 */

export interface WorkoutPrescription {
  id?: number;

  /*
   * Unique identifier for this particular workout session.
   */
  workoutSessionId: string;

  exerciseId: number;

  /*
   * Values copied from the most recent exposure of this
   * exercise.
   */

  previousWeight?: number;

  previousReps?: number;

  previousSets?: number;

  previousRir?: number;

  /*
   * Today's editable prescription.
   */

  targetWeight?: number;

  targetReps?: number;

  targetSets: number;

  targetRir: number;

  /*
   * Position within today's workout.
   */
  order: number;

  createdAt: number;

  updatedAt: number;
}

/* ============================================================
   COMPLETED SETS
   ============================================================ */

export interface CompletedSet {
  id?: number;

  workoutId: number;

  exerciseId: number;

  setNumber: number;

  weight: number;

  reps: number;

  rir?: number;
}

/* ============================================================
   COMPLETED WORKOUTS
   ============================================================ */

export interface CompletedWorkout {
  id?: number;

  /*
   * Original template used for the workout, when applicable.
   */
  templateId?: number;

  /*
   * Microcycle used for this workout, when applicable.
   */
  microcycleId?: number;

  /*
   * Day within the microcycle.
   */
  microcycleDayNumber?: number;

  /*
   * Unique identifier for the workout session.
   *
   * This lets prescriptions belong to one specific workout.
   */
  sessionId?: string;

  date: string;

  /*
   * Subjective readiness inputs.
   */
  energy: number;

  fatigue: number;

  notes?: string;
}

/* ============================================================
   MUSCLE SETTINGS
   ============================================================ */

export interface MuscleSetting {
  id: string;

  /*
   * Base effective-set volume.
   */
  baseSets: number;
}

/* ============================================================
   MESOCYCLE
   ============================================================ */

export interface Mesocycle {
  id?: number;

  name: string;

  /*
   * Current week of the mesocycle.
   */
  week: number;

  durationWeeks: number;

  /*
   * Selected specialization muscles.
   */
  specializationMuscles: MuscleGroup[];

  /*
   * Base/planned volume guidelines.
   *
   * These are the volume rules that the microcycle builder
   * uses when constructing the weekly plan.
   */
  plannedVolume: Partial<
    Record<MuscleGroup, number>
  >;

  /*
   * Reference to the editable starting microcycle template.
   *
   * Optional so existing mesocycles remain valid.
   */
  startMicrocycleId?: number;

  createdAt: number;

  active: boolean;

  /*
   * When this mesocycle was ended (either by finishing its
   * full programmed duration or by the user manually ending it
   * early to start a new one). Once set, this mesocycle is
   * permanently historical — its microcycles/completedWorkouts
   * are never deleted, only no longer active.
   */
  endedAt?: number;

  /*
   * True if the mesocycle was ended before reaching its final
   * programmed week (as opposed to naturally finishing). Purely
   * informational, for the History logbook.
   */
  endedEarly?: boolean;
}

/* ============================================================
   DATABASE
   ============================================================ */

class WorkoutDatabase extends Dexie {
  exercises!: Table<Exercise, number>;

  workoutTemplates!: Table<
    WorkoutTemplate,
    number
  >;

  microcycles!: Table<
    Microcycle,
    number
  >;

  workoutPrescriptions!: Table<
    WorkoutPrescription,
    number
  >;

  completedWorkouts!: Table<
    CompletedWorkout,
    number
  >;

  completedSets!: Table<
    CompletedSet,
    number
  >;

  mesocycles!: Table<
    Mesocycle,
    number
  >;

  muscleSettings!: Table<
    MuscleSetting,
    string
  >;

  constructor() {
    super("HypertrophyWorkoutDB");

    /*
     * Version 4
     *
     * Adds:
     *
     * - microcycles
     * - mesocycle → startMicrocycleId
     * - completedWorkout → microcycleId
     * - completedWorkout → microcycleDayNumber
     *
     * Existing data is preserved.
     *
     * No destructive migration is required because all new
     * fields are optional/defaultable.
     */

    this.version(5).stores({
      exercises:
        "++id, name",

      workoutTemplates:
        "++id, name",

      microcycles:
        "++id, mesocycleId, active, isStartTemplate",

      workoutPrescriptions:
        "++id, workoutSessionId, exerciseId, order",

      completedWorkouts:
        "++id, date, sessionId, templateId, microcycleId, microcycleDayNumber",

      completedSets:
        "++id, workoutId, exerciseId",

      mesocycles:
        "++id, active, startMicrocycleId",

      muscleSettings:
        "id",
    });
  }
}

/* ============================================================
   DATABASE INSTANCE
   ============================================================ */

export const db =
  new WorkoutDatabase();

/* ============================================================
   MICROCYCLE WEEK NUMBER MIGRATION
   ============================================================ */

/*
 * Historically, some builds of the Workouts/Program tab created
 * Microcycle records without ever populating the `weekNumber`
 * field (they instead encoded the week only inside the display
 * `name`, e.g. "My Mesocycle — Week 1", and derived a *virtual*
 * week number from that string at read time).
 *
 * `weekNumber` is the field the rest of the app (most
 * importantly the Today tab) actually relies on to match a
 * Microcycle to a selected week. If it is missing, Today cannot
 * reliably tell weeks apart.
 *
 * This migration is idempotent and safe to run on every app
 * start:
 *
 * - If a microcycle already has a valid weekNumber (>= 1), it
 *   is left untouched.
 * - Otherwise, a week number is recovered by parsing "Week N"
 *   out of the microcycle's name.
 * - If that also fails, weeks within the same mesocycle are
 *   numbered in creation order as a last resort.
 * - Any record missing the (required) `crystallized` field is
 *   backfilled with `false` so existing rows match the current
 *   schema.
 *
 * No days/exercises/prescriptions are touched.
 */
export async function migrateMicrocycleWeekNumbers() {
  const allMicrocycles = await db.microcycles.toArray();

  if (allMicrocycles.length === 0) {
    return;
  }

  function deriveWeekNumberFromName(
    microcycle: Microcycle,
  ): number | undefined {
    const name =
      typeof microcycle.name === "string"
        ? microcycle.name
        : "";

    const match = name.match(/week\s+(\d+)/i);

    if (!match) {
      return undefined;
    }

    const parsed = Number(match[1]);

    return Number.isFinite(parsed) && parsed >= 1
      ? parsed
      : undefined;
  }

  const byMesocycle = new Map<
    number | undefined,
    Microcycle[]
  >();

  for (const microcycle of allMicrocycles) {
    const key = microcycle.mesocycleId;

    if (!byMesocycle.has(key)) {
      byMesocycle.set(key, []);
    }

    byMesocycle.get(key)!.push(microcycle);
  }

  const updates: Promise<unknown>[] = [];

  for (const group of byMesocycle.values()) {
    const orderedByCreation = [...group].sort(
      (a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0),
    );

    orderedByCreation.forEach((microcycle, index) => {
      const hasValidWeekNumber =
        typeof microcycle.weekNumber === "number" &&
        Number.isFinite(microcycle.weekNumber) &&
        microcycle.weekNumber >= 1;

      const correctWeekNumber = hasValidWeekNumber
        ? (microcycle.weekNumber as number)
        : deriveWeekNumberFromName(microcycle) ??
          index + 1;

      const needsCrystallizedFix =
        typeof microcycle.crystallized !== "boolean";

      const needsWeekNumberFix =
        microcycle.weekNumber !== correctWeekNumber;

      if (
        microcycle.id !== undefined &&
        (needsWeekNumberFix || needsCrystallizedFix)
      ) {
        updates.push(
          db.microcycles.update(microcycle.id, {
            weekNumber: correctWeekNumber,
            ...(needsCrystallizedFix
              ? { crystallized: false }
              : {}),
          }),
        );
      }
    });
  }

  if (updates.length > 0) {
    await Promise.all(updates);
  }
}

/* ============================================================
   DATABASE INITIALIZATION
   ============================================================ */

   export async function initializeDatabase() {
    await migrateMicrocycleWeekNumbers();

    const existingSettings =
      await db.muscleSettings.count();
  
    if (existingSettings === 0) {
      await db.muscleSettings.bulkAdd(
        MUSCLES.map((muscle) => ({
          id: muscle.id,
          baseSets: muscle.defaultBaseSets,
        })),
      );
    }
  
    const existingExercises =
      await db.exercises.toArray();
  
    const existingExerciseKeys = new Set(
      existingExercises
        .map((exercise: any) => exercise.defaultKey)
        .filter(Boolean),
    );
  
    const existingExerciseNames = new Set(
      existingExercises.map((exercise: any) =>
        exercise.name.trim().toLowerCase(),
      ),
    );
  
    const exercisesToAdd =
      DEFAULT_EXERCISES.filter(
        (exercise) =>
          !existingExerciseKeys.has(
            exercise.key,
          ) &&
          !existingExerciseNames.has(
            exercise.name
              .trim()
              .toLowerCase(),
          ),
      ).map((exercise) => ({
        name: exercise.name,
        description: exercise.description,
        primaryMuscle:
          exercise.primaryMuscle,
        secondaryMuscle:
          exercise.secondaryMuscle ?? null,
        custom: false,
        defaultKey: exercise.key,
        createdAt: Date.now(),
      }));
  
    if (exercisesToAdd.length > 0) {
      await db.exercises.bulkAdd(
        exercisesToAdd as any[],
      );
    }
  }
/* ============================================================
BASE VOLUME PERSISTENCE
============================================================ */
/*
 * Saves a user's manually edited base volume.
 *
 * Uses put() rather than update() so the setting is created
 * automatically if it does not already exist.
 *
 * Because muscleSettings.id is the primary key, this will:
 *
 * - update an existing base volume
 * - create a missing base volume
 * - survive tab changes
 * - survive refreshes
 * - survive closing/reopening the PWA
 */
export async function saveBaseVolume(
  muscleId: string,
  baseSets: number,
) {
  const safeBaseSets = Math.max(
    1,
    Math.round(baseSets),
  );
  await db.muscleSettings.put({
    id: muscleId,
    baseSets: safeBaseSets,
  });
}
/* ============================================================
   BACKUP / RESTORE
   ============================================================ */

export const BACKUP_FORMAT = "hypertrophy-workout-backup";
export const BACKUP_VERSION = 1;

export interface WorkoutAppBackup {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;

  data: {
    exercises: Exercise[];
    workoutTemplates: WorkoutTemplate[];
    microcycles: Microcycle[];
    workoutPrescriptions: WorkoutPrescription[];
    completedWorkouts: CompletedWorkout[];
    completedSets: CompletedSet[];
    mesocycles: Mesocycle[];
    muscleSettings: MuscleSetting[];
  };
}

/*
 * Export the complete local database into a portable JSON object.
 *
 * IDs are intentionally preserved because relationships between
 * tables depend on them.
 */
export async function exportDatabase(): Promise<WorkoutAppBackup> {
  await db.open();

  const backup: WorkoutAppBackup = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),

    data: {
      exercises: await db.exercises.toArray(),
      workoutTemplates:
        await db.workoutTemplates.toArray(),
      microcycles:
        await db.microcycles.toArray(),
      workoutPrescriptions:
        await db.workoutPrescriptions.toArray(),
      completedWorkouts:
        await db.completedWorkouts.toArray(),
      completedSets:
        await db.completedSets.toArray(),
      mesocycles:
        await db.mesocycles.toArray(),
      muscleSettings:
        await db.muscleSettings.toArray(),
    },
  };

  return backup;
}

/*
 * Basic validation before touching the database.
 */
function validateBackup(
  backup: unknown,
): asserts backup is WorkoutAppBackup {
  if (
    !backup ||
    typeof backup !== "object"
  ) {
    throw new Error(
      "The selected file is not a valid backup.",
    );
  }

  const candidate =
    backup as Partial<WorkoutAppBackup>;

  if (
    candidate.format !== BACKUP_FORMAT
  ) {
    throw new Error(
      "This file is not a Hypertrophy Workout App backup.",
    );
  }

  if (
    typeof candidate.version !== "number"
  ) {
    throw new Error(
      "The backup file is missing a valid version.",
    );
  }

  if (
    candidate.version > BACKUP_VERSION
  ) {
    throw new Error(
      `This backup was created by a newer version of the app (v${candidate.version}). Please update the app before importing it.`,
    );
  }

  if (
    !candidate.data ||
    typeof candidate.data !== "object"
  ) {
    throw new Error(
      "The backup does not contain valid database data.",
    );
  }

  const tables = [
    "exercises",
    "workoutTemplates",
    "microcycles",
    "workoutPrescriptions",
    "completedWorkouts",
    "completedSets",
    "mesocycles",
    "muscleSettings",
  ] as const;

  for (const table of tables) {
    if (
      !Array.isArray(
        candidate.data[table],
      )
    ) {
      throw new Error(
        `The backup is missing the ${table} table.`,
      );
    }
  }
}

/*
 * Import a previously exported backup.
 *
 * The entire replacement occurs inside one IndexedDB
 * transaction. If something fails, the transaction rolls back.
 */
export async function importDatabase(
  backup: unknown,
): Promise<void> {
  validateBackup(backup);

  await db.transaction(
    "rw",
    [
      db.exercises,
      db.workoutTemplates,
      db.microcycles,
      db.workoutPrescriptions,
      db.completedWorkouts,
      db.completedSets,
      db.mesocycles,
      db.muscleSettings,
    ],
    async () => {
      /*
       * Clear dependent tables first.
       */
      await db.completedSets.clear();
      await db.completedWorkouts.clear();
      await db.workoutPrescriptions.clear();

      await db.microcycles.clear();
      await db.mesocycles.clear();

      await db.workoutTemplates.clear();
      await db.exercises.clear();
      await db.muscleSettings.clear();

      /*
       * Restore records with their original IDs.
       */
      await db.exercises.bulkPut(
        backup.data.exercises,
      );

      await db.workoutTemplates.bulkPut(
        backup.data.workoutTemplates,
      );

      await db.microcycles.bulkPut(
        backup.data.microcycles,
      );

      await db.workoutPrescriptions.bulkPut(
        backup.data.workoutPrescriptions,
      );

      await db.completedWorkouts.bulkPut(
        backup.data.completedWorkouts,
      );

      await db.completedSets.bulkPut(
        backup.data.completedSets,
      );

      await db.mesocycles.bulkPut(
        backup.data.mesocycles,
      );

      await db.muscleSettings.bulkPut(
        backup.data.muscleSettings,
      );
    },
  );

  /*
   * Run the normal app migrations/initialization after
   * restoration so imported data is brought up to the
   * current application expectations.
   */
  await initializeDatabase();
}