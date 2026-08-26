/* ============================================================
   AUTOREGULATION ENGINE
   ============================================================

   This module computes a *suggestion* for next week's plan. It
   never writes to the database itself and never gets the final
   word — everything it produces is meant to pre-fill a review
   screen the user confirms or edits (per the "suggestion with
   limits the user can plug themselves" design).

   Ground rules this module follows (from product discussion):

   1. Default behavior is to carry the previous week's program
      forward unchanged.
   2. Automatic set-volume suggestions are generated ONLY for
      the mesocycle's specialization muscles. Non-specialized
      muscles are never touched by this engine — increasing them
      is the user's discretion alone.
   3. Suggested specialization volume change is driven by the
      past week's average Energy/Fatigue (already logged per
      workout) plus a short post-week survey (overall recovery,
      joint/connective discomfort, motivation).
   4. Load/rep progression is NOT invented here. Each exercise
      already carries a `weightProgression`/`repProgression`
      amount, set by the user on the Workouts tab. This engine
      only decides WHETHER to apply that already-configured
      step (based on last week's logged RIR for that exercise),
      never what the step size is.
   5. Two guardrails are evaluated against the FINAL proposed
      week (after any manual edits in review), not just the
      auto-generated portion, so they still catch a user manually
      overriding the suggestion:
        a) increasing a non-specialized muscle's sets at all
        b) increasing any muscle's weekly sets by more than 2
           versus the previous week
      Both are advisory confirmations, not hard blocks.
   ============================================================ */

   import type {
    MicrocycleDay,
    MicrocycleDayExercise,
    CompletedWorkout,
    CompletedSet,
    MuscleGroup,
  } from "./db";
  
  /*
   * Minimal structural shape this module needs from an exercise
   * definition. The app's real `ExerciseDefinition` type (defined
   * in App.tsx) satisfies this automatically — kept local here so
   * this module has no dependency on App.tsx.
   */
  export interface AutoregulationExerciseInfo {
    id?: number;
    primaryMuscle: MuscleGroup;
    secondaryMuscle?: MuscleGroup | null;
    maxReps?: number;
    minReps?: number;
  }
  
  export type ReadinessBand =
    | "pullback"
    | "hold"
    | "moderate"
    | "excellent";
  
  export interface PostWeekSurveyInput {
    overallRecovery: number; // 1-5, higher = better
    jointDiscomfort: number; // 1-5, higher = worse
    motivation: number; // 1-5, higher = better
  }
  
  export interface WeeklyReadinessInputs
    extends PostWeekSurveyInput {
    avgEnergy: number; // 1-5, higher = better (from CompletedWorkout.energy)
    avgFatigue: number; // 1-5, higher = worse (from CompletedWorkout.fatigue)
  }
  
  /*
   * ================================================================
   * READINESS
   * ================================================================
   *
   * Operationalizes the app's existing "Today's Rules" copy (poor /
   * moderate / excellent readiness bands, with a pullback state for
   * red-flag weeks) instead of inventing new thresholds.
   */
  
  export function computeWeeklyReadiness(
    inputs: WeeklyReadinessInputs,
  ): ReadinessBand {
    const positive =
      (inputs.avgEnergy +
        inputs.overallRecovery +
        inputs.motivation) /
      3;
  
    const negative =
      (inputs.avgFatigue +
        inputs.jointDiscomfort) /
      2;
  
    const score = positive - negative;
  
    /*
     * Red-flag pullback conditions: significant joint/connective
     * discomfort or very high fatigue override the blended score,
     * since either alone is a reason to back off regardless of how
     * good everything else looked.
     */
    if (
      inputs.jointDiscomfort >= 4 ||
      inputs.avgFatigue >= 4.5 ||
      score <= -1
    ) {
      return "pullback";
    }
  
    if (score < 0.5) {
      return "hold";
    }
  
    if (score < 2) {
      return "moderate";
    }
  
    return "excellent";
  }
  
  /*
   * Sets to add to a SPECIALIZED muscle's weekly total, per the
   * app's existing +2 sets/week ceiling. "pullback" is handled
   * separately (see applySpecializationDelta) because it targets
   * the mesocycle's base volume rather than a flat decrement.
   */
  export function suggestedSpecializationSetDelta(
    band: ReadinessBand,
  ): number {
    switch (band) {
      case "excellent":
        return 2;
      case "moderate":
        return 1;
      case "hold":
        return 0;
      case "pullback":
        return 0; // handled by applySpecializationDelta directly
    }
  }
  
  /*
   * ================================================================
   * EXERCISE CONTRIBUTION (mirrors Workouts tab's own convention)
   * ================================================================
   */
  
  export function getExerciseContribution(
    exercise: AutoregulationExerciseInfo | undefined,
    muscle: MuscleGroup,
  ): number {
    if (!exercise) {
      return 0;
    }
  
    if (exercise.primaryMuscle === muscle) {
      return 1;
    }
  
    if (exercise.secondaryMuscle === muscle) {
      return 0.5;
    }
  
    return 0;
  }
  
  export function getMuscleWeeklyVolume(
    days: MicrocycleDay[],
    muscle: MuscleGroup,
    exerciseLibrary: Map<
      number,
      AutoregulationExerciseInfo
    >,
  ): number {
    let total = 0;
  
    for (const day of days) {
      for (const exercise of day.exercises ?? []) {
        const contribution =
          getExerciseContribution(
            exerciseLibrary.get(
              exercise.exerciseId,
            ),
            muscle,
          );
  
        total +=
          (Number(exercise.plannedSets) || 0) *
          contribution;
      }
    }
  
    return total;
  }
  
  /*
   * ================================================================
   * DISTRIBUTE A MUSCLE-LEVEL SET DELTA ACROSS ITS EXERCISES
   * ================================================================
   *
   * Round-robins +1 set at a time across that muscle's PRIMARY
   * exercises (in day/order sequence) until the delta is used up.
   * Only primary contributors are grown automatically — growing a
   * secondary contributor to hit a muscle target is a judgment call
   * better left to manual review.
   */
  function distributeSetDelta(
    days: MicrocycleDay[],
    muscle: MuscleGroup,
    delta: number,
    exerciseLibrary: Map<
      number,
      AutoregulationExerciseInfo
    >,
  ): { days: MicrocycleDay[]; applied: number } {
    if (delta === 0) {
      return { days, applied: 0 };
    }
  
    const targets: {
      dayIndex: number;
      exerciseIndex: number;
    }[] = [];
  
    days.forEach((day, dayIndex) => {
      (day.exercises ?? []).forEach(
        (exercise, exerciseIndex) => {
          const definition =
            exerciseLibrary.get(
              exercise.exerciseId,
            );
  
          if (
            definition?.primaryMuscle === muscle
          ) {
            targets.push({
              dayIndex,
              exerciseIndex,
            });
          }
        },
      );
    });
  
    if (targets.length === 0) {
      return { days, applied: 0 };
    }
  
    const nextDays = days.map((day) => ({
      ...day,
      exercises: (day.exercises ?? []).map(
        (exercise) => ({ ...exercise }),
      ),
    }));
  
    let remaining = Math.abs(delta);
    const step = delta > 0 ? 1 : -1;
    let applied = 0;
    let cursor = 0;
  
    while (remaining > 0) {
      const target =
        targets[cursor % targets.length];
  
      const exercise =
        nextDays[target.dayIndex].exercises[
          target.exerciseIndex
        ];
  
      const current =
        Number(exercise.plannedSets) || 0;
  
      const next = Math.max(
        1,
        current + step,
      );
  
      if (next !== current) {
        exercise.plannedSets = next;
        applied += step;
      }
  
      remaining -= 1;
      cursor += 1;
  
      /*
       * Safety valve: if a full pass over every target exercise
       * produced no change (e.g. every exercise already floored
       * at 1 set during a large pullback), stop rather than loop
       * forever.
       */
      if (
        cursor % targets.length === 0 &&
        applied === 0 &&
        cursor >= targets.length
      ) {
        break;
      }
    }
  
    return { days: nextDays, applied };
  }
  
  /*
   * Applies the suggested change for one specialized muscle:
   *  - excellent/moderate/hold -> grow by the suggested delta
   *  - pullback -> reduce toward (never below) the mesocycle's
   *    base volume for that muscle
   */
  export function applySpecializationDelta(
    days: MicrocycleDay[],
    muscle: MuscleGroup,
    band: ReadinessBand,
    baseVolume: number,
    exerciseLibrary: Map<
      number,
      AutoregulationExerciseInfo
    >,
  ): { days: MicrocycleDay[]; delta: number } {
    const currentVolume =
      getMuscleWeeklyVolume(
        days,
        muscle,
        exerciseLibrary,
      );
  
    let targetDelta = 0;
  
    if (band === "pullback") {
      if (currentVolume > baseVolume) {
        targetDelta = Math.round(
          baseVolume - currentVolume,
        );
      }
    } else {
      targetDelta =
        suggestedSpecializationSetDelta(band);
    }
  
    if (targetDelta === 0) {
      return { days, delta: 0 };
    }
  
    const result = distributeSetDelta(
      days,
      muscle,
      targetDelta,
      exerciseLibrary,
    );
  
    return {
      days: result.days,
      delta: result.applied,
    };
  }
  
  /*
   * ================================================================
   * LOAD / REP PROGRESSION
   * ================================================================
   *
   * Fulfills the progression the user already programmed for this
   * exercise (weightProgression / repProgression on the Workouts
   * tab) IF last week's average logged RIR for that exercise was
   * at or above 2 — enough buffer that progressing further is a
   * safe bet rather than pushing toward failure.
   */
  
  export function computeAverageRirForExercise(
    exerciseId: number,
    workoutIds: number[],
    completedSets: CompletedSet[],
  ): number | null {
    const relevant = completedSets.filter(
      (set) =>
        set.exerciseId === exerciseId &&
        workoutIds.includes(set.workoutId) &&
        typeof set.rir === "number",
    );
  
    if (relevant.length === 0) {
      return null;
    }
  
    const sum = relevant.reduce(
      (total, set) => total + (set.rir ?? 0),
      0,
    );
  
    return sum / relevant.length;
  }
  
  export interface ProgressionResult {
    exercise: MicrocycleDayExercise;
    applied: boolean;
    avgRir: number | null;
  }
  
  /*
   * Returns a NEW exercise object (never mutates the input) with
   * progression applied when eligible.
   */
  export function applyExerciseProgression(
    exercise: MicrocycleDayExercise,
    avgRir: number | null,
    exerciseInfo: AutoregulationExerciseInfo | undefined,
  ): ProgressionResult {
    const eligible =
      avgRir !== null && avgRir >= 2;
  
    if (!eligible) {
      return {
        exercise,
        applied: false,
        avgRir,
      };
    }
  
    const weightProgression =
      Number(
        (exercise as any).weightProgression,
      ) || 0;
  
    const repProgression =
      Number(
        (exercise as any).repProgression,
      ) || 0;
  
    if (
      weightProgression === 0 &&
      repProgression === 0
    ) {
      return {
        exercise,
        applied: false,
        avgRir,
      };
    }
  
    const maxReps =
      (exercise as any).maxReps ??
      exerciseInfo?.maxReps;
  
    let nextReps = exercise.plannedReps;
  
    if (
      repProgression !== 0 &&
      typeof exercise.plannedReps ===
        "number"
    ) {
      nextReps =
        exercise.plannedReps +
        repProgression;
  
      if (
        typeof maxReps === "number" &&
        nextReps > maxReps
      ) {
        nextReps = maxReps;
      }
    }
  
    let nextWeight = exercise.plannedWeight;
  
    if (
      weightProgression !== 0 &&
      typeof exercise.plannedWeight ===
        "number"
    ) {
      nextWeight =
        exercise.plannedWeight +
        weightProgression;
    }
  
    return {
      exercise: {
        ...exercise,
        plannedReps: nextReps,
        plannedWeight: nextWeight,
      },
      applied: true,
      avgRir,
    };
  }
  
  /*
   * ================================================================
   * GUARDRAILS
   * ================================================================
   *
   * Evaluated against the FINAL proposed week (post manual edits),
   * compared to the week that just finished. Advisory only — the
   * caller decides what to do with the returned warnings (show a
   * confirm dialog, etc).
   */
  
  export interface GuardrailWarning {
    type:
      | "non_specialized_increase"
      | "large_weekly_increase";
    muscle: MuscleGroup;
    previousVolume: number;
    proposedVolume: number;
    message: string;
  }
  
  export function evaluateGuardrails(
    previousDays: MicrocycleDay[],
    proposedDays: MicrocycleDay[],
    specializationMuscles: MuscleGroup[],
    allMuscles: MuscleGroup[],
    exerciseLibrary: Map<
      number,
      AutoregulationExerciseInfo
    >,
  ): GuardrailWarning[] {
    const warnings: GuardrailWarning[] = [];
  
    for (const muscle of allMuscles) {
      const previousVolume =
        getMuscleWeeklyVolume(
          previousDays,
          muscle,
          exerciseLibrary,
        );
  
      const proposedVolume =
        getMuscleWeeklyVolume(
          proposedDays,
          muscle,
          exerciseLibrary,
        );
  
      const increase =
        proposedVolume - previousVolume;
  
      if (increase <= 0) {
        continue;
      }
  
      const isSpecialized =
        specializationMuscles.includes(
          muscle,
        );
  
      if (!isSpecialized) {
        warnings.push({
          type: "non_specialized_increase",
          muscle,
          previousVolume,
          proposedVolume,
          message:
            "Whoa there — remember to save volume and fatigue for the specialized groups. Are you sure?",
        });
      }
  
      if (increase > 2) {
        warnings.push({
          type: "large_weekly_increase",
          muscle,
          previousVolume,
          proposedVolume,
          message:
            "Remember, fast volume escalation could lead to higher injury risk. Are you sure?",
        });
      }
    }
  
    return warnings;
  }
  
  /*
   * ================================================================
   * TOP-LEVEL: GENERATE NEXT WEEK SUGGESTION
   * ================================================================
   *
   * Pure function: takes the week that just finished plus this
   * module's inputs, and returns a proposed next week (carried
   * forward, then adjusted) along with a human-readable change log
   * the review screen can display per muscle/exercise.
   */
  
  export interface SpecializationChangeLogEntry {
    muscle: MuscleGroup;
    band: ReadinessBand;
    delta: number;
  }
  
  export interface ProgressionChangeLogEntry {
    dayNumber: number;
    exerciseId: number;
    avgRir: number | null;
    applied: boolean;
  }
  
  export interface NextWeekSuggestion {
    days: MicrocycleDay[];
    readinessBand: ReadinessBand;
    specializationChanges: SpecializationChangeLogEntry[];
    progressionChanges: ProgressionChangeLogEntry[];
  }
  
  export function generateNextWeekSuggestion(
    params: {
      previousWeekDays: MicrocycleDay[];
      previousWeekCompletedWorkouts: CompletedWorkout[];
      completedSets: CompletedSet[];
      specializationMuscles: MuscleGroup[];
      baseVolumeByMuscle: Partial<
        Record<MuscleGroup, number>
      >;
      exerciseLibrary: Map<
        number,
        AutoregulationExerciseInfo
      >;
      postWeekSurvey: PostWeekSurveyInput;
    },
  ): NextWeekSuggestion {
    const {
      previousWeekDays,
      previousWeekCompletedWorkouts,
      completedSets,
      specializationMuscles,
      baseVolumeByMuscle,
      exerciseLibrary,
      postWeekSurvey,
    } = params;
  
    /*
     * Step 1: readiness band from avg Energy/Fatigue + survey.
     */
  
    const avgEnergy =
      previousWeekCompletedWorkouts.length > 0
        ? previousWeekCompletedWorkouts.reduce(
            (total, workout) =>
              total + (workout.energy ?? 3),
            0,
          ) /
          previousWeekCompletedWorkouts.length
        : 3;
  
    const avgFatigue =
      previousWeekCompletedWorkouts.length > 0
        ? previousWeekCompletedWorkouts.reduce(
            (total, workout) =>
              total + (workout.fatigue ?? 3),
            0,
          ) /
          previousWeekCompletedWorkouts.length
        : 3;
  
    const readinessBand =
      computeWeeklyReadiness({
        avgEnergy,
        avgFatigue,
        ...postWeekSurvey,
      });
  
    /*
     * Step 2: start from a verbatim carry-forward of the previous
     * week (deep clone so we never mutate the caller's data).
     */
  
    let nextDays: MicrocycleDay[] =
      previousWeekDays.map((day) => ({
        ...day,
        exercises: (day.exercises ?? []).map(
          (exercise) => ({ ...exercise }),
        ),
      }));
  
    /*
     * Step 3: specialization-only volume suggestion.
     */
  
    const specializationChanges: SpecializationChangeLogEntry[] =
      [];
  
    for (const muscle of specializationMuscles) {
      const result = applySpecializationDelta(
        nextDays,
        muscle,
        readinessBand,
        baseVolumeByMuscle[muscle] ?? 0,
        exerciseLibrary,
      );
  
      nextDays = result.days;
  
      specializationChanges.push({
        muscle,
        band: readinessBand,
        delta: result.delta,
      });
    }
  
    /*
     * Step 4: fulfill already-configured load/rep progression
     * where last week's average logged RIR supports it.
     */
  
    const workoutIds =
      previousWeekCompletedWorkouts
        .map((workout) => workout.id)
        .filter(
          (id): id is number =>
            typeof id === "number",
        );
  
    const progressionChanges: ProgressionChangeLogEntry[] =
      [];
  
    nextDays = nextDays.map((day) => ({
      ...day,
      exercises: (day.exercises ?? []).map(
        (exercise) => {
          const avgRir =
            computeAverageRirForExercise(
              exercise.exerciseId,
              workoutIds,
              completedSets,
            );
  
          const result =
            applyExerciseProgression(
              exercise,
              avgRir,
              exerciseLibrary.get(
                exercise.exerciseId,
              ),
            );
  
          progressionChanges.push({
            dayNumber: day.dayNumber,
            exerciseId:
              exercise.exerciseId,
            avgRir,
            applied: result.applied,
          });
  
          return result.exercise;
        },
      ),
    }));
  
    /*
     * Step 5: reset the Programmed-vs-Adjusted snapshot for the
     * new week. This week's suggested values ARE this week's
     * programmed baseline until the user further autoregulates
     * from Today — carrying over the prior week's `programmed*`
     * snapshot would incorrectly flag an unedited new week as
     * already-adjusted.
     */
  
    nextDays = nextDays.map((day) => ({
      ...day,
      exercises: (day.exercises ?? []).map(
        (exercise) => {
          const clean: any = { ...exercise };
          delete clean.programmedSets;
          delete clean.programmedRir;
          delete clean.programmedWeight;
          delete clean.programmedReps;
          return clean;
        },
      ),
    }));
  
    return {
      days: nextDays,
      readinessBand,
      specializationChanges,
      progressionChanges,
    };
  }
  