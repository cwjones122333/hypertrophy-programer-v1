import { useEffect, useRef, useState } from "react";
import {
  db,
  initializeDatabase,
  migrateMicrocycleWeekNumbers,
  exportDatabase,
  importDatabase,
  type MuscleGroup,
  type Mesocycle,
  type Microcycle,
  type CompletedSet,
} from "./db";
import { MUSCLES } from "./muscles";
import {
  generateNextWeekSuggestion,
  evaluateGuardrails,
  type NextWeekSuggestion,
  type PostWeekSurveyInput,
} from "./autoregulation";

type Tab =
  | "Today"
  | "Workouts"
  | "Exercises"
  | "Mesocycle"
  | "History";

const tabs: Tab[] = [
  "Today",
  "Workouts",
  "Exercises",
  "Mesocycle",
  "History",
];

/* ============================================================
   TYPES
   ============================================================ */

type WorkoutExercise = {
  exerciseId: number;
  name: string;

  previousWeight?: number;
  previousReps?: number;
  previousSets?: number;
  previousRir?: number;

  targetWeight?: number;
  targetReps?: number;
  targetSets: number;
  targetRir: number;
  targetMinReps?: number;
  targetMaxReps?: number;

  order: number;
};

type ExerciseDefinition = {
  id?: number;
  name: string;
  description?: string;
  primaryMuscle: MuscleGroup;
  secondaryMuscle?: MuscleGroup | null;
  custom?: boolean;
  defaultKey?: string;
  createdAt?: number;

  /*
   * Existing database records may still contain these
   * legacy fields. They are read only as fallbacks.
   */
  minSets?: number;
  maxSets?: number;
  minReps?: number;
  maxReps?: number;
  defaultRir?: number;
};

/* ============================================================
   APP
   ============================================================ */

function App() {
  const [activeTab, setActiveTab] =
    useState<Tab>("Today");

  const [showDataManager, setShowDataManager] =
    useState(false);

  const [dataMessage, setDataMessage] =
    useState<string | null>(null);

  const [isImporting, setIsImporting] =
    useState(false);

  const importFileRef =
    useRef<HTMLInputElement | null>(null);

  async function handleExportBackup() {
    try {
      setDataMessage(null);

      const backup =
        await exportDatabase();

      const json =
        JSON.stringify(
          backup,
          null,
          2,
        );

      const blob =
        new Blob(
          [json],
          {
            type: "application/json",
          },
        );

      const url =
        URL.createObjectURL(blob);

      const link =
        document.createElement("a");

      const date =
        new Date()
          .toISOString()
          .slice(0, 10);

      link.href = url;
      link.download =
        `hypertrophy-workout-backup-${date}.json`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(url);

      setDataMessage(
        "Backup exported successfully.",
      );
    } catch (error) {
      console.error(
        "Backup export failed:",
        error,
      );

      setDataMessage(
        "Backup export failed.",
      );
    }
  }

  async function handleImportBackup(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file =
      event.target.files?.[0];

    event.target.value = "";

    if (!file) {
      return;
    }

    try {
      setIsImporting(true);
      setDataMessage(null);

      const text =
        await file.text();

      const backup =
        JSON.parse(text);

      await importDatabase(
        backup,
      );

      setDataMessage(
        "Backup imported successfully. Reloading app...",
      );

      window.setTimeout(() => {
        window.location.reload();
      }, 700);
    } catch (error) {
      console.error(
        "Backup import failed:",
        error,
      );

      const message =
        error instanceof Error
          ? error.message
          : "Backup import failed.";

      setDataMessage(message);
    } finally {
      setIsImporting(false);
    }
  }

  useEffect(() => {
    initializeDatabase();
  }, []);

  return (
    <>
      <main className="app">
        <header className="header">
          <div>
            <div className="eyebrow">
              PROGRAM BUILDER
            </div>

            <h1>{activeTab}</h1>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
            }}
          >
            <button
              type="button"
              onClick={() => {
                setShowDataManager(true);
                setDataMessage(null);
              }}
              style={{
                border: "1px solid #ddd",
                background: "#111",
                borderRadius: 10,
                padding: "7px 10px",
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Data
            </button>

            <div className="status-dot" />
          </div>
        </header>

        <section className="content">
          {activeTab === "Today" && <Today />}

          {activeTab === "Workouts" && <Workouts />}

          {activeTab === "Exercises" && <Exercises />}

          {activeTab === "Mesocycle" && <Mesocycle />}

          {activeTab === "History" && <History />}
        </section>
      </main>

      {showDataManager && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
            zIndex: 1000,
          }}
          onClick={() =>
            setShowDataManager(false)
          }
        >
          <div
            style={{
              width: "100%",
              maxWidth: 420,
              background: "#24242a",
              borderRadius: 18,
              padding: 22,
              boxShadow:
                "0 20px 60px rgba(0,0,0,0.2)",
            }}
            onClick={(event) =>
              event.stopPropagation()
            }
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 18,
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    opacity: 0.55,
                    letterSpacing: 0.5,
                  }}
                >
                  DATA MANAGEMENT
                </div>

                <h2
                  style={{
                    margin: "4px 0 0",
                  }}
                >
                  Backup & Restore
                </h2>
              </div>

              <button
                type="button"
                onClick={() =>
                  setShowDataManager(false)
                }
                style={{
                  border: "none",
                  background: "transparent",
                  fontSize: 24,
                  cursor: "pointer",
                }}
              >
                ×
              </button>
            </div>

            <p
              style={{
                marginTop: 0,
                lineHeight: 1.5,
                opacity: 0.7,
              }}
            >
              Your workouts and programming are
              stored locally on this device.
              Export a backup to move your data
              between versions, browsers, or your
              future live app.
            </p>

            <button
              type="button"
              className='data-manager-button export'
              onClick={handleExportBackup}
              style={{
                width: "100%",
                padding: 14,
                borderRadius: 12,
                border: "none",
                background: "#111",
                color: "#f5f5f5",
                fontWeight: 700,
                cursor: "pointer",
                marginTop: 8,
              }}
            >
              Export Backup
            </button>

            <button
              type="button"
              className='data-manager-button import'
              disabled={isImporting}
              onClick={() =>
                importFileRef.current?.click()
              }
              style={{
                width: "100%",
                padding: 14,
                borderRadius: 12,
                border: "1px solid #ddd",
                background: "white",
                color: "#111",
                fontWeight: 700,
                cursor: isImporting
                  ? "default"
                  : "pointer",
                marginTop: 10,
              }}
            >
              {isImporting
                ? "Importing..."
                : "Import Backup"}
            </button>

            <input
              ref={importFileRef}
              type="file"
              accept=".json,application/json"
              style={{ display: "none" }}
              onChange={
                handleImportBackup
              }
            />

            {dataMessage && (
              <div
                style={{
                  marginTop: 14,
                  padding: 12,
                  borderRadius: 10,
                  background: "#24242a",
                  color: "white",
                  fontSize: 13,
                  lineHeight: 1.4,
                  textAlign: "center"
                }}
              >
                {dataMessage}
              </div>
            )}

            <p
              style={{
                marginBottom: 0,
                marginTop: 18,
                fontSize: 12,
                opacity: 0.55,
                lineHeight: 1.4,
              }}
            >
              Importing a backup replaces the
              current local database with the
              contents of the backup.
            </p>
          </div>
        </div>
      )}

      <nav className="bottom-nav">
        {tabs.map((tab) => (
          <button
            key={tab}
            type="button"
            className={
              activeTab === tab
                ? "nav-button active"
                : "nav-button"
            }
            onClick={() => setActiveTab(tab)}
          >
            <span className="nav-icon">
              {tab === "Today" && "●"}
              {tab === "Workouts" && "▣"}
              {tab === "Exercises" && "◆"}
              {tab === "Mesocycle" && "↗"}
              {tab === "History" && "◷"}
              {tab === "Workouts"
                ? "Program"
                : tab}
            </span>

            {tab}
          </button>
        ))}
      </nav>
    </>
  );
}

/* ============================================================
   TODAY
   ============================================================ */

   type TodayDayStatus =
   | "Today"
   | "Planned"
   | "Completed"
   | "Rest";
 
 type TodayDay = Microcycle["days"][number];
 
 type TodayDayOption = {
   microcycle: Microcycle;
   day: TodayDay;
   status: TodayDayStatus;
   completedWorkout?: HistoryWorkout;
 };
 
 type ActualWorkoutSet = {
   localId: string;
   exerciseId: number;
   setNumber: number;
   weight: number;
   reps: number;
   rir: number;
 };
 
 function Today() {
   const [energy, setEnergy] =
     useState<number | null>(null);
 
   const [fatigue, setFatigue] =
     useState<number | null>(null);
 
   const [workoutStarted, setWorkoutStarted] =
     useState(false);
 
   const [editingCompletedWorkout, setEditingCompletedWorkout] =
     useState(false);
 
   const [sessionId, setSessionId] =
     useState<string | null>(null);
 
   const [completedWorkoutId, setCompletedWorkoutId] =
     useState<number | null>(null);
 
   const [microcycleId, setMicrocycleId] =
     useState<number | null>(null);
 
   const [microcycleDayNumber, setMicrocycleDayNumber] =
     useState<number | null>(null);
 
   const [prescriptions, setPrescriptions] =
     useState<WorkoutExercise[]>([]);
 
   const [actualSets, setActualSets] =
     useState<ActualWorkoutSet[]>([]);
 
   const [microcycles, setMicrocycles] =
     useState<Microcycle[]>([]);
 
   const [completedWorkouts, setCompletedWorkouts] =
     useState<HistoryWorkout[]>([]);
 
   const [selectedWeekNumber, setSelectedWeekNumber] =
     useState<number | null>(null);
 
   const [selectedDayNumber, setSelectedDayNumber] =
     useState<number | null>(null);
 
   const [showWeekPicker, setShowWeekPicker] =
     useState(false);
 
   const [showDayPicker, setShowDayPicker] =
     useState(false);
 
   const [loadingWorkout, setLoadingWorkout] =
     useState(false);
 
   const [loadingSchedule, setLoadingSchedule] =
     useState(true);
 
   const [saving, setSaving] =
     useState(false);
 
   const [message, setMessage] =
     useState("");

   /*
    * Exercise library, keyed by id, so both the pre-start
    * snapshot and the compact Planned summary can resolve
    * exercise names/muscles without a fetch of their own.
    */
   const [exerciseLibrary, setExerciseLibrary] =
     useState<Map<number, ExerciseDefinition>>(new Map());

   /*
    * Whether the compact Planned summary is currently expanded
    * into its editable form (Part 2 — Edit Planned).
    */
   const [editingPlan, setEditingPlan] =
     useState(false);

   /*
    * Active mesocycle — needed for specializationMuscles and
    * plannedVolume when generating a next-week suggestion
    * (Part 5-8 / autoregulation engine).
    */
   const [mesocycle, setMesocycle] =
     useState<Mesocycle | null>(null);

   /*
    * ==========================================================
    * NEXT-WEEK FINALIZE FLOW (autoregulation suggestion review)
    * ==========================================================
    */

   const [finalizeStep, setFinalizeStep] =
     useState<
       | null
       | "survey"
       | "review"
     >(null);

   const [
     postWeekSurveyDraft,
     setPostWeekSurveyDraft,
   ] = useState<
     Partial<PostWeekSurveyInput>
   >({});

   const [
     nextWeekSuggestion,
     setNextWeekSuggestion,
   ] = useState<NextWeekSuggestion | null>(
     null,
   );

   const [
     finalizeMessage,
     setFinalizeMessage,
   ] = useState("");
 
   /*
    * ==========================================================
    * LOAD ACTIVE MESOCYCLE SCHEDULE
    * ==========================================================
    */
 
   useEffect(() => {
     loadTodaySchedule();
   }, []);
 
   async function loadTodaySchedule() {
     setLoadingSchedule(true);
     setMessage("");
 
     try {
       /*
        * ------------------------------------------------------
        * SELF-HEAL LEGACY WEEK NUMBERS
        * ------------------------------------------------------
        *
        * Today matches weeks strictly by the persisted
        * `weekNumber` field. Older microcycle records created
        * before this field was reliably written need to be
        * repaired first, regardless of which tab the app
        * happened to mount first.
        */

       await migrateMicrocycleWeekNumbers();

       const activeMesocycle =
         await db.mesocycles
           .filter(
             (item) =>
               item.active === true,
           )
           .first();
 
       if (!activeMesocycle?.id) {
         setMessage(
           "No active mesocycle found. Activate a mesocycle first.",
         );
 
         setMesocycle(null);
         setMicrocycles([]);
         setCompletedWorkouts([]);
         setSelectedWeekNumber(null);
         setSelectedDayNumber(null);
 
         return;
       }
 
       setMesocycle(
         activeMesocycle,
       );
 
       const loadedMicrocycles =
         await db.microcycles
           .where("mesocycleId")
           .equals(activeMesocycle.id)
           .toArray();
 
       loadedMicrocycles.sort(
         (a, b) =>
           a.weekNumber -
           b.weekNumber,
       );
 
       const loadedCompletedWorkouts =
         (await db.completedWorkouts
           .toArray()) as HistoryWorkout[];

       const loadedExercises =
         (await db.exercises.toArray()) as ExerciseDefinition[];

       const nextExerciseLibrary =
         new Map<number, ExerciseDefinition>();

       for (const exercise of loadedExercises) {
         if (exercise.id !== undefined) {
           nextExerciseLibrary.set(
             exercise.id,
             exercise,
           );
         }
       }

       setExerciseLibrary(
         nextExerciseLibrary,
       );

       setMicrocycles(
         loadedMicrocycles,
       );
 
       setCompletedWorkouts(
         loadedCompletedWorkouts,
       );
 
       /*
        * --------------------------------------------------------
        * Find the first incomplete TRAINING day.
        *
        * Rest days never become "Today".
        * --------------------------------------------------------
        */
 
       let firstIncomplete:
         TodayDayOption | null =
         null;
 
       for (
         const microcycle of
           loadedMicrocycles
       ) {
         const days =
           [
             ...(microcycle.days ??
               []),
           ].sort(
             (a, b) =>
               a.dayNumber -
               b.dayNumber,
           );
 
         for (
           const day of days
         ) {
           if (day.isRestDay) {
             continue;
           }
 
           const completed =
             loadedCompletedWorkouts.find(
               (workout) =>
                 workout.microcycleId ===
                   microcycle.id &&
                 workout.microcycleDayNumber ===
                   day.dayNumber,
             );
 
           if (!completed) {
             firstIncomplete = {
               microcycle,
               day,
               status: "Today",
             };
 
             break;
           }
         }
 
         if (firstIncomplete) {
           break;
         }
       }
 
       /*
        * Automatically select the first incomplete
        * training day.
        */
 
       if (firstIncomplete) {
         setSelectedWeekNumber(
           firstIncomplete.microcycle
             .weekNumber,
         );
 
         setSelectedDayNumber(
           firstIncomplete.day.dayNumber,
         );
       } else if (
         loadedMicrocycles.length > 0
       ) {
         /*
          * If every training day is complete,
          * select the final available training day.
          */
 
         let fallbackMicrocycle:
           Microcycle | null =
           null;
 
         let fallbackDay:
           TodayDay | null =
           null;
 
         for (
           let index =
             loadedMicrocycles.length -
             1;
           index >= 0;
           index--
         ) {
           const microcycle =
             loadedMicrocycles[index];
 
           const trainingDays =
             [
               ...(microcycle.days ??
                 []),
             ]
               .filter(
                 (day) =>
                   !day.isRestDay,
               )
               .sort(
                 (a, b) =>
                   a.dayNumber -
                   b.dayNumber,
               );
 
           if (
             trainingDays.length >
             0
           ) {
             fallbackMicrocycle =
               microcycle;
 
             fallbackDay =
               trainingDays[
                 trainingDays.length -
                   1
               ];
 
             break;
           }
         }
 
         setSelectedWeekNumber(
           fallbackMicrocycle?.weekNumber ??
             null,
         );
 
         setSelectedDayNumber(
           fallbackDay?.dayNumber ??
             null,
         );
       }
     } catch (error) {
       console.error(error);
 
       setMessage(
         "There was a problem loading the training schedule.",
       );
     } finally {
       setLoadingSchedule(false);
     }
   }
 
   /*
    * ==========================================================
    * DAY STATUS
    * ==========================================================
    */
 
   function getDayStatus(
     microcycle: Microcycle,
     day: TodayDay,
   ): TodayDayStatus {
     if (day.isRestDay) {
       return "Rest";
     }
 
     const completed =
       completedWorkouts.find(
         (workout) =>
           workout.microcycleId ===
             microcycle.id &&
           workout.microcycleDayNumber ===
             day.dayNumber,
       );
 
     if (completed) {
       return "Completed";
     }
 
     const firstIncomplete =
       findFirstIncompleteDay();
 
     if (
       firstIncomplete?.microcycle.id ===
         microcycle.id &&
       firstIncomplete?.day.dayNumber ===
         day.dayNumber
     ) {
       return "Today";
     }
 
     return "Planned";
   }
 
   /*
    * ==========================================================
    * FIND CURRENT DAY
    * ==========================================================
    */
 
   function findFirstIncompleteDay():
     | TodayDayOption
     | null {
     for (
       const microcycle of
         microcycles
     ) {
       const days =
         [
           ...(microcycle.days ??
             []),
         ].sort(
           (a, b) =>
             a.dayNumber -
             b.dayNumber,
         );
 
       for (
         const day of days
       ) {
         if (day.isRestDay) {
           continue;
         }
 
         const completed =
           completedWorkouts.find(
             (workout) =>
               workout.microcycleId ===
                 microcycle.id &&
               workout.microcycleDayNumber ===
                 day.dayNumber,
           );
 
         if (!completed) {
           return {
             microcycle,
             day,
             status: "Today",
           };
         }
       }
     }
 
     return null;
   }
 
   /*
    * ==========================================================
    * SELECTED DAY
    * ==========================================================
    */
 
   const selectedMicrocycle =
     microcycles.find(
       (microcycle) =>
         microcycle.weekNumber ===
         selectedWeekNumber,
     );
 
   const selectedDay =
     selectedMicrocycle?.days
       ?.find(
         (day) =>
           day.dayNumber ===
           selectedDayNumber,
       );
 
   const selectedCompletedWorkout =
     selectedMicrocycle &&
     selectedDay
       ? completedWorkouts.find(
           (workout) =>
             workout.microcycleId ===
               selectedMicrocycle.id &&
             workout.microcycleDayNumber ===
               selectedDay.dayNumber,
         )
       : undefined;
 
   const selectedDayStatus =
     selectedMicrocycle &&
     selectedDay
       ? getDayStatus(
           selectedMicrocycle,
           selectedDay,
         )
       : null;
 
   /*
    * ==========================================================
    * SELECT DAY
    * ==========================================================
    */
 
   function selectDay(
     microcycle: Microcycle,
     day: TodayDay,
   ) {
     setSelectedWeekNumber(
       microcycle.weekNumber,
     );
 
     setSelectedDayNumber(
       day.dayNumber,
     );
 
     setShowDayPicker(false);
   }
 
   /*
    * ==========================================================
    * SELECT WEEK
    * ==========================================================
    *
    * When a week is selected, prefer its first training day.
    * This prevents a rest day from becoming the selected day
    * when a week begins with a rest day.
    */
 
   function selectWeek(
     microcycle: Microcycle,
   ) {
     setSelectedWeekNumber(
       microcycle.weekNumber,
     );
 
     const days =
       [
         ...(microcycle.days ??
           []),
       ].sort(
         (a, b) =>
           a.dayNumber -
           b.dayNumber,
       );
 
     const firstTrainingDay =
       days.find(
         (day) =>
           !day.isRestDay,
       );
 
     const fallbackDay =
       days[0];
 
     setSelectedDayNumber(
       firstTrainingDay?.dayNumber ??
         fallbackDay?.dayNumber ??
         null,
     );
 
     setShowWeekPicker(false);
     setShowDayPicker(false);
   }
 
   /*
    * ==========================================================
    * START SELECTED PLANNED DAY
    * ==========================================================
    */
 
   async function startSelectedDay() {
     if (
       !selectedMicrocycle?.id ||
       !selectedDay ||
       selectedDay.isRestDay
     ) {
       return;
     }
 
     await loadPlannedWorkout(
       selectedMicrocycle,
       selectedDay,
     );
   }
 
   /*
    * ==========================================================
    * LOAD PLANNED WORKOUT
    * ==========================================================
    */
 
   async function loadPlannedWorkout(
     microcycle: Microcycle,
     day: TodayDay,
   ) {
     setLoadingWorkout(true);
     setMessage("");
 
     try {
       const newSessionId =
         crypto.randomUUID();
 
       const plannedExercises =
         [
           ...(day.exercises ??
             []),
         ].sort(
           (a, b) =>
             a.order -
             b.order,
         );
 
       const exerciseIds =
         plannedExercises.map(
           (exercise) =>
             exercise.exerciseId,
         );
 
       const exercises =
         (await db.exercises.bulkGet(
           exerciseIds,
         )) as Array<
           ExerciseDefinition |
             undefined
         >;
 
       const newPrescriptions:
         WorkoutExercise[] = [];
 
       const newActualSets:
         ActualWorkoutSet[] = [];
 
       for (
         const plannedExercise of
           plannedExercises
       ) {
         const exercise =
           exercises.find(
             (item) =>
               item?.id ===
               plannedExercise.exerciseId,
           );
 
         if (!exercise?.id) {
           continue;
         }
 
         const minReps =
           Number(
             (plannedExercise as any)
               .minReps ??
               plannedExercise.plannedReps ??
               exercise.minReps ??
               1,
           );
 
         const maxReps =
           Number(
             (plannedExercise as any)
               .maxReps ??
               plannedExercise.plannedReps ??
               exercise.maxReps ??
               minReps,
           );
 
         const targetReps =
           Number(
             plannedExercise.plannedReps ??
               minReps,
           );
 
         const targetSets =
           Math.max(
             1,
             Number(
               plannedExercise.plannedSets ??
                 1,
             ),
           );
 
         const targetWeight =
           plannedExercise.plannedWeight;
 
         const targetRir =
           Number(
             plannedExercise.plannedRir ??
               exercise.defaultRir ??
               2,
           );
 
         newPrescriptions.push({
           exerciseId:
             exercise.id,
 
           name:
             exercise.name,
 
           previousWeight:
             plannedExercise.plannedWeight,
 
           previousReps:
             plannedExercise.plannedReps,
 
           previousSets:
             plannedExercise.plannedSets,
 
           previousRir:
             plannedExercise.plannedRir,
 
           targetWeight,
 
           targetReps,
 
           targetSets,
 
           targetRir,
 
           targetMinReps:
             minReps,
 
           targetMaxReps:
             maxReps,
 
           order:
             plannedExercise.order,
         });
 
         for (
           let setIndex = 0;
           setIndex < targetSets;
           setIndex++
         ) {
           newActualSets.push({
             localId:
               crypto.randomUUID(),
 
             exerciseId:
               exercise.id,
 
             setNumber:
               setIndex + 1,
 
             weight:
               targetWeight ?? 0,
 
             reps:
               targetReps,
 
             rir:
               targetRir,
           });
         }
       }
 
       await db.workoutPrescriptions
         .where("workoutSessionId")
         .equals(newSessionId)
         .delete();
 
       if (
         newPrescriptions.length >
         0
       ) {
         await db.workoutPrescriptions.bulkAdd(
           newPrescriptions.map(
             (item) =>
               ({
                 workoutSessionId:
                   newSessionId,
 
                 exerciseId:
                   item.exerciseId,
 
                 previousWeight:
                   item.previousWeight,
 
                 previousReps:
                   item.previousReps,
 
                 previousSets:
                   item.previousSets,
 
                 previousRir:
                   item.previousRir,
 
                 targetWeight:
                   item.targetWeight,
 
                 targetReps:
                   item.targetReps,
 
                 targetSets:
                   item.targetSets,
 
                 targetRir:
                   item.targetRir,
 
                 targetMinReps:
                   item.targetMinReps,
 
                 targetMaxReps:
                   item.targetMaxReps,
 
                 order:
                   item.order,
 
                 createdAt:
                   Date.now(),
 
                 updatedAt:
                   Date.now(),
               }) as any,
           ),
         );
       }
 
       setSessionId(
         newSessionId,
       );
 
       setCompletedWorkoutId(
         null,
       );
 
       setMicrocycleId(
         microcycle.id,
       );
 
       setMicrocycleDayNumber(
         day.dayNumber,
       );
 
       setPrescriptions(
         newPrescriptions,
       );
 
       setActualSets(
         newActualSets,
       );
 
       setEditingCompletedWorkout(
         false,
       );

       setEditingPlan(false);

       setWorkoutStarted(true);
     } catch (error) {
       console.error(error);
 
       setMessage(
         "There was a problem loading the planned workout.",
       );
     } finally {
       setLoadingWorkout(false);
     }
   }
 
   /*
    * ==========================================================
    * LOAD COMPLETED WORKOUT FOR EDITING
    * ==========================================================
    */
 
   async function editCompletedWorkout(
     workout: HistoryWorkout,
   ) {
     setLoadingWorkout(true);
     setMessage("");
 
     try {
       const loadedPrescriptionRows =
         (await db.workoutPrescriptions
           .where("workoutSessionId")
           .equals(workout.sessionId)
           .toArray()) as any[];
 
       loadedPrescriptionRows.sort(
         (a, b) =>
           a.order -
           b.order,
       );
 
       const completedSets =
         (await db.completedSets
           .where("workoutId")
           .equals(workout.id)
           .toArray()) as any[];
 
       const exerciseIds =
         Array.from(
           new Set([
             ...loadedPrescriptionRows.map(
               (item) =>
                 item.exerciseId,
             ),
             ...completedSets.map(
               (item) =>
                 item.exerciseId,
             ),
           ]),
         );
 
       const exercises =
         (await db.exercises.bulkGet(
           exerciseIds,
         )) as Array<
           ExerciseDefinition |
             undefined
         >;
 
       const loadedPrescriptions:
         WorkoutExercise[] = [];
 
       const loadedActualSets:
         ActualWorkoutSet[] = [];
 
       for (
         const prescription of
           loadedPrescriptionRows
       ) {
         const exercise =
           exercises.find(
             (item) =>
               item?.id ===
               prescription.exerciseId,
           );
 
         loadedPrescriptions.push({
           exerciseId:
             prescription.exerciseId,
 
           name:
             exercise?.name ??
             "Unknown Exercise",
 
           previousWeight:
             prescription.previousWeight,
 
           previousReps:
             prescription.previousReps,
 
           previousSets:
             prescription.previousSets,
 
           previousRir:
             prescription.previousRir,
 
           targetWeight:
             prescription.targetWeight,
 
           targetReps:
             prescription.targetReps,
 
           targetSets:
             Math.max(
               1,
               Number(
                 prescription.targetSets ??
                   1,
               ),
             ),
 
           targetRir:
             prescription.targetRir,
 
           targetMinReps:
             prescription.targetMinReps ??
             exercise?.minReps ??
             prescription.targetReps,
 
           targetMaxReps:
             prescription.targetMaxReps ??
             exercise?.maxReps ??
             prescription.targetReps,
 
           order:
             prescription.order,
         });
       }
 
       /*
        * Restore actual sets exactly as recorded.
        */
 
       for (
         const set of
           completedSets
       ) {
         loadedActualSets.push({
           localId:
             crypto.randomUUID(),
 
           exerciseId:
             set.exerciseId,
 
           setNumber:
             set.setNumber,
 
           weight:
             Number(set.weight),
 
           reps:
             Number(set.reps),
 
           rir:
             Number(set.rir),
         });
       }
 
       /*
        * If an older completed workout does not have
        * prescription rows, construct prescriptions
        * from the completed sets so the history can
        * still be edited.
        */
 
       if (
         loadedPrescriptions.length ===
         0 &&
         loadedActualSets.length > 0
       ) {
         const groupedExerciseIds =
           Array.from(
             new Set(
               loadedActualSets.map(
                 (set) =>
                   set.exerciseId,
               ),
             ),
           );
 
         groupedExerciseIds.forEach(
           (
             exerciseId,
             index,
           ) => {
             const exercise =
               exercises.find(
                 (item) =>
                   item?.id ===
                   exerciseId,
               );
 
             const exerciseSets =
               loadedActualSets
                 .filter(
                   (set) =>
                     set.exerciseId ===
                     exerciseId,
                 )
                 .sort(
                   (a, b) =>
                     a.setNumber -
                     b.setNumber,
                 );
 
             const firstSet =
               exerciseSets[0];
 
             loadedPrescriptions.push({
               exerciseId,
 
               name:
                 exercise?.name ??
                 "Unknown Exercise",
 
               previousWeight:
                 firstSet?.weight,
 
               previousReps:
                 firstSet?.reps,
 
               previousSets:
                 exerciseSets.length,
 
               previousRir:
                 firstSet?.rir,
 
               targetWeight:
                 firstSet?.weight,
 
               targetReps:
                 firstSet?.reps,
 
               targetSets:
                 exerciseSets.length,
 
               targetRir:
                 firstSet?.rir ?? 2,
 
               targetMinReps:
                 exercise?.minReps ??
                 firstSet?.reps,
 
               targetMaxReps:
                 exercise?.maxReps ??
                 firstSet?.reps,
 
               order:
                 index,
             });
           },
         );
       }
 
       const selectedWeek =
         microcycles.find(
           (microcycle) =>
             microcycle.id ===
             workout.microcycleId,
         );
 
       setSelectedWeekNumber(
         selectedWeek?.weekNumber ??
           null,
       );
 
       setSelectedDayNumber(
         workout.microcycleDayNumber ??
           null,
       );
 
       setSessionId(
         workout.sessionId,
       );
 
       setCompletedWorkoutId(
         workout.id,
       );
 
       setMicrocycleId(
         workout.microcycleId ??
           null,
       );
 
       setMicrocycleDayNumber(
         workout.microcycleDayNumber ??
           null,
       );
 
       setEnergy(
         workout.energy,
       );
 
       setFatigue(
         workout.fatigue,
       );
 
       setPrescriptions(
         loadedPrescriptions,
       );
 
       setActualSets(
         loadedActualSets,
       );
 
       setEditingCompletedWorkout(
         true,
       );

       setEditingPlan(false);

       setWorkoutStarted(true);
     } catch (error) {
       console.error(error);
 
       setMessage(
         "There was a problem loading the completed workout.",
       );
     } finally {
       setLoadingWorkout(false);
     }
   }
 
   /*
    * ==========================================================
    * UPDATE PRESCRIPTION
    * ==========================================================
    */
 
   function updatePrescription(
     index: number,
     changes: Partial<WorkoutExercise>,
   ) {
     setPrescriptions(
       (current) =>
         current.map(
           (
             exercise,
             exerciseIndex,
           ) => {
             if (
               exerciseIndex !==
               index
             ) {
               return exercise;
             }
 
             const updated = {
               ...exercise,
               ...changes,
             };
 
             if (
               changes.targetSets !==
                 undefined &&
               changes.targetSets !==
                 exercise.targetSets
             ) {
               const desiredSets =
                 Math.max(
                   1,
                   Math.round(
                     Number(
                       changes.targetSets,
                     ),
                   ),
                 );
 
               setActualSets(
                 (currentSets) => {
                   const exerciseSets =
                     currentSets
                       .filter(
                         (set) =>
                           set.exerciseId ===
                           exercise.exerciseId,
                       )
                       .sort(
                         (a, b) =>
                           a.setNumber -
                           b.setNumber,
                       );
 
                   const otherSets =
                     currentSets.filter(
                       (set) =>
                         set.exerciseId !==
                         exercise.exerciseId,
                     );
 
                   const adjustedSets =
                     Array.from(
                       {
                         length:
                           desiredSets,
                       },
                       (
                         _,
                         setIndex,
                       ) => {
                         const existing =
                           exerciseSets[
                             setIndex
                           ];
 
                         return (
                           existing ?? {
                             localId:
                               crypto.randomUUID(),
 
                             exerciseId:
                               exercise.exerciseId,
 
                             setNumber:
                               setIndex + 1,
 
                             weight:
                               updated.targetWeight ??
                               0,
 
                             reps:
                               updated.targetReps ??
                               updated.targetMinReps ??
                               0,
 
                             rir:
                               updated.targetRir ??
                               2,
                           }
                         );
                       },
                     );
 
                   return [
                     ...otherSets,
                     ...adjustedSets,
                   ];
                 },
               );
             }
 
             return updated;
           },
         ),
     );
   }
 
   /*
    * ==========================================================
    * SAVE PRESCRIPTION
    * ==========================================================
    *
    * Accept the updated prescription directly rather than
    * relying on a stale onBlur closure.
    */
 
   async function savePrescription(
     prescription: WorkoutExercise,
   ) {
     if (!sessionId) {
       return;
     }
 
     try {
       const saved =
         await db.workoutPrescriptions
           .where("workoutSessionId")
           .equals(sessionId)
           .toArray();
 
       const matching =
         saved.find(
           (item) =>
             item.exerciseId ===
             prescription.exerciseId,
         );
 
       if (!matching?.id) {
         return;
       }
 
       await db.workoutPrescriptions.update(
         matching.id,
         {
           targetWeight:
             prescription.targetWeight,
 
           targetReps:
             prescription.targetReps,
 
           targetSets:
             prescription.targetSets,
 
           targetRir:
             prescription.targetRir,
 
           targetMinReps:
             prescription.targetMinReps,
 
           targetMaxReps:
             prescription.targetMaxReps,
 
           updatedAt:
             Date.now(),
         } as any,
       );
     } catch (error) {
       console.error(error);
 
       setMessage(
         "There was a problem saving the prescription.",
       );
     }
   }
 
   /*
    * ==========================================================
    * PROPAGATE PLAN EDIT TO MICROCYCLE
    * ==========================================================
    *
    * `savePrescription` above keeps the session-scoped
    * `workoutPrescriptions` row in sync so History can later
    * reconstruct exactly what was prescribed for that specific
    * completed workout.
    *
    * That row is intentionally NOT the authoritative plan.
    * `Microcycle.days[].exercises[]` is — it's what the Workouts
    * tab edits, what next week's generation reads, and what
    * volume calculations are based on. Without this function,
    * an autoregulation edit made on Today only ever lived in
    * the throwaway session row and never actually changed the
    * program.
    *
    * This only ever adjusts the *live* plan, so it intentionally
    * does nothing while editing a completed/historical workout
    * (`editingCompletedWorkout`) — correcting history should not
    * silently rewrite the current program.
    */
 
   async function propagatePlanEditToMicrocycle(
     prescription: WorkoutExercise,
   ) {
     if (
       editingCompletedWorkout ||
       !microcycleId ||
       microcycleDayNumber === null
     ) {
       return;
     }
 
     try {
       const microcycle =
         await db.microcycles.get(
           microcycleId,
         );
 
       if (!microcycle) {
         return;
       }
 
       let changed = false;
 
       const updatedDays = (
         microcycle.days ?? []
       ).map((day) => {
         if (
           day.dayNumber !==
           microcycleDayNumber
         ) {
           return day;
         }
 
         return {
           ...day,
           exercises: day.exercises.map(
             (exercise) => {
               if (
                 exercise.exerciseId !==
                 prescription.exerciseId
               ) {
                 return exercise;
               }
 
               changed = true;
 
               /*
                * Capture the original programmed values the
                * first time this exercise is ever adjusted, so
                * Programmed vs. Adjusted stays distinguishable
                * (Part 9). Legacy rows without a snapshot yet
                * get one now, seeded from the values as they
                * stood immediately before this edit.
                */
               const programmedSets =
                 (exercise as any)
                   .programmedSets ??
                 exercise.plannedSets;
 
               const programmedRir =
                 (exercise as any)
                   .programmedRir ??
                 exercise.plannedRir;
 
               const programmedWeight =
                 (exercise as any)
                   .programmedWeight ??
                 exercise.plannedWeight;
 
               const programmedReps =
                 (exercise as any)
                   .programmedReps ??
                 exercise.plannedReps;
 
               return {
                 ...exercise,
                 plannedSets: Math.max(
                   1,
                   Math.round(
                     Number(
                       prescription.targetSets ??
                         exercise.plannedSets,
                     ),
                   ),
                 ),
                 plannedRir:
                   prescription.targetRir ??
                   exercise.plannedRir,
                 plannedWeight:
                   prescription.targetWeight,
                 plannedReps:
                   prescription.targetReps,
                 minReps:
                   prescription.targetMinReps ??
                   (exercise as any).minReps,
                 maxReps:
                   prescription.targetMaxReps ??
                   (exercise as any).maxReps,
                 programmedSets,
                 programmedRir,
                 programmedWeight,
                 programmedReps,
               } as any;
             },
           ),
         };
       });
 
       if (!changed) {
         return;
       }
 
       await db.microcycles.update(
         microcycleId,
         {
           days: updatedDays as any,
           updatedAt: Date.now(),
         },
       );
 
       /*
        * Keep local Today state (badges, snapshot, volume
        * totals) in sync without a full reload.
        */
       setMicrocycles((current) =>
         current.map((item) =>
           item.id === microcycleId
             ? {
                 ...item,
                 days: updatedDays as any,
                 updatedAt: Date.now(),
               }
             : item,
         ),
       );
     } catch (error) {
       console.error(
         "Failed to propagate plan edit to microcycle:",
         error,
       );
 
       setMessage(
         "The prescription was saved for this workout, but the underlying program could not be updated.",
       );
     }
   }
 
   /*
    * ==========================================================
    * UPDATE ACTUAL SET
    * ==========================================================
    */
 
   function updateActualSet(
     localId: string,
     changes: Partial<ActualWorkoutSet>,
   ) {
     setActualSets(
       (current) =>
         current.map(
           (set) =>
             set.localId ===
             localId
               ? {
                   ...set,
                   ...changes,
                 }
               : set,
         ),
     );
   }
 
   /*
    * ==========================================================
    * SAVE COMPLETED WORKOUT
    * ==========================================================
    */
 
   async function completeWorkout() {
     if (!sessionId) {
       return;
     }
 
     if (
       energy === null ||
       fatigue === null
     ) {
       alert(
         "Enter today's Energy and Fatigue ratings first.",
       );
 
       return;
     }
 
     /*
      * Validate every prescription.
      */
 
     for (
       const prescription of
         prescriptions
     ) {
       const setsForExercise =
         actualSets
           .filter(
             (set) =>
               set.exerciseId ===
               prescription.exerciseId,
           )
           .sort(
             (a, b) =>
               a.setNumber -
               b.setNumber,
           );
 
       const requiredSets =
         Math.max(
           1,
           Number(
             prescription.targetSets ??
               1,
           ),
         );
 
       if (
         setsForExercise.length !==
         requiredSets
       ) {
         alert(
           `${prescription.name} must have ${requiredSets} recorded set${
             requiredSets === 1
               ? ""
               : "s"
           }.`,
         );
 
         return;
       }
 
       for (
         const set of
           setsForExercise
       ) {
         if (
           !Number.isFinite(
             set.weight,
           ) ||
           !Number.isFinite(
             set.reps,
           ) ||
           !Number.isFinite(
             set.rir,
           )
         ) {
           alert(
             `Enter valid Weight, Reps and RIR for every set of ${prescription.name}.`,
           );
 
           return;
         }
 
         if (
           set.reps < 0 ||
           set.rir < 0 ||
           set.weight < 0
         ) {
           alert(
             "Weight, Reps and RIR cannot be negative.",
           );
 
           return;
         }
       }
     }
 
     try {
       setSaving(true);
       setMessage("");
 
       let workoutId =
         completedWorkoutId;
 
       /*
        * --------------------------------------------------------
        * CREATE NEW WORKOUT
        * --------------------------------------------------------
        */
 
       if (!workoutId) {
         workoutId =
           await db.completedWorkouts.add({
             sessionId,
 
             microcycleId:
               microcycleId ??
               undefined,
 
             microcycleDayNumber:
               microcycleDayNumber ??
               undefined,
 
             date:
               new Date().toISOString(),
 
             energy,
 
             fatigue,
           });
       } else {
         /*
          * ------------------------------------------------------
          * UPDATE EXISTING WORKOUT
          * ------------------------------------------------------
          */
 
         await db.completedWorkouts.update(
           workoutId,
           {
             energy,
             fatigue,
           },
         );
       }
 
       /*
        * --------------------------------------------------------
        * REPLACE COMPLETED SETS
        * --------------------------------------------------------
        *
        * This guarantees that editing a completed workout
        * cannot leave stale sets in History.
        */
 
       await db.completedSets
         .where("workoutId")
         .equals(workoutId)
         .delete();
 
       const completedSetRows =
         prescriptions.flatMap(
           (prescription) =>
             actualSets
               .filter(
                 (set) =>
                   set.exerciseId ===
                   prescription.exerciseId,
               )
               .sort(
                 (a, b) =>
                   a.setNumber -
                   b.setNumber,
               )
               .map(
                 (actualSet) => ({
                   workoutId,
 
                   exerciseId:
                     actualSet.exerciseId,
 
                   setNumber:
                     actualSet.setNumber,
 
                   weight:
                     actualSet.weight,
 
                   reps:
                     actualSet.reps,
 
                   rir:
                     actualSet.rir,
                 }),
               ),
         );
 
       if (
         completedSetRows.length >
         0
       ) {
         await db.completedSets.bulkAdd(
           completedSetRows,
         );
       }
 
       /*
        * Refresh completed workout list.
        */
 
       const refreshedCompleted =
         (await db.completedWorkouts
           .toArray()) as HistoryWorkout[];
 
       setCompletedWorkouts(
         refreshedCompleted,
       );
 
       const wasEditing =
         editingCompletedWorkout;
 
       /*
        * Close active workout.
        */
 
       setWorkoutStarted(false);
       setEditingCompletedWorkout(
         false,
       );

       setEditingPlan(false);

       setCompletedWorkoutId(
         null,
       );
 
       setSessionId(null);
 
       setMicrocycleId(null);
 
       setMicrocycleDayNumber(
         null,
       );
 
       setPrescriptions([]);
 
       setActualSets([]);
 
       /*
        * Recalculate the current Today selection.
        *
        * This means finishing Today's workout automatically
        * advances Today to the next incomplete training day.
        */
 
       const nextIncomplete =
         findFirstIncompleteDayFromData(
           microcycles,
           refreshedCompleted,
         );
 
       if (nextIncomplete) {
         setSelectedWeekNumber(
           nextIncomplete.microcycle
             .weekNumber,
         );
 
         setSelectedDayNumber(
           nextIncomplete.day
             .dayNumber,
         );
       }
 
       setMessage(
         wasEditing
           ? "Workout changes saved."
           : "Workout saved. Your actual set-by-set performance is now recorded.",
       );
     } catch (error) {
       console.error(error);
 
       setMessage(
         "There was a problem saving the workout.",
       );
     } finally {
       setSaving(false);
     }
   }
 
   /*
    * ==========================================================
    * FIND FIRST INCOMPLETE DAY FROM PROVIDED DATA
    * ==========================================================
    *
    * Used immediately after saving so we don't have to wait
    * for React state to update before determining the next day.
    */
 
   function findFirstIncompleteDayFromData(
     sourceMicrocycles: Microcycle[],
     sourceCompletedWorkouts: HistoryWorkout[],
   ): TodayDayOption | null {
     for (
       const microcycle of
         sourceMicrocycles
     ) {
       const days =
         [
           ...(microcycle.days ??
             []),
         ].sort(
           (a, b) =>
             a.dayNumber -
             b.dayNumber,
         );
 
       for (
         const day of days
       ) {
         if (day.isRestDay) {
           continue;
         }
 
         const completed =
           sourceCompletedWorkouts.find(
             (workout) =>
               workout.microcycleId ===
                 microcycle.id &&
               workout.microcycleDayNumber ===
                 day.dayNumber,
           );
 
         if (!completed) {
           return {
             microcycle,
             day,
             status: "Today",
           };
         }
       }
     }
 
     return null;
   }
 
   /*
    * ==========================================================
    * MICROCYCLE COMPLETION / NEXT-WEEK FINALIZE FLOW
    * ==========================================================
    *
    * A week is "complete" once every non-rest day has a matching
    * CompletedWorkout. When that's true for the active week and
    * next week hasn't been reviewed yet, Today offers a
    * "Finalize Next Week" flow: a short post-week survey, then a
    * suggested next week (carried forward + specialization-only
    * volume suggestion + already-configured load/rep progression
    * where last week's RIR supports it), which the user can
    * adjust before confirming.
    */

   function isMicrocycleComplete(
     microcycle: Microcycle,
   ): boolean {
     const trainingDays = (
       microcycle.days ?? []
     ).filter(
       (day) => !day.isRestDay,
     );

     if (trainingDays.length === 0) {
       return false;
     }

     return trainingDays.every((day) =>
       completedWorkouts.some(
         (workout) =>
           workout.microcycleId ===
             microcycle.id &&
           workout.microcycleDayNumber ===
             day.dayNumber,
       ),
     );
   }

   const activeMicrocycleForFinalize =
     microcycles.find(
       (item) => item.active,
     ) ?? null;

   const nextWeekMicrocycle =
     activeMicrocycleForFinalize
       ? (microcycles.find(
           (item) =>
             item.weekNumber ===
             activeMicrocycleForFinalize.weekNumber +
               1,
         ) ?? null)
       : null;

   const canFinalizeNextWeek = Boolean(
     activeMicrocycleForFinalize &&
       isMicrocycleComplete(
         activeMicrocycleForFinalize,
       ) &&
       nextWeekMicrocycle &&
       !nextWeekMicrocycle.autoregulationFinalizedAt,
   );

   function startFinalizeFlow() {
     setPostWeekSurveyDraft({});
     setNextWeekSuggestion(null);
     setFinalizeMessage("");
     setFinalizeStep("survey");
   }

   function cancelFinalizeFlow() {
     setFinalizeStep(null);
     setPostWeekSurveyDraft({});
     setNextWeekSuggestion(null);
     setFinalizeMessage("");
   }

   async function submitSurveyAndGenerateSuggestion() {
     if (
       !activeMicrocycleForFinalize ||
       !mesocycle
     ) {
       return;
     }

     const {
       overallRecovery,
       jointDiscomfort,
       motivation,
     } = postWeekSurveyDraft;

     if (
       overallRecovery === undefined ||
       jointDiscomfort === undefined ||
       motivation === undefined
     ) {
       setFinalizeMessage(
         "Answer all three questions to continue.",
       );

       return;
     }

     try {
       const weekWorkouts =
         completedWorkouts.filter(
           (workout) =>
             workout.microcycleId ===
             activeMicrocycleForFinalize.id,
         );

       const workoutIds = weekWorkouts
         .map((workout) => workout.id)
         .filter(
           (id): id is number =>
             typeof id === "number",
         );

       const weekCompletedSets =
         workoutIds.length > 0
           ? ((await db.completedSets
               .where("workoutId")
               .anyOf(workoutIds)
               .toArray()) as CompletedSet[])
           : [];

       const suggestion =
         generateNextWeekSuggestion({
           previousWeekDays:
             activeMicrocycleForFinalize.days ??
             [],
           previousWeekCompletedWorkouts:
             weekWorkouts,
           completedSets:
             weekCompletedSets,
           specializationMuscles:
             mesocycle.specializationMuscles ??
             [],
           baseVolumeByMuscle:
             mesocycle.plannedVolume ??
             {},
           exerciseLibrary:
             exerciseLibrary,
           postWeekSurvey: {
             overallRecovery,
             jointDiscomfort,
             motivation,
           },
         });

       setNextWeekSuggestion(
         suggestion,
       );

       setFinalizeMessage("");
       setFinalizeStep("review");
     } catch (error) {
       console.error(error);

       setFinalizeMessage(
         "There was a problem generating next week's suggestion.",
       );
     }
   }

   function adjustSuggestedSets(
     dayNumber: number,
     exerciseId: number,
     delta: number,
   ) {
     setNextWeekSuggestion(
       (current) => {
         if (!current) {
           return current;
         }

         return {
           ...current,
           days: current.days.map(
             (day) => {
               if (
                 day.dayNumber !==
                 dayNumber
               ) {
                 return day;
               }

               return {
                 ...day,
                 exercises:
                   day.exercises.map(
                     (exercise) => {
                       if (
                         exercise.exerciseId !==
                         exerciseId
                       ) {
                         return exercise;
                       }

                       const next =
                         Math.max(
                           1,
                           (Number(
                             exercise.plannedSets,
                           ) || 0) +
                             delta,
                         );

                       return {
                         ...exercise,
                         plannedSets:
                           next,
                       };
                     },
                   ),
               };
             },
           ),
         };
       },
     );
   }

   async function confirmFinalizeNextWeek() {
     if (
       !nextWeekSuggestion ||
       !nextWeekMicrocycle?.id ||
       !activeMicrocycleForFinalize?.id ||
       !mesocycle
     ) {
       return;
     }

     const allMuscles = MUSCLES.map(
       (muscle) => muscle.id,
     );

     const warnings =
       evaluateGuardrails(
         activeMicrocycleForFinalize.days ??
           [],
         nextWeekSuggestion.days,
         mesocycle.specializationMuscles ??
           [],
         allMuscles,
         exerciseLibrary,
       );

     const seenWarningTypes =
       new Set<string>();

     for (const warning of warnings) {
       if (
         seenWarningTypes.has(
           warning.type,
         )
       ) {
         continue;
       }

       seenWarningTypes.add(
         warning.type,
       );

       const confirmed = window.confirm(
         warning.message,
       );

       if (!confirmed) {
         return;
       }
     }

     try {
       const { overallRecovery, jointDiscomfort, motivation } =
         postWeekSurveyDraft;

       await db.microcycles.update(
         nextWeekMicrocycle.id,
         {
           days: nextWeekSuggestion.days as any,
           autoregulationFinalizedAt:
             Date.now(),
           updatedAt: Date.now(),
         },
       );

       await db.microcycles.update(
         activeMicrocycleForFinalize.id,
         {
           postWeekSurvey:
             overallRecovery !== undefined &&
             jointDiscomfort !== undefined &&
             motivation !== undefined
               ? {
                   overallRecovery,
                   jointDiscomfort,
                   motivation,
                   submittedAt:
                     Date.now(),
                 }
               : undefined,
           updatedAt: Date.now(),
         },
       );

       setMicrocycles((current) =>
         current.map((item) => {
           if (
             item.id ===
             nextWeekMicrocycle.id
           ) {
             return {
               ...item,
               days: nextWeekSuggestion.days,
               autoregulationFinalizedAt:
                 Date.now(),
             };
           }

           if (
             item.id ===
             activeMicrocycleForFinalize.id &&
             overallRecovery !== undefined &&
             jointDiscomfort !== undefined &&
             motivation !== undefined
           ) {
             return {
               ...item,
               postWeekSurvey: {
                 overallRecovery,
                 jointDiscomfort,
                 motivation,
                 submittedAt:
                   Date.now(),
               },
             };
           }

           return item;
         }),
       );

       cancelFinalizeFlow();
     } catch (error) {
       console.error(error);

       setFinalizeMessage(
         "There was a problem saving next week's plan.",
       );
     }
   }

   /*
    * ==========================================================
    * CANCEL WORKOUT / EDIT
    * ==========================================================
    */
 
   function cancelWorkout() {
     setWorkoutStarted(false);
     setEditingCompletedWorkout(
       false,
     );

     setEditingPlan(false);

     setCompletedWorkoutId(
       null,
     );
 
     setSessionId(null);
 
     setPrescriptions([]);
 
     setActualSets([]);
 
     setMicrocycleId(null);
 
     setMicrocycleDayNumber(
       null,
     );
 
     /*
      * Keep the selected week/day.
      */
 
     setMessage("");
   }
 
   /*
    * ==========================================================
    * FORMAT STATUS
    * ==========================================================
    */
 
   function statusLabel(
     status: TodayDayStatus,
   ) {
     if (status === "Today") {
       return "TODAY";
     }
 
     if (status === "Completed") {
       return "COMPLETED";
     }
 
     if (status === "Rest") {
       return "REST";
     }
 
     return "PLANNED";
   }
 
   /*
    * ==========================================================
    * ACTIVE WORKOUT
    * ==========================================================
    */
 
   if (workoutStarted) {
     return (
       <>
         <div className="eyebrow">
           {editingCompletedWorkout
             ? "EDITING HISTORY"
             : "TODAY'S READINESS"}
         </div>
 
         <div className="hero-card">
           <button
             type="button"
             onClick={
               cancelWorkout
             }
             style={{
               border: "none",
               background:
                 "transparent",
               color:
                 "#8d8d96",
               padding: 0,
               marginBottom:
                 "12px",
               cursor:
                 "pointer",
               fontSize:
                 "13px",
               fontWeight:
                 700,
             }}
           >
             ← Back to Day Selection
           </button>
 
           <h2>
             {editingCompletedWorkout
               ? "Edit Completed Workout"
               : "Today's Workout"}
           </h2>
 
           <p>
             Week{" "}
             {selectedWeekNumber ??
               "—"}{" "}
             ·{" "}
             {selectedDay?.name ||
               (selectedDayNumber
                 ? `Day ${selectedDayNumber}`
                 : "—")}
           </p>
 
           <div className="readiness-grid">
             <ReadinessButton
               label="Energy"
               value={
                 energy
               }
               onChange={
                 setEnergy
               }
             />
 
             <ReadinessButton
               label="Fatigue"
               value={
                 fatigue
               }
               onChange={
                 setFatigue
               }
             />
           </div>
         </div>
 
         <div className="section">
           <div className="section-heading">
             <h3>
               Today's Rules
             </h3>
           </div>
 
           <div className="empty-card">
             <strong>
               Readiness-based progression
             </strong>
 
             <p>
               Poor readiness:
               maintain previous
               weight/reps and
               don't force
               progression.
             </p>
 
             <p>
               Moderate
               readiness: make a
               small increase in
               either weight or
               reps while
               maintaining
               approximately the
               previous RIR.
             </p>
 
             <p>
               Excellent
               readiness: a small
               increase in both
               weight and reps is
               acceptable when
               realistic. RIR may
               decrease slightly.
             </p>
 
             <p>
               Specialization
               volume normally
               increases 1–2
               effective sets per
               week when recovery
               and performance
               support it.
             </p>
 
             <p>
               Poor recovery
               means volume
               progression should
               not be forced.
             </p>
 
             <p>
               During a pullback,
               the priority muscle
               returns to base
               volume and
               non-priority muscles
               receive one fewer
               set.
             </p>
           </div>
         </div>
 
         <div className="section">
           <div className="section-heading">
             <h3>
               Planned
             </h3>

             <span>
               {
                 prescriptions.length
               }
             </span>
           </div>

           {prescriptions.length ===
           0 ? (
             <div className="empty-card">
               <strong>
                 No exercises
                 scheduled
               </strong>

               <p>
                 No exercises are
                 currently programmed
                 for this training
                 day.
               </p>
             </div>
           ) : (
             <>
               {/* ============================================
                   COMPACT PLANNED SUMMARY
                   ============================================
                   A snapshot of what's programmed, not another
                   entry interface. Kept low-height and
                   text-forward so the first thing the user
                   interacts with below is the actual first
                   exercise, not a second copy of it. */}

               <div
                 className="empty-card"
                 style={{
                   padding:
                     "13px 14px",
                 }}
               >
                 <div
                   style={{
                     fontSize:
                       "11px",
                     fontWeight:
                       800,
                     letterSpacing:
                       "0.06em",
                     opacity:
                       0.6,
                     marginBottom:
                       "10px",
                   }}
                 >
                   {selectedDay?.name ||
                     (selectedDayNumber
                       ? `Day ${selectedDayNumber}`
                       : "TODAY'S PLAN")}
                 </div>

                 <div
                   style={{
                     fontSize:
                       "12px",
                     lineHeight:
                       1.6,
                     opacity:
                       0.85,
                   }}
                 >
                   {prescriptions.map(
                     (
                       prescription,
                       index,
                     ) => (
                       <div
                         key={`plan-line-${prescription.exerciseId}-${index}`}
                       >
                         <strong
                           style={{
                             color:
                               "#f5f5f5",
                             fontWeight: 700,
                           }}
                         >
                           {
                             prescription.name
                           }
                         </strong>
                         {" — "}
                         {
                           prescription.targetSets
                         }{" "}
                         sets ×{" "}
                         {prescription.targetMinReps ??
                           prescription.targetReps ??
                           "—"}
                         –
                         {prescription.targetMaxReps ??
                           prescription.targetReps ??
                           "—"}{" "}
                         reps @{" "}
                         {
                           prescription.targetRir
                         }{" "}
                         RIR
                         {prescription.targetWeight
                           ? ` · ${prescription.targetWeight} lb`
                           : ""}
                       </div>
                     ),
                   )}
                 </div>

                 <div
                   style={{
                     marginTop:
                       "10px",
                     fontSize:
                       "11px",
                     fontWeight:
                       700,
                     opacity:
                       0.6,
                   }}
                 >
                   Total planned:{" "}
                   {prescriptions.reduce(
                     (
                       total,
                       item,
                     ) =>
                       total +
                       (Number(
                         item.targetSets,
                       ) || 0),
                     0,
                   )}{" "}
                   sets
                 </div>
               </div>

               <button
                 type="button"
                 onClick={() =>
                   setEditingPlan(
                     (current) =>
                       !current,
                   )
                 }
                 style={{
                   marginTop:
                     "10px",
                   width:
                     "100%",
                   border:
                     "1px solid #303037",
                   borderRadius:
                     "10px",
                   background:
                     editingPlan
                       ? "#25252b"
                       : "#151519",
                   color:
                     "#f5f5f5",
                   padding:
                     "11px",
                   cursor:
                     "pointer",
                   fontSize:
                     "13px",
                   fontWeight:
                     800,
                 }}
               >
                 {editingPlan
                   ? "Done Editing Plan"
                   : "Edit Planned Workout"}
               </button>

               {/* ============================================
                   PLAN EDITOR
                   ============================================
                   Reuses the existing ExercisePrescriptionCard
                   editor. Autoregulating today's plan needs to
                   change the authoritative program, not just
                   this screen, so every edit is written both to
                   this session's record (for History) and to
                   the underlying Microcycle (Part 3). */}

               {editingPlan && (
                 <div
                   style={{
                     marginTop:
                       "12px",
                   }}
                 >
                   {prescriptions.map(
                     (
                       prescription,
                       index,
                     ) => (
                       <ExercisePrescriptionCard
                         key={`${prescription.exerciseId}-${index}`}
                         prescription={
                           prescription
                         }
                         onChange={(
                           changes,
                         ) =>
                           updatePrescription(
                             index,
                             changes,
                           )
                         }
                         onBlur={() => {
                           /*
                            * Save the latest state for this
                            * prescription rather than the stale
                            * object captured before the edit.
                            */
                           setPrescriptions(
                             (current) => {
                               const latest =
                                 current[
                                   index
                                 ];

                               if (
                                 latest
                               ) {
                                 void savePrescription(
                                   latest,
                                 );

                                 void propagatePlanEditToMicrocycle(
                                   latest,
                                 );
                               }

                               return current;
                             },
                           );
                         }}
                       />
                     ),
                   )}
                 </div>
               )}
             </>
           )}
         </div>
 
         <div className="section">
           <div className="section-heading">
             <h3>
               Actual Performance
             </h3>
 
             <span>
               {
                 actualSets.length
               }{" "}
               sets
             </span>
           </div>
 
           {prescriptions.map(
             (prescription) => {
               const sets =
                 actualSets
                   .filter(
                     (set) =>
                       set.exerciseId ===
                       prescription.exerciseId,
                   )
                   .sort(
                     (a, b) =>
                       a.setNumber -
                       b.setNumber,
                   );
 
               return (
                 <div
                   key={`actual-${prescription.exerciseId}`}
                   className="hero-card"
                   style={{
                     marginBottom:
                       "14px",
                   }}
                 >
                   <div className="eyebrow">
                     ACTUAL
                   </div>
 
                   <h3
                     style={{
                       marginTop:
                         "5px",
                       marginBottom:
                         "6px",
                     }}
                   >
                     {
                       prescription.name
                     }
                   </h3>
 
                   <div
                     style={{
                       fontSize:
                         "12px",
                       opacity:
                         0.65,
                       marginBottom:
                         "14px",
                     }}
                   >
                     Planned:{" "}
                     {
                       prescription
                         .targetWeight ??
                       "—"
                     }{" "}
                     lb ×{" "}
                     {
                       prescription
                         .targetSets
                     }{" "}
                     sets ×{" "}
                     {
                       prescription
                         .targetMinReps ??
                       prescription
                         .targetReps ??
                       "—"
                     }
                     –
                     {
                       prescription
                         .targetMaxReps ??
                       prescription
                         .targetReps ??
                       "—"
                     }{" "}
                     reps @{" "}
                     {
                       prescription
                         .targetRir
                     }{" "}
                     RIR
                   </div>
 
                   {sets.map(
                     (set) => (
                       <ActualSetCard
                         key={
                           set.localId
                         }
                         set={set}
                         onChange={(
                           changes,
                         ) =>
                           updateActualSet(
                             set.localId,
                             changes,
                           )
                         }
                       />
                     ),
                   )}
                 </div>
               );
             },
           )}
 
           {prescriptions.length >
             0 && (
             <button
               type="button"
               className="primary-button"
               onClick={
                 completeWorkout
               }
               disabled={
                 saving
               }
             >
               {saving
                 ? "Saving..."
                 : editingCompletedWorkout
                 ? "Save Workout Changes"
                 : "Complete Workout"}
             </button>
           )}
 
           {message && (
             <div
               className="empty-card"
               style={{
                 marginTop:
                   "12px",
               }}
             >
               {message}
             </div>
           )}
         </div>
       </>
     );
   }
 
   if (finalizeStep === "survey") {
     return (
       <>
         <div className="eyebrow">
           MICROCYCLE COMPLETE
         </div>

         <div className="hero-card">
           <h2>
             How did this week go?
           </h2>

           <p>
             A few quick questions before
             next week is suggested. This
             only covers the week you just
             finished.
           </p>

           <div className="readiness-grid">
             <ReadinessButton
               label="Overall Recovery"
               value={
                 postWeekSurveyDraft.overallRecovery ??
                 null
               }
               onChange={(value) =>
                 setPostWeekSurveyDraft(
                   (current) => ({
                     ...current,
                     overallRecovery:
                       value,
                   }),
                 )
               }
             />

             <ReadinessButton
               label="Joint / Connective Discomfort"
               value={
                 postWeekSurveyDraft.jointDiscomfort ??
                 null
               }
               onChange={(value) =>
                 setPostWeekSurveyDraft(
                   (current) => ({
                     ...current,
                     jointDiscomfort:
                       value,
                   }),
                 )
               }
             />

             <ReadinessButton
               label="Motivation For More Volume"
               value={
                 postWeekSurveyDraft.motivation ??
                 null
               }
               onChange={(value) =>
                 setPostWeekSurveyDraft(
                   (current) => ({
                     ...current,
                     motivation: value,
                   }),
                 )
               }
             />
           </div>

           {finalizeMessage && (
             <div
               style={{
                 marginTop: "12px",
                 fontSize: "12px",
                 color: "#ff8080",
               }}
             >
               {finalizeMessage}
             </div>
           )}

           <div
             style={{
               marginTop: "16px",
               display: "flex",
               gap: "10px",
             }}
           >
             <button
               type="button"
               onClick={
                 cancelFinalizeFlow
               }
               style={{
                 flex: 1,
                 border:
                   "1px solid #303037",
                 borderRadius: "10px",
                 background:
                   "transparent",
                 color: "#f5f5f5",
                 padding: "11px",
                 cursor: "pointer",
                 fontSize: "13px",
                 fontWeight: 700,
               }}
             >
               Cancel
             </button>

             <button
               type="button"
               onClick={
                 submitSurveyAndGenerateSuggestion
               }
               style={{
                 flex: 2,
                 border: "none",
                 borderRadius: "10px",
                 background:
                   "#f5f5f5",
                 color: "#111",
                 padding: "11px",
                 cursor: "pointer",
                 fontSize: "13px",
                 fontWeight: 800,
               }}
             >
               Continue
             </button>
           </div>
         </div>
       </>
     );
   }

   if (
     finalizeStep === "review" &&
     nextWeekSuggestion
   ) {
     const bandLabel: Record<
       string,
       string
     > = {
       excellent:
         "Excellent readiness — specialized volume increased",
       moderate:
         "Moderate readiness — small specialized increase",
       hold: "Readiness holding — volume maintained",
       pullback:
         "Pullback — specialized volume trimmed toward base",
     };

     return (
       <>
         <div className="eyebrow">
           REVIEW NEXT WEEK
         </div>

         <div className="hero-card">
           <h2>
             Next Week — Suggested Plan
           </h2>

           <p>
             {bandLabel[
               nextWeekSuggestion
                 .readinessBand
             ] ?? ""}
           </p>

           {nextWeekSuggestion
             .specializationChanges
             .length > 0 && (
             <div
               style={{
                 marginTop: "10px",
                 fontSize: "12px",
                 lineHeight: 1.6,
                 opacity: 0.85,
               }}
             >
               {nextWeekSuggestion.specializationChanges.map(
                 (change) => (
                   <div
                     key={change.muscle}
                   >
                     <strong
                       style={{
                         color:
                           "#f5f5f5",
                       }}
                     >
                       {MUSCLES.find(
                         (muscle) =>
                           muscle.id ===
                           change.muscle,
                       )?.name ??
                         change.muscle}
                     </strong>
                     {": "}
                     {change.delta > 0
                       ? `+${change.delta} sets`
                       : change.delta < 0
                         ? `${change.delta} sets`
                         : "no change"}
                   </div>
                 ),
               )}
             </div>
           )}
         </div>

         <div className="section">
           <div className="section-heading">
             <h3>
               Next Week By Day
             </h3>
           </div>

           {nextWeekSuggestion.days
             .filter(
               (day) => !day.isRestDay,
             )
             .sort(
               (a, b) =>
                 a.dayNumber -
                 b.dayNumber,
             )
             .map((day) => (
               <div
                 key={day.dayNumber}
                 className="empty-card"
                 style={{
                   marginBottom:
                     "10px",
                   padding:
                     "13px 14px",
                 }}
               >
                 <div
                   style={{
                     fontSize: "11px",
                     fontWeight: 800,
                     letterSpacing:
                       "0.06em",
                     opacity: 0.6,
                     marginBottom:
                       "10px",
                   }}
                 >
                   {day.name ||
                     `Day ${day.dayNumber}`}
                 </div>

                 {day.exercises
                   .slice()
                   .sort(
                     (a, b) =>
                       a.order - b.order,
                   )
                   .map((exercise) => {
                     const definition =
                       exerciseLibrary.get(
                         exercise.exerciseId,
                       );

                     const progression =
                       nextWeekSuggestion.progressionChanges.find(
                         (entry) =>
                           entry.dayNumber ===
                             day.dayNumber &&
                           entry.exerciseId ===
                             exercise.exerciseId,
                       );

                     return (
                       <div
                         key={
                           exercise.exerciseId
                         }
                         style={{
                           display:
                             "flex",
                           alignItems:
                             "center",
                           justifyContent:
                             "space-between",
                           fontSize:
                             "12px",
                           lineHeight: 1.6,
                           opacity: 0.85,
                           padding:
                             "4px 0",
                         }}
                       >
                         <span>
                           <strong
                             style={{
                               color:
                                 "#f5f5f5",
                               fontWeight: 700,
                             }}
                           >
                             {definition?.name ??
                               "Unknown Exercise"}
                           </strong>
                           {" — "}
                           {
                             exercise.plannedSets
                           }{" "}
                           sets
                           {progression?.applied
                             ? " · progressed"
                             : ""}
                         </span>

                         <span
                           style={{
                             display:
                               "flex",
                             gap: "6px",
                             alignItems:
                               "center",
                           }}
                         >
                           <button
                             type="button"
                             onClick={() =>
                               adjustSuggestedSets(
                                 day.dayNumber,
                                 exercise.exerciseId,
                                 -1,
                               )
                             }
                             style={{
                               width: "26px",
                               height: "26px",
                               border:
                                 "1px solid #303037",
                               borderRadius:
                                 "6px",
                               background:
                                 "transparent",
                               color:
                                 "#f5f5f5",
                               cursor:
                                 "pointer",
                             }}
                           >
                             −
                           </button>

                           <button
                             type="button"
                             onClick={() =>
                               adjustSuggestedSets(
                                 day.dayNumber,
                                 exercise.exerciseId,
                                 1,
                               )
                             }
                             style={{
                               width: "26px",
                               height: "26px",
                               border:
                                 "1px solid #303037",
                               borderRadius:
                                 "6px",
                               background:
                                 "transparent",
                               color:
                                 "#f5f5f5",
                               cursor:
                                 "pointer",
                             }}
                           >
                             +
                           </button>
                         </span>
                       </div>
                     );
                   })}
               </div>
             ))}
         </div>

         {finalizeMessage && (
           <div
             style={{
               fontSize: "12px",
               color: "#ff8080",
               marginBottom: "10px",
             }}
           >
             {finalizeMessage}
           </div>
         )}

         <div
           style={{
             display: "flex",
             gap: "10px",
           }}
         >
           <button
             type="button"
             onClick={cancelFinalizeFlow}
             style={{
               flex: 1,
               border:
                 "1px solid #303037",
               borderRadius: "10px",
               background: "transparent",
               color: "#f5f5f5",
               padding: "12px",
               cursor: "pointer",
               fontSize: "13px",
               fontWeight: 700,
             }}
           >
             Cancel
           </button>

           <button
             type="button"
             onClick={
               confirmFinalizeNextWeek
             }
             style={{
               flex: 2,
               border: "none",
               borderRadius: "10px",
               background: "#f5f5f5",
               color: "#111",
               padding: "12px",
               cursor: "pointer",
               fontSize: "13px",
               fontWeight: 800,
             }}
           >
             Confirm & Start Next Week
           </button>
         </div>
       </>
     );
   }

   /*
    * ==========================================================
    * TODAY — DAY SELECTOR
    * ==========================================================
    */
 
   const selectedDays =
     selectedMicrocycle
       ? [
           ...(selectedMicrocycle.days ??
             []),
         ].sort(
           (a, b) =>
             a.dayNumber -
             b.dayNumber,
         )
       : [];
 
   return (
     <>
       <div className="eyebrow">
         TRAINING SCHEDULE
       </div>
 
       <div className="hero-card">
         <h2>
           Today's Session
         </h2>
 
         <p>
           Choose any week and day in the
           active mesocycle. Completed
           workouts can also be recalled
           and edited.
         </p>

         {canFinalizeNextWeek && (
           <div
             className="empty-card"
             style={{
               marginTop: "14px",
               borderColor: "#4a4a55",
             }}
           >
             <strong>
               Microcycle Complete
             </strong>

             <p>
               Every training day in
               Week{" "}
               {
                 activeMicrocycleForFinalize?.weekNumber
               }{" "}
               is logged. Review a
               suggested Week{" "}
               {
                 nextWeekMicrocycle?.weekNumber
               }{" "}
               based on this week's
               performance.
             </p>

             <button
               type="button"
               onClick={
                 startFinalizeFlow
               }
               style={{
                 marginTop: "10px",
                 width: "100%",
                 border: "none",
                 borderRadius: "10px",
                 background: "#f5f5f5",
                 color: "#111",
                 padding: "11px",
                 cursor: "pointer",
                 fontSize: "13px",
                 fontWeight: 800,
               }}
             >
               Review Next Microcycle
             </button>
           </div>
         )}

         {loadingSchedule ? (
           <div
             className="empty-card"
             style={{
               marginTop:
                 "14px",
             }}
           >
             Loading training schedule...
           </div>
         ) : microcycles.length ===
           0 ? (
           <div
             className="empty-card"
             style={{
               marginTop:
                 "14px",
             }}
           >
             <strong>
               No training weeks found
             </strong>
 
             <p>
               Create or activate a
               mesocycle with programmed
               training days first.
             </p>
           </div>
         ) : (
           <>
             {/* ==================================================
                 WEEK SELECTOR
                 ================================================== */}
 
             <div
               style={{
                 marginTop:
                   "16px",
               }}
             >
               <div
                 style={{
                   fontSize:
                     "10px",
                   fontWeight:
                     800,
                   letterSpacing:
                     "0.08em",
                   opacity:
                     0.6,
                   marginBottom:
                     "6px",
                 }}
               >
                 WEEK
               </div>
 
               <button
                 type="button"
                 onClick={() =>
                   setShowWeekPicker(
                     (current) =>
                       !current,
                   )
                 }
                 style={{
                   width:
                     "100%",
                   display:
                     "flex",
                   alignItems:
                     "center",
                   justifyContent:
                     "space-between",
                   border:
                     "1px solid #303037",
                   borderRadius:
                     "10px",
                   background:
                     "#151519",
                   color:
                     "#f5f5f5",
                   padding:
                     "13px",
                   cursor:
                     "pointer",
                   fontSize:
                     "15px",
                   fontWeight:
                     800,
                 }}
               >
                 <span>
                   Week{" "}
                   {selectedWeekNumber ??
                     "—"}
                 </span>
 
                 <span
                   style={{
                     opacity:
                       0.55,
                   }}
                 >
                   {showWeekPicker
                     ? "▲"
                     : "▼"}
                 </span>
               </button>
 
               {showWeekPicker && (
                 <div
                   style={{
                     marginTop:
                       "6px",
                     border:
                       "1px solid #303037",
                     borderRadius:
                       "10px",
                     overflow:
                       "hidden",
                     background:
                       "#151519",
                   }}
                 >
                   {microcycles.map(
                     (
                       microcycle,
                     ) => {
                       const trainingDays =
                         (
                           microcycle.days ??
                           []
                         ).filter(
                           (day) =>
                             !day.isRestDay,
                         );
 
                       const weekCompleted =
                         trainingDays.length >
                           0 &&
                         trainingDays.every(
                           (day) =>
                             completedWorkouts.some(
                               (
                                 workout,
                               ) =>
                                 workout.microcycleId ===
                                   microcycle.id &&
                                 workout.microcycleDayNumber ===
                                   day.dayNumber,
                             ),
                         );
 
                       return (
                         <button
                           key={
                             microcycle.id
                           }
                           type="button"
                           onClick={() =>
                             selectWeek(
                               microcycle,
                             )
                           }
                           style={{
                             width:
                               "100%",
                             border:
                               "none",
                             borderBottom:
                               "1px solid #303037",
                             background:
                               selectedWeekNumber ===
                               microcycle.weekNumber
                                 ? "#25252b"
                                 : "transparent",
                             color:
                               "#f5f5f5",
                             padding:
                               "13px",
                             textAlign:
                               "left",
                             cursor:
                               "pointer",
                             display:
                               "flex",
                             justifyContent:
                               "space-between",
                             fontSize:
                               "14px",
                             fontWeight:
                               700,
                           }}
                         >
                           <span>
                             Week{" "}
                             {
                               microcycle.weekNumber
                             }
                           </span>
 
                           <span
                             style={{
                               fontSize:
                                 "10px",
                               opacity:
                                 0.55,
                               fontWeight:
                                 800,
                             }}
                           >
                             {weekCompleted
                               ? "COMPLETED"
                               : ""}
                           </span>
                         </button>
                       );
                     },
                   )}
                 </div>
               )}
             </div>
 
             {/* ==================================================
                 DAY SELECTOR
                 ================================================== */}
 
             <div
               style={{
                 marginTop:
                   "10px",
               }}
             >
               <div
                 style={{
                   fontSize:
                     "10px",
                   fontWeight:
                     800,
                   letterSpacing:
                     "0.08em",
                   opacity:
                     0.6,
                   marginBottom:
                     "6px",
                 }}
               >
                 DAY
               </div>
 
               <button
                 type="button"
                 onClick={() =>
                   setShowDayPicker(
                     (current) =>
                       !current,
                   )
                 }
                 disabled={
                   !selectedMicrocycle
                 }
                 style={{
                   width:
                     "100%",
                   display:
                     "flex",
                   alignItems:
                     "center",
                   justifyContent:
                     "space-between",
                   border:
                     "1px solid #303037",
                   borderRadius:
                     "10px",
                   background:
                     "#151519",
                   color:
                     "#f5f5f5",
                   padding:
                     "13px",
                   cursor:
                     selectedMicrocycle
                       ? "pointer"
                       : "default",
                   fontSize:
                     "15px",
                   fontWeight:
                     800,
                 }}
               >
                 <span>
                   {selectedDay?.name ||
                     (selectedDayNumber
                       ? `Day ${selectedDayNumber}`
                       : "—")}
                   {selectedDayStatus
                     ? ` · ${statusLabel(
                         selectedDayStatus,
                       )}`
                     : ""}
                 </span>
 
                 <span
                   style={{
                     opacity:
                       0.55,
                   }}
                 >
                   {showDayPicker
                     ? "▲"
                     : "▼"}
                 </span>
               </button>
 
               {showDayPicker &&
                 selectedMicrocycle && (
                   <div
                     style={{
                       marginTop:
                         "6px",
                       border:
                         "1px solid #303037",
                       borderRadius:
                         "10px",
                       overflow:
                         "hidden",
                       background:
                         "#151519",
                     }}
                   >
                     {selectedDays.map(
                       (day) => {
                         const status =
                           getDayStatus(
                             selectedMicrocycle,
                             day,
                           );
 
                         const completed =
                           completedWorkouts.find(
                             (
                               workout,
                             ) =>
                               workout.microcycleId ===
                                 selectedMicrocycle.id &&
                               workout.microcycleDayNumber ===
                                 day.dayNumber,
                           );
 
                         return (
                           <button
                             key={
                               day.dayNumber
                             }
                             type="button"
                             onClick={() =>
                               selectDay(
                                 selectedMicrocycle,
                                 day,
                               )
                             }
                             style={{
                               width:
                                 "100%",
                               border:
                                 "none",
                               borderBottom:
                                 "1px solid #303037",
                               background:
                                 selectedDayNumber ===
                                 day.dayNumber
                                   ? "#25252b"
                                   : "transparent",
                               color:
                                 "#f5f5f5",
                               padding:
                                 "12px 13px",
                               textAlign:
                                 "left",
                               cursor:
                                 "pointer",
                               display:
                                 "flex",
                               alignItems:
                                 "center",
                               justifyContent:
                                 "space-between",
                               fontSize:
                                 "14px",
                               fontWeight:
                                 700,
                             }}
                           >
                             <span>
                               {day.name ||
                                 `Day ${day.dayNumber}`}

                               {day.isRestDay
                                 ? " · Rest"
                                 : ""}
                             </span>
 
                             <span
                               style={{
                                 fontSize:
                                   "10px",
                                 fontWeight:
                                   800,
                                 opacity:
                                   0.6,
                               }}
                             >
                               {statusLabel(
                                 status,
                               )}
 
                               {completed &&
                                 ` · ${new Date(
                                   completed.date,
                                 ).toLocaleDateString(
                                   undefined,
                                   {
                                     month:
                                       "short",
                                     day:
                                       "numeric",
                                   },
                                 )}`}
                             </span>
                           </button>
                         );
                       },
                     )}
                   </div>
                 )}
             </div>
           </>
         )}
       </div>
 
       {/* ======================================================
           SELECTED DAY SNAPSHOT
           ====================================================== */}
 
       {!loadingSchedule &&
         selectedMicrocycle &&
         selectedDay && (
           <div className="section">
             <div
               className="empty-card"
               style={{
                 padding:
                   "13px 14px",
               }}
             >
               <div
                 style={{
                   display:
                     "flex",
                   justifyContent:
                     "space-between",
                   alignItems:
                     "center",
                 }}
               >
                 <div>
                   <strong>
                     Week{" "}
                     {
                       selectedMicrocycle.weekNumber
                     }{" "}
                     ·{" "}
                     {selectedDay.name ||
                       `Day ${selectedDay.dayNumber}`}
                   </strong>
 
                   <div
                     style={{
                       marginTop:
                         "4px",
                       fontSize:
                         "12px",
                       opacity:
                         0.6,
                     }}
                   >
                     {selectedDay.isRestDay
                       ? "Rest day"
                       : `${
                           selectedDay.exercises
                             ?.length ??
                           0
                         } exercises · ${(
                           selectedDay.exercises ??
                           []
                         ).reduce(
                           (
                             total,
                             exercise,
                           ) =>
                             total +
                             (Number(
                               exercise.plannedSets,
                             ) || 0),
                           0,
                         )} planned sets`}
                   </div>
                 </div>
 
                 <div
                   style={{
                     fontSize:
                       "10px",
                     fontWeight:
                       800,
                     letterSpacing:
                       "0.06em",
                     opacity:
                       0.6,
                   }}
                 >
                   {selectedDayStatus
                     ? statusLabel(
                         selectedDayStatus,
                       )
                     : ""}
                 </div>
               </div>
 
               {!selectedDay
                 .isRestDay &&
                 selectedDay.exercises &&
                 selectedDay.exercises
                   .length > 0 && (
                   <div
                     style={{
                       marginTop:
                         "12px",
                       fontSize:
                         "12px",
                       lineHeight:
                         1.6,
                       opacity:
                         0.75,
                     }}
                   >
                     {selectedDay.exercises
                       .slice()
                       .sort(
                         (a, b) =>
                           a.order -
                           b.order,
                       )
                       .map(
                         (
                           exercise,
                           index,
                         ) => {
                           const definition =
                             exerciseLibrary.get(
                               exercise.exerciseId,
                             );

                           const minReps =
                             (exercise as any)
                               .minReps ??
                             exercise.plannedReps ??
                             definition?.minReps;

                           const maxReps =
                             (exercise as any)
                               .maxReps ??
                             exercise.plannedReps ??
                             definition?.maxReps;

                           return (
                             <div
                               key={`${exercise.exerciseId}-${index}`}
                             >
                               <strong
                                 style={{
                                   color:
                                     "#f5f5f5",
                                   fontWeight: 700,
                                 }}
                               >
                                 {definition?.name ??
                                   "Unknown Exercise"}
                               </strong>
                               {" — "}
                               {exercise.plannedSets}{" "}
                               sets × {minReps ?? "—"}
                               –
                               {maxReps ?? "—"}{" "}
                               reps @{" "}
                               {exercise.plannedRir}{" "}
                               RIR
                             </div>
                           );
                         },
                       )}
                   </div>
                 )}
 
               {!selectedDay
                 .isRestDay &&
                 (!selectedDay.exercises ||
                   selectedDay.exercises
                     .length ===
                     0) && (
                   <div
                     style={{
                       marginTop:
                         "12px",
                       fontSize:
                         "12px",
                       opacity:
                         0.65,
                     }}
                   >
                     No exercises are
                     currently programmed
                     for this day.
                   </div>
                 )}
             </div>
 
             {/* ==================================================
                 DAY ACTION
                 ================================================== */}
 
             {selectedDay.isRestDay ? (
               <div
                 className="empty-card"
                 style={{
                   marginTop:
                     "10px",
                 }}
               >
                 <strong>
                   Rest Day
                 </strong>
 
                 <p>
                   No workout is scheduled
                   for this day.
                 </p>
               </div>
             ) : selectedDayStatus ===
               "Completed" &&
               selectedCompletedWorkout ? (
               <button
                 type="button"
                 className="primary-button"
                 style={{
                   marginTop:
                     "10px",
                 }}
                 onClick={() =>
                   editCompletedWorkout(
                     selectedCompletedWorkout,
                   )
                 }
                 disabled={
                   loadingWorkout
                 }
               >
                 {loadingWorkout
                   ? "Loading Workout..."
                   : "Edit Completed Workout"}
               </button>
             ) : (
               <button
                 type="button"
                 className="primary-button"
                 style={{
                   marginTop:
                     "10px",
                 }}
                 onClick={
                   startSelectedDay
                 }
                 disabled={
                   loadingWorkout ||
                   !selectedDay
                 }
               >
                 {loadingWorkout
                   ? "Loading Workout..."
                   : selectedDayStatus ===
                     "Today"
                   ? "Start Today's Workout"
                   : "Start Planned Workout"}
               </button>
             )}
           </div>
         )}
 
       {message && (
         <div
           className="empty-card"
           style={{
             marginTop:
               "12px",
           }}
         >
           {message}
         </div>
       )}
     </>
   );
 }
 
 
 /* ============================================================
    READINESS
    ============================================================ */
 
 function ReadinessButton({
   label,
   value,
   onChange,
 }: {
   label: string;
   value: number | null;
   onChange: (value: number) => void;
 }) {
   return (
     <div className="volume-card">
       <span>
         {label}
       </span>
 
       <strong>
         {value ?? "—"}
       </strong>
 
       <small>
         1–5
       </small>
 
       <div
         style={{
           display:
             "grid",
           gridTemplateColumns:
             "repeat(5, 1fr)",
           gap: "4px",
           marginTop:
             "10px",
         }}
       >
         {[1, 2, 3, 4, 5].map(
           (number) => (
             <button
               key={number}
               type="button"
               onClick={() =>
                 onChange(
                   number,
                 )
               }
               style={{
                 border:
                   value === number
                     ? "2px solid #f5f5f5"
                     : "1px solid #303037",
 
                 borderRadius:
                   "8px",
 
                 padding:
                   "7px 2px",
 
                 background:
                   value === number
                     ? "#303037"
                     : "#151519",
 
                 color:
                   "#f5f5f5",
 
                 cursor:
                   "pointer",
               }}
             >
               {number}
             </button>
           ),
         )}
       </div>
     </div>
   );
 }
 
 
 /* ============================================================
    EXERCISE PRESCRIPTION
    ============================================================ */
 
 function ExercisePrescriptionCard({
   prescription,
   onChange,
   onBlur,
 }: {
   prescription: WorkoutExercise;
   onChange: (
     changes: Partial<WorkoutExercise>,
   ) => void;
   onBlur: () => void;
 }) {
   return (
     <div
       className="hero-card"
       style={{
         marginBottom:
           "14px",
       }}
     >
       <div
         style={{
           fontSize:
             "11px",
           fontWeight:
             800,
           letterSpacing:
             "0.08em",
           color:
             "#8d8d96",
         }}
       >
         PLANNED EXERCISE
       </div>
 
       <div
         style={{
           fontSize:
             "18px",
           fontWeight:
             800,
           marginTop:
             "5px",
         }}
       >
         {prescription.name}
       </div>
 
       <div
         className="empty-card"
         style={{
           marginTop:
             "12px",
           marginBottom:
             "16px",
         }}
       >
         <div
           style={{
             fontSize:
               "12px",
             fontWeight:
               700,
             marginBottom:
               "8px",
           }}
         >
           Previous Exposure
         </div>
 
         <div>
           {prescription.previousWeight ??
             "—"}{" "}
           ×{" "}
           {prescription.previousReps ??
             "—"}{" "}
           ×{" "}
           {prescription.previousSets ??
             "—"}{" "}
           sets
         </div>
 
         <div
           style={{
             marginTop:
               "6px",
             fontSize:
               "13px",
             opacity:
               0.75,
           }}
         >
           Previous RIR:{" "}
           {prescription.previousRir ??
             "—"}
         </div>
       </div>
 
       <div
         style={{
           fontSize:
             "12px",
           fontWeight:
             800,
           marginBottom:
             "8px",
         }}
       >
         Today's Prescription
       </div>
 
       <div
         style={{
           display:
             "grid",
           gridTemplateColumns:
             "1fr 1fr",
           gap:
             "10px",
         }}
       >
         <EditableNumber
           label="Weight"
           value={
             prescription.targetWeight
           }
           onChange={(
             value,
           ) =>
             onChange({
               targetWeight:
                 value,
             })
           }
           onBlur={
             onBlur
           }
         />
 
         <EditableNumber
           label="Sets"
           value={
             prescription.targetSets
           }
           onChange={(
             value,
           ) =>
             onChange({
               targetSets:
                 value,
             })
           }
           onBlur={
             onBlur
           }
           min={1}
         />
 
         <EditableNumber
           label="Min Reps"
           value={
             prescription.targetMinReps ??
             prescription.targetReps
           }
           onChange={(
             value,
           ) =>
             onChange({
               targetMinReps:
                 value,
             })
           }
           onBlur={
             onBlur
           }
           min={0}
         />
 
         <EditableNumber
           label="Max Reps"
           value={
             prescription.targetMaxReps ??
             prescription.targetReps
           }
           onChange={(
             value,
           ) =>
             onChange({
               targetMaxReps:
                 value,
             })
           }
           onBlur={
             onBlur
           }
           min={0}
         />
 
         <EditableNumber
           label="Target RIR"
           value={
             prescription.targetRir
           }
           onChange={(
             value,
           ) =>
             onChange({
               targetRir:
                 value,
             })
           }
           onBlur={
             onBlur
           }
           min={0}
         />
       </div>
 
       <div
         style={{
           marginTop:
             "12px",
           fontSize:
             "12px",
           opacity:
             0.65,
         }}
       >
         Planned range:{" "}
         {prescription.targetMinReps ??
           prescription.targetReps ??
           "—"}
         –
         {prescription.targetMaxReps ??
           prescription.targetReps ??
           "—"}{" "}
         reps
       </div>
     </div>
   );
 }
 
 
 /* ============================================================
    ACTUAL SET CARD
    ============================================================ */
 
 function ActualSetCard({
   set,
   onChange,
 }: {
   set: {
     localId: string;
     exerciseId: number;
     setNumber: number;
     weight: number;
     reps: number;
     rir: number;
   };
 
   onChange: (
     changes: Partial<{
       weight: number;
       reps: number;
       rir: number;
     }>,
   ) => void;
 }) {
   return (
     <div
       className="volume-card"
       style={{
         marginBottom:
           "10px",
       }}
     >
       <div
         style={{
           fontSize:
             "12px",
           fontWeight:
             800,
           marginBottom:
             "10px",
         }}
       >
         Set {set.setNumber}
       </div>
 
       <div
         style={{
           display:
             "grid",
           gridTemplateColumns:
             "1fr 1fr 1fr",
           gap:
             "8px",
         }}
       >
         <EditableNumber
           label="Weight"
           value={
             set.weight
           }
           onChange={(
             value,
           ) =>
             onChange({
               weight:
                 value,
             })
           }
           onBlur={() => {}}
           min={0}
         />
 
         <EditableNumber
           label="Reps"
           value={
             set.reps
           }
           onChange={(
             value,
           ) =>
             onChange({
               reps:
                 value,
             })
           }
           onBlur={() => {}}
           min={0}
         />
 
         <EditableNumber
           label="RIR"
           value={
             set.rir
           }
           onChange={(
             value,
           ) =>
             onChange({
               rir:
                 value,
             })
           }
           onBlur={() => {}}
           min={0}
         />
       </div>
     </div>
   );
 }
 
 
 /* ============================================================
    EDITABLE NUMBER
    ============================================================ */
 
 function EditableNumber({
   label,
   value,
   onChange,
   onBlur,
   min,
 }: {
   label: string;
   value?: number;
   onChange: (
     value: number,
   ) => void;
   onBlur: () => void;
   min?: number;
 }) {
   return (
     <div
       className="volume-card"
       style={{
         cursor:
           "pointer",
       }}
     >
       <div
         style={{
           fontSize:
             "12px",
           fontWeight:
             700,
         }}
       >
         {label}
       </div>
 
       <input
         type="number"
         min={min}
         value={
           value ?? ""
         }
         onChange={(
           event,
         ) => {
           const rawValue =
             event.target.value;
 
           /*
            * Keep an empty field from becoming NaN.
            * A blank input is represented as 0 internally
            * when the user leaves it, while normal edits
            * remain numeric.
            */
           if (
             rawValue === ""
           ) {
             onChange(0);
             return;
           }
 
           const parsed =
             Number(
               rawValue,
             );
 
           if (
             Number.isFinite(
               parsed,
             )
           ) {
             onChange(
               min !==
                 undefined
                 ? Math.max(
                     min,
                     parsed,
                   )
                 : parsed,
             );
           }
         }}
         onBlur={
           onBlur
         }
         style={{
           width:
             "100%",
           marginTop:
             "8px",
           padding:
             "10px",
           borderRadius:
             "8px",
           border:
             "1px solid #303037",
           background:
             "#1c1c21",
           color:
             "#f5f5f5",
           fontSize:
             "18px",
           fontWeight:
             700,
           boxSizing:
             "border-box",
         }}
       />
     </div>
   );
 }
/* ============================================================
   WORKOUTS
============================================================ */

/* ============================================================
   WORKOUTS — MULTI-MICROCYCLE BUILDER
============================================================ */

function Workouts() {
  /*
   * ==========================================================
   * TYPES
   * ==========================================================
   *
   * These additional fields are builder-only metadata.
   *
   * The database Microcycle structure remains compatible with
   * the existing schema. The planned workout itself is stored
   * inside Microcycle.days.
   */

  type BuilderExercise = {
    exerciseId: number;
    order: number;
    plannedSets: number;
    plannedRir: number;
    plannedWeight?: number;
    plannedReps?: number;
    minReps: number;
    maxReps: number;
    weightProgression: number;
    repProgression: number;
    notes?: string;
  };

  type BuilderDay = {
    dayNumber: number;
    name: string;
    isRestDay: boolean;
    exercises: BuilderExercise[];
  };

  /*
   * ==========================================================
   * MESOCYCLE
   * ==========================================================
   */

  const [mesocycle, setMesocycle] =
    useState<Mesocycle | null>(null);

  /*
   * ==========================================================
   * ALL MICROCYCLES
   * ==========================================================
   *
   * Every week of the active mesocycle lives here.
   */

  const [microcycles, setMicrocycles] =
    useState<any[]>([]);

  /*
   * Currently selected microcycle.
   *
   * This is the week being edited.
   */

  const [selectedMicrocycleId, setSelectedMicrocycleId] =
    useState<number | null>(null);

  /*
   * Currently selected day inside the selected week.
   */

  const [selectedDay, setSelectedDay] =
    useState(1);

  /*
   * ==========================================================
   * CURRENT WEEK DAYS
   * ==========================================================
   */

  const [days, setDays] =
    useState<BuilderDay[]>([]);

  /*
   * ==========================================================
   * EXERCISE LIBRARY
   * ==========================================================
   */

  const [exercises, setExercises] =
    useState<ExerciseDefinition[]>([]);

  /*
   * ==========================================================
   * EXERCISE PICKER
   * ==========================================================
   */

  const [showExercisePicker, setShowExercisePicker] =
    useState(false);

  const [exercisePickerMuscle, setExercisePickerMuscle] =
    useState("");

  /*
   * ==========================================================
   * ONE OPEN EXERCISE EDITOR
   * ==========================================================
   *
   * Only one large configuration panel can ever be open.
   */

  const [expandedExerciseId, setExpandedExerciseId] =
    useState<number | null>(null);

  /*
   * ==========================================================
   * PROGRAMMED EXERCISES
   * ==========================================================
   *
   * The compact state is visual/UI state only.
   *
   * The actual workout plan is always stored in `days`.
   */

  const [programmedExercises, setProgrammedExercises] =
    useState<Set<string>>(new Set());

  /*
   * ==========================================================
   * LOADING / SAVING
   * ==========================================================
   */

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [message, setMessage] =
    useState("");

  /*
   * ==========================================================
   * HYDRATION GUARD
   * ==========================================================
   *
   * Prevents the initial database load from immediately
   * triggering an autosave.
   */

  const [hydrated, setHydrated] =
    useState(false);

  /*
   * ==========================================================
   * AUTOSAVE TIMER
   * ==========================================================
   */

  const autosaveTimer =
    useRef<number | null>(null);

  /*
   * ==========================================================
   * HELPER — CREATE EMPTY WEEK
   * ==========================================================
   */

  function createEmptyWeek(): BuilderDay[] {
    return Array.from(
      { length: 7 },
      (_, index) => ({
        dayNumber: index + 1,
        name:
          index === 0
            ? "Day 1"
            : `Day ${index + 1}`,
        isRestDay: false,
        exercises: [],
      }),
    );
  }

  /*
   * ==========================================================
   * HELPER — COPY WEEK STRUCTURE
   * ==========================================================
   *
   * New weeks begin from the previous week's plan.
   *
   * This gives the user a complete progression structure
   * immediately rather than forcing them to rebuild every
   * week manually.
   *
   * Each week gets its own independent object structure.
   */

  function cloneDays(
    sourceDays: BuilderDay[],
  ): BuilderDay[] {
    return sourceDays.map(
      (day) => ({
        ...day,

        exercises:
          day.exercises.map(
            (exercise) => ({
              ...exercise,
            }),
          ),
      }),
    );
  }

  /*
   * ==========================================================
   * HELPER — DETERMINE WEEK NUMBER
   * ==========================================================
   *
   * The current database schema does not require a separate
   * weekNumber column.
   *
   * We therefore derive it from the microcycle name:
   *
   * "Mesocycle — Week 1"
   * "Mesocycle — Week 2"
   *
   * This keeps this Workouts() replacement compatible with
   * the existing db.ts schema.
   */

  function getMicrocycleWeekNumber(
    microcycle: any,
    fallback: number,
  ) {
    /*
     * `weekNumber` is the real, persisted source of truth
     * (it's what the Today tab matches against). Prefer it
     * whenever it's present and valid.
     */

    if (
      typeof microcycle?.weekNumber ===
        "number" &&
      Number.isFinite(
        microcycle.weekNumber,
      ) &&
      microcycle.weekNumber >= 1
    ) {
      return microcycle.weekNumber;
    }

    /*
     * Legacy fallback for records that haven't been
     * migrated yet: derive it from the display name.
     */

    const name =
      typeof microcycle?.name ===
      "string"
        ? microcycle.name
        : "";

    const match =
      name.match(
        /week\s+(\d+)/i,
      );

    if (match) {
      const parsed =
        Number(match[1]);

      if (
        Number.isFinite(parsed) &&
        parsed >= 1
      ) {
        return parsed;
      }
    }

    return fallback;
  }

  /*
   * ==========================================================
   * SORT MICROCYCLES
   * ==========================================================
   */

  function sortMicrocycles(
    records: any[],
  ) {
    return [...records].sort(
      (a, b) =>
        getMicrocycleWeekNumber(
          a,
          999,
        ) -
        getMicrocycleWeekNumber(
          b,
          999,
        ),
    );
  }

  /*
   * ==========================================================
   * GET CURRENT MICROCYCLE
   * ==========================================================
   */

  function getSelectedMicrocycle() {
    return microcycles.find(
      (microcycle) =>
        microcycle.id ===
        selectedMicrocycleId,
    );
  }

  /*
   * ==========================================================
   * GET SELECTED WEEK NUMBER
   * ==========================================================
   */

  function getSelectedWeekNumber() {
    const selected =
      getSelectedMicrocycle();

    if (!selected) {
      return 1;
    }

    return getMicrocycleWeekNumber(
      selected,
      1,
    );
  }

  /*
   * ==========================================================
   * LOAD ACTIVE MESOCYCLE
   * ==========================================================
   */

  const loadWorkoutBuilderInFlight = useRef(false);

  useEffect(() => {
    loadWorkoutBuilder();
  }, []);

  async function loadWorkoutBuilder() {
    /*
     * React StrictMode intentionally invokes effects twice on
     * mount in development. Without this guard, two overlapping
     * calls to loadWorkoutBuilder() can both see "no Week 1
     * exists yet" before either has finished creating one,
     * resulting in two duplicate "Week 1" microcycles being
     * written to the database (and two "Week 1" tabs).
     */

    if (loadWorkoutBuilderInFlight.current) {
      return;
    }

    loadWorkoutBuilderInFlight.current = true;

    try {
      setLoading(true);
      setHydrated(false);

      /*
       * ------------------------------------------------------
       * ACTIVE MESOCYCLE
       * ------------------------------------------------------
       */

      const mesocycles =
        await db.mesocycles.toArray();

      const active =
        mesocycles.find(
          (item) =>
            item.active === true,
        );

      if (!active?.id) {
        setMesocycle(null);
        setMicrocycles([]);
        setSelectedMicrocycleId(null);
        setExercises([]);
        setDays([]);
        setProgrammedExercises(
          new Set(),
        );

        return;
      }

      setMesocycle(active);

      /*
       * ------------------------------------------------------
       * SELF-HEAL LEGACY WEEK NUMBERS
       * ------------------------------------------------------
       *
       * Older records may not have a persisted `weekNumber`.
       * Repair them before this component (or Today) reads
       * from the microcycles table.
       */

      await migrateMicrocycleWeekNumbers();

      /*
       * ------------------------------------------------------
       * EXERCISE LIBRARY
       * ------------------------------------------------------
       */

      const library =
        (await db.exercises.toArray()) as ExerciseDefinition[];

      const sorted =
        [...library].sort(
          (a, b) =>
            a.name.localeCompare(
              b.name,
            ),
        );

      setExercises(sorted);

      /*
       * ------------------------------------------------------
       * LOAD ALL MICROCYCLES
       * ------------------------------------------------------
       */

      let existing =
        await db.microcycles
          .where("mesocycleId")
          .equals(
            active.id as number,
          )
          .toArray();

      /*
       * ------------------------------------------------------
       * CREATE WEEK 1 IF NONE EXISTS
       * ------------------------------------------------------
       */

      if (existing.length === 0) {
        const weekOneDays =
          createEmptyWeek();

        const newId =
          await db.microcycles.add({
            name:
              `${active.name} — Week 1`,
            mesocycleId:
              active.id,
            weekNumber: 1,
            isStartTemplate: true,
            active: true,
            crystallized: false,
            days:
              weekOneDays as any,
            createdAt:
              Date.now(),
            updatedAt:
              Date.now(),
          });

        /*
         * Connect the mesocycle to Week 1.
         */

        await db.mesocycles.update(
          active.id,
          {
            startMicrocycleId:
              newId,
          },
        );

        existing =
          await db.microcycles
            .where("mesocycleId")
            .equals(
              active.id as number,
            )
            .toArray();
      }

      /*
       * ------------------------------------------------------
       * SORT EXISTING MICROCYCLES
       * ------------------------------------------------------
       */

      existing =
        sortMicrocycles(
          existing,
        );

      /*
       * ------------------------------------------------------
       * REMOVE DUPLICATE WEEKS
       * ------------------------------------------------------
       *
       * A prior version of this loader could, under React
       * StrictMode's double-invoked effects, create two
       * microcycles for the same week number (most commonly
       * two "Week 1" records). This self-heals any duplicates
       * left over from that bug: for each week number, the
       * oldest record is kept and any extras are deleted.
       */

      {
        const seenWeekNumbers =
          new Set<number>();

        const duplicateIds: number[] =
          [];

        for (const microcycle of existing) {
          const weekNumber =
            getMicrocycleWeekNumber(
              microcycle,
              0,
            );

          if (
            seenWeekNumbers.has(
              weekNumber,
            )
          ) {
            if (
              typeof microcycle.id ===
              "number"
            ) {
              duplicateIds.push(
                microcycle.id,
              );
            }
          } else {
            seenWeekNumbers.add(
              weekNumber,
            );
          }
        }

        if (duplicateIds.length > 0) {
          await db.microcycles.bulkDelete(
            duplicateIds,
          );

          existing = existing.filter(
            (microcycle) =>
              !duplicateIds.includes(
                microcycle.id as number,
              ),
          );
        }
      }

      /*
       * ------------------------------------------------------
       * ENSURE EVERY MESOCYCLE WEEK EXISTS
       * ------------------------------------------------------
       *
       * Example:
       *
       * Mesocycle duration = 8
       *
       * Existing:
       * Week 1
       * Week 2
       *
       * This automatically creates:
       * Week 3
       * Week 4
       * Week 5
       * Week 6
       * Week 7
       * Week 8
       *
       * Missing weeks inherit the previous week's plan.
       */

      const requiredWeeks =
        Math.max(
          1,
          active.durationWeeks ||
            1,
        );

      let previousDays:
        BuilderDay[] =
        existing.length > 0
          ? cloneDays(
              (existing[0].days ??
                createEmptyWeek()) as BuilderDay[],
            )
          : createEmptyWeek();

      for (
        let week = 1;
        week <= requiredWeeks;
        week++
      ) {
        const existingWeek =
          existing.find(
            (microcycle) =>
              getMicrocycleWeekNumber(
                microcycle,
                0,
              ) === week,
          );

        if (existingWeek) {
          previousDays =
            cloneDays(
              (existingWeek.days ??
                createEmptyWeek()) as BuilderDay[],
            );

          continue;
        }

        /*
         * Missing week:
         * inherit previous week's structure.
         */

        const inheritedDays =
          cloneDays(
            previousDays,
          );

        const newId =
          await db.microcycles.add({
            name:
              `${active.name} — Week ${week}`,
            mesocycleId:
              active.id,
            weekNumber: week,
            isStartTemplate:
              week === 1,
            active:
              week === 1,
            crystallized: false,
            days:
              inheritedDays as any,
            createdAt:
              Date.now(),
            updatedAt:
              Date.now(),
          });

        /*
         * Add it to the local collection so the UI can
         * immediately display every week.
         */

        existing.push({
          id: newId,
          name:
            `${active.name} — Week ${week}`,
          mesocycleId:
            active.id,
          weekNumber: week,
          isStartTemplate:
            week === 1,
          active:
            week === 1,
          crystallized: false,
          days:
            inheritedDays,
          createdAt:
            Date.now(),
          updatedAt:
            Date.now(),
        });
      }

      /*
       * ------------------------------------------------------
       * FINAL SORT
       * ------------------------------------------------------
       */

      existing =
        sortMicrocycles(
          existing,
        );

      setMicrocycles(
        existing,
      );

      /*
       * ------------------------------------------------------
       * SELECT THE ACTIVE WEEK
       * ------------------------------------------------------
       *
       * If Today has a currently active microcycle, use it.
       *
       * Otherwise use Week 1.
       */

      const activeMicrocycle =
        existing.find(
          (microcycle) =>
            microcycle.active ===
            true,
        ) ??
        existing.find(
          (microcycle) =>
            getMicrocycleWeekNumber(
              microcycle,
              1,
            ) === 1,
        ) ??
        existing[0];

      if (activeMicrocycle) {
        setSelectedMicrocycleId(
          activeMicrocycle.id ??
            null,
        );

        setDays(
          cloneDays(
            (activeMicrocycle.days ??
              createEmptyWeek()) as BuilderDay[],
          ),
        );

        setSelectedDay(1);

        const programmed =
          new Set<string>();

        for (
          const day of
          (activeMicrocycle.days ??
            []) as BuilderDay[]
        ) {
          for (
            const exercise of
            day.exercises ?? []
          ) {
            programmed.add(
              `${day.dayNumber}-${exercise.exerciseId}`,
            );
          }
        }

        setProgrammedExercises(
          programmed,
        );
      }
    } catch (error) {
      console.error(
        "Failed to load workout builder:",
        error,
      );

      setMessage(
        "Could not load the workout builder.",
      );
    } finally {
      loadWorkoutBuilderInFlight.current = false;

      setLoading(false);

      /*
       * Give React one render cycle to finish loading
       * before autosave is permitted.
       */

      setTimeout(() => {
        setHydrated(true);
      }, 0);
    }
  }

  /*
   * ==========================================================
   * SELECT MICROCYCLE
   * ==========================================================
   */

  function selectMicrocycle(
    microcycle: any,
  ) {
    if (
      microcycle?.id === undefined
    ) {
      return;
    }

    /*
     * Close any open editor when switching weeks.
     */

    setExpandedExerciseId(
      null,
    );

    setShowExercisePicker(
      false,
    );

    setExercisePickerMuscle(
      "",
    );

    setSelectedMicrocycleId(
      microcycle.id,
    );

    setSelectedDay(1);

    const selectedDays =
      cloneDays(
        (microcycle.days ??
          createEmptyWeek()) as BuilderDay[],
      );

    setDays(
      selectedDays,
    );

    /*
     * Reconstruct compact/programmed state.
     */

    const programmed =
      new Set<string>();

    for (
      const day of selectedDays
    ) {
      for (
        const exercise of
        day.exercises
      ) {
        programmed.add(
          `${day.dayNumber}-${exercise.exerciseId}`,
        );
      }
    }

    setProgrammedExercises(
      programmed,
    );

    setMessage("");
  }

  /*
   * ==========================================================
   * EXERCISE HELPERS
   * ==========================================================
   */

  function getExerciseDefinition(
    exerciseId: number,
  ) {
    return exercises.find(
      (exercise) =>
        exercise.id ===
        exerciseId,
    );
  }

  /*
   * ==========================================================
   * FRACTIONAL MUSCLE CONTRIBUTION
   * ==========================================================
   *
   * Primary = 1 effective set
   * Secondary = 0.5 effective set
   */

  function getExerciseContribution(
    exerciseId: number,
    muscleId: MuscleGroup,
  ) {
    const exercise =
      getExerciseDefinition(
        exerciseId,
      );

    if (!exercise) {
      return 0;
    }

    if (
      exercise.primaryMuscle ===
      muscleId
    ) {
      return 1;
    }

    if (
      exercise.secondaryMuscle ===
      muscleId
    ) {
      return 0.5;
    }

    return 0;
  }

  /*
   * ==========================================================
   * WEEKLY VOLUME
   * ==========================================================
   */

  function getWeeklyVolume(
    muscleId: MuscleGroup,
    overrideDays = days,
  ) {
    let total = 0;

    for (
      const day of overrideDays
    ) {
      for (
        const exercise of
        day.exercises
      ) {
        const contribution =
          getExerciseContribution(
            exercise.exerciseId,
            muscleId,
          );

        total +=
          exercise.plannedSets *
          contribution;
      }
    }

    return total;
  }

  /*
   * ==========================================================
   * MUSCLE BASE VOLUME
   * ==========================================================
   */

  function getMuscleBaseVolume(
    muscleId: MuscleGroup,
  ) {
    if (!mesocycle) {
      return 0;
    }

    return (
      mesocycle.plannedVolume[
        muscleId
      ] ?? 0
    );
  }

  /*
   * ==========================================================
   * WEEKLY VOLUME CEILING
   * ==========================================================
   *
   * Week 1 uses the mesocycle base volume.
   *
   * Later weeks are allowed to grow above the Week 1 base,
   * because the entire purpose of the mesocycle is progression.
   *
   * We therefore do NOT artificially lock Week 2+ to Week 1.
   */

  function getVolumeCeiling(
    muscleId: MuscleGroup,
  ) {
    const base =
      getMuscleBaseVolume(
        muscleId,
      );

    const week =
      getSelectedWeekNumber();

    if (week <= 1) {
      return base;
    }

    /*
     * Later-week ceiling.
     *
     * The existing mesocycle volume engine defines the
     * base volume. Additional progression is intentionally
     * allowed here rather than falsely treating Week 1 as
     * the ceiling for the entire mesocycle.
     *
     * The eventual autoregulation layer can refine this.
     */

    return (
      base +
      Math.max(
        0,
        week - 1,
      ) * 2
    );
  }

  /*
   * ==========================================================
   * MAXIMUM PHYSICAL SETS
   * ==========================================================
   */

  function getMaximumSetsForExercise(
    exerciseId: number,
    overrideDays = days,
    excludedDayNumber?: number,
    excludedExerciseId?: number,
  ) {
    const exercise =
      getExerciseDefinition(
        exerciseId,
      );

    if (!exercise) {
      return 0;
    }

    let maximumSets = 99;

    for (
      const muscle of MUSCLES
    ) {
      const contribution =
        getExerciseContribution(
          exerciseId,
          muscle.id,
        );

      if (
        contribution <= 0
      ) {
        continue;
      }

      let used = 0;

      for (
        const day of overrideDays
      ) {
        for (
          const item of
          day.exercises
        ) {
          if (
            day.dayNumber ===
              excludedDayNumber &&
            item.exerciseId ===
              excludedExerciseId
          ) {
            continue;
          }

          used +=
            item.plannedSets *
            getExerciseContribution(
              item.exerciseId,
              muscle.id,
            );
        }
      }

      const ceiling =
        getVolumeCeiling(
          muscle.id,
        );

      const remaining =
        Math.max(
          0,
          ceiling - used,
        );

      const allowedPhysicalSets =
        Math.floor(
          remaining /
            contribution,
        );

      maximumSets =
        Math.min(
          maximumSets,
          allowedPhysicalSets,
        );
    }

    /*
     * Respect exercise-specific max sets when available.
     */

    const exerciseMaximum =
      Number(
        (exercise as any)
          .maxSets ??
          99,
      );

    maximumSets =
      Math.min(
        maximumSets,
        exerciseMaximum,
      );

    return Math.max(
      0,
      maximumSets,
    );
  }

  /*
   * ==========================================================
   * CURRENT DAY
   * ==========================================================
   */

  function getCurrentDay() {
    return days.find(
      (day) =>
        day.dayNumber ===
        selectedDay,
    );
  }

  function currentDayIsTrainingDay() {
    const day =
      getCurrentDay();

    return Boolean(
      day &&
        !day.isRestDay,
    );
  }

  /*
   * ==========================================================
   * ADD EXERCISE
   * ==========================================================
   */

  function addExerciseToDay(
    exerciseId: number,
  ) {
    const exercise =
      getExerciseDefinition(
        exerciseId,
      );

    if (!exercise) {
      return;
    }

    if (
      !currentDayIsTrainingDay()
    ) {
      return;
    }

    const currentDay =
      getCurrentDay();

    /*
     * Do not duplicate an exercise on the same day.
     */

    if (
      currentDay?.exercises.some(
        (item) =>
          item.exerciseId ===
          exerciseId,
      )
    ) {
      setExpandedExerciseId(
        exerciseId,
      );

      setShowExercisePicker(
        false,
      );

      return;
    }

    const maxSets =
      getMaximumSetsForExercise(
        exerciseId,
      );

    if (
      maxSets < 1
    ) {
      alert(
        `There is no remaining Week ${getSelectedWeekNumber()} volume available for ${exercise.name}.`,
      );

      return;
    }

    const newExercise:
      BuilderExercise = {
        exerciseId,
        order:
          currentDay?.exercises
            .length ?? 0,
        plannedSets: 1,
        plannedRir:
          exercise.defaultRir ??
          2,
        plannedWeight:
          undefined,
        plannedReps:
          exercise.minReps ??
          10,
        minReps:
          exercise.minReps ??
          6,
        maxReps:
          exercise.maxReps ??
          15,
        weightProgression: 0,
        repProgression: 0,
        notes: "",
      };

    setDays(
      (current) =>
        current.map(
          (day) => {
            if (
              day.dayNumber !==
              selectedDay
            ) {
              return day;
            }

            return {
              ...day,

              exercises: [
                ...day.exercises,
                newExercise,
              ],
            };
          },
        ),
    );

    /*
     * New exercise becomes the only open editor.
     */

    setExpandedExerciseId(
      exerciseId,
    );

    setShowExercisePicker(
      false,
    );
  }

  /*
   * ==========================================================
   * PROGRAM IT
   * ==========================================================
   */

  function programExercise(
    dayNumber: number,
    exerciseId: number,
  ) {
    setProgrammedExercises(
      (current) => {
        const next =
          new Set(current);

        next.add(
          `${dayNumber}-${exerciseId}`,
        );

        return next;
      },
    );

    setExpandedExerciseId(
      null,
    );
  }

  /*
   * ==========================================================
   * EDIT PROGRAMMED EXERCISE
   * ==========================================================
   */

  function editProgrammedExercise(
    dayNumber: number,
    exerciseId: number,
  ) {
    setSelectedDay(
      dayNumber,
    );

    setProgrammedExercises(
      (current) => {
        const next =
          new Set(current);

        next.delete(
          `${dayNumber}-${exerciseId}`,
        );

        return next;
      },
    );

    setExpandedExerciseId(
      exerciseId,
    );
  }

  /*
   * ==========================================================
   * REMOVE EXERCISE
   * ==========================================================
   */

  function removeExercise(
    dayNumber: number,
    exerciseId: number,
  ) {
    setDays(
      (current) =>
        current.map(
          (day) => {
            if (
              day.dayNumber !==
              dayNumber
            ) {
              return day;
            }

            return {
              ...day,

              exercises:
                day.exercises
                  .filter(
                    (exercise) =>
                      exercise.exerciseId !==
                      exerciseId,
                  )
                  .map(
                    (
                      exercise,
                      index,
                    ) => ({
                      ...exercise,
                      order: index,
                    }),
                  ),
            };
          },
        ),
    );

    setProgrammedExercises(
      (current) => {
        const next =
          new Set(current);

        next.delete(
          `${dayNumber}-${exerciseId}`,
        );

        return next;
      },
    );

    setExpandedExerciseId(
      (current) =>
        current === exerciseId
          ? null
          : current,
    );
  }

  /*
   * ==========================================================
   * UPDATE EXERCISE
   * ==========================================================
   */

  function updateDayExercise(
    dayNumber: number,
    exerciseId: number,
    changes: Partial<BuilderExercise>,
  ) {
    setDays(
      (current) =>
        current.map(
          (day) => {
            if (
              day.dayNumber !==
              dayNumber
            ) {
              return day;
            }

            return {
              ...day,

              exercises:
                day.exercises.map(
                  (exercise) =>
                    exercise.exerciseId ===
                    exerciseId
                      ? {
                          ...exercise,
                          ...changes,
                        }
                      : exercise,
                ),
            };
          },
        ),
    );
  }

  /*
   * ==========================================================
   * SWAP EXERCISE
   * ==========================================================
   *
   * Lets a wrong/misclicked exercise be swapped for a different
   * one in place, without losing its position in the day.
   *
   * Sets, RIR, weight, and reps are reset to that exercise's
   * defaults rather than carried over, since the old numbers
   * were tuned for a different exercise and could otherwise
   * silently violate that muscle's volume ceiling.
   */

  function swapDayExercise(
    dayNumber: number,
    oldExerciseId: number,
    newExerciseId: number,
  ) {
    if (
      oldExerciseId ===
      newExerciseId
    ) {
      return;
    }

    const newExercise =
      getExerciseDefinition(
        newExerciseId,
      );

    if (!newExercise) {
      return;
    }

    const day =
      days.find(
        (item) =>
          item.dayNumber ===
          dayNumber,
      );

    if (!day) {
      return;
    }

    const alreadyInDay =
      day.exercises.some(
        (item) =>
          item.exerciseId ===
          newExerciseId,
      );

    if (alreadyInDay) {
      alert(
        `${newExercise.name} is already programmed for this day.`,
      );

      return;
    }

    const maxSets =
      getMaximumSetsForExercise(
        newExerciseId,
        days,
        dayNumber,
        oldExerciseId,
      );

    if (maxSets < 1) {
      alert(
        `There is no remaining Week ${getSelectedWeekNumber()} volume available for ${newExercise.name}.`,
      );

      return;
    }

    setDays(
      (current) =>
        current.map(
          (item) => {
            if (
              item.dayNumber !==
              dayNumber
            ) {
              return item;
            }

            return {
              ...item,

              exercises:
                item.exercises.map(
                  (exercise) =>
                    exercise.exerciseId ===
                    oldExerciseId
                      ? {
                          exerciseId:
                            newExerciseId,
                          order:
                            exercise.order,
                          plannedSets: 1,
                          plannedRir:
                            newExercise.defaultRir ??
                            2,
                          plannedWeight:
                            undefined,
                          plannedReps:
                            newExercise.minReps ??
                            10,
                          minReps:
                            newExercise.minReps ??
                            6,
                          maxReps:
                            newExercise.maxReps ??
                            15,
                          weightProgression: 0,
                          repProgression: 0,
                          notes: "",
                        }
                      : exercise,
                ),
            };
          },
        ),
    );

    setProgrammedExercises(
      (current) => {
        const next =
          new Set(current);

        next.delete(
          `${dayNumber}-${oldExerciseId}`,
        );

        return next;
      },
    );

    setExpandedExerciseId(
      newExerciseId,
    );
  }

  /*
   * ==========================================================
   * DAY NAME
   * ==========================================================
   */

  function updateDayName(
    dayNumber: number,
    name: string,
  ) {
    setDays(
      (current) =>
        current.map(
          (day) =>
            day.dayNumber ===
            dayNumber
              ? {
                  ...day,
                  name,
                }
              : day,
        ),
    );
  }

  /*
   * ==========================================================
   * COPY DAY
   * ==========================================================
   *
   * Copies every exercise from an already-built day into
   * another day, to speed up building out similar training
   * days.
   *
   * Each copied exercise still has to respect the same weekly
   * volume ceiling as everything else in the builder, so sets
   * are built up one exercise at a time against a working copy
   * of `days`. Any exercise that no longer has room is skipped
   * and reported back to the user.
   */

  function copyDayExercises(
    sourceDayNumber: number,
    targetDayNumber: number,
  ) {
    const sourceDay =
      days.find(
        (day) =>
          day.dayNumber ===
          sourceDayNumber,
      );

    if (
      !sourceDay ||
      sourceDay.exercises
        .length === 0
    ) {
      return;
    }

    const targetDay =
      days.find(
        (day) =>
          day.dayNumber ===
          targetDayNumber,
      );

    if (
      targetDay &&
      targetDay.exercises
        .length > 0
    ) {
      const confirmed =
        window.confirm(
          `${targetDay.name} already has ${targetDay.exercises.length} exercise(s) planned. Replace them with a copy of ${sourceDay.name}?`,
        );

      if (!confirmed) {
        return;
      }
    }

    const workingDays: BuilderDay[] =
      days.map((day) =>
        day.dayNumber ===
        targetDayNumber
          ? {
              ...day,
              exercises: [],
            }
          : day,
      );

    const newExercises: BuilderExercise[] =
      [];

    const skipped: string[] = [];

    for (const sourceExercise of sourceDay.exercises
      .slice()
      .sort(
        (a, b) =>
          a.order - b.order,
      )) {
      const definition =
        getExerciseDefinition(
          sourceExercise.exerciseId,
        );

      if (!definition) {
        continue;
      }

      const maxSets =
        getMaximumSetsForExercise(
          sourceExercise.exerciseId,
          workingDays,
        );

      if (maxSets < 1) {
        skipped.push(
          definition.name,
        );

        continue;
      }

      const copiedExercise: BuilderExercise =
        {
          ...sourceExercise,
          plannedSets:
            Math.min(
              sourceExercise.plannedSets,
              maxSets,
            ),
          order:
            newExercises.length,
        };

      newExercises.push(
        copiedExercise,
      );

      const workingIndex =
        workingDays.findIndex(
          (day) =>
            day.dayNumber ===
            targetDayNumber,
        );

      workingDays[workingIndex] =
        {
          ...workingDays[
            workingIndex
          ],
          exercises:
            newExercises,
        };
    }

    setDays(
      (current) =>
        current.map(
          (day) =>
            day.dayNumber ===
            targetDayNumber
              ? {
                  ...day,
                  isRestDay: false,
                  exercises:
                    newExercises,
                }
              : day,
        ),
    );

    setProgrammedExercises(
      (current) => {
        const next =
          new Set(current);

        for (const key of current) {
          if (
            key.startsWith(
              `${targetDayNumber}-`,
            )
          ) {
            next.delete(key);
          }
        }

        return next;
      },
    );

    setExpandedExerciseId(
      null,
    );

    setShowExercisePicker(
      false,
    );

    if (skipped.length > 0) {
      alert(
        `Copied ${newExercises.length} of ${sourceDay.exercises.length} exercises from ${sourceDay.name}. Skipped (no remaining Week ${getSelectedWeekNumber()} volume): ${skipped.join(", ")}.`,
      );
    }
  }

  /*
   * ==========================================================
   * REST DAY
   * ==========================================================
   */

  function toggleRestDay(
    dayNumber: number,
  ) {
    setDays(
      (current) =>
        current.map(
          (day) =>
            day.dayNumber ===
            dayNumber
              ? {
                  ...day,

                  isRestDay:
                    !day.isRestDay,

                  exercises:
                    !day.isRestDay
                      ? []
                      : day.exercises,
                }
              : day,
        ),
    );

    if (
      dayNumber ===
      selectedDay
    ) {
      setExpandedExerciseId(
        null,
      );

      setShowExercisePicker(
        false,
      );
    }
  }

  /*
   * ==========================================================
   * SET ACTIVE MICROCYCLE
   * ==========================================================
   *
   * The selected week becomes the week that Today should use.
   *
   * This is the bridge between:
   *
   * WORKOUTS
   *     ↓
   * ACTIVE MICROCYCLE
   *     ↓
   * TODAY
   *
   * Actual performance is NOT written here.
   */

  async function setAsTodayWeek(
    microcycleId: number,
  ) {
    try {
      setSaving(true);

      const records =
        await db.microcycles
          .where("mesocycleId")
          .equals(
            mesocycle?.id as number,
          )
          .toArray();

      /*
       * Deactivate all weeks for this mesocycle.
       */

      for (
        const record of records
      ) {
        if (
          record.id ===
          undefined
        ) {
          continue;
        }

        await db.microcycles.update(
          record.id,
          {
            active:
              record.id ===
              microcycleId,
            updatedAt:
              Date.now(),
          },
        );
      }

      /*
       * Refresh local state.
       */

      const refreshed =
        await db.microcycles
          .where("mesocycleId")
          .equals(
            mesocycle?.id as number,
          )
          .toArray();

      setMicrocycles(
        sortMicrocycles(
          refreshed,
        ),
      );

      setMessage(
        `Week ${getMicrocycleWeekNumber(
          refreshed.find(
            (item) =>
              item.id ===
              microcycleId,
          ),
          1,
        )} is now the active Today week.`,
      );
    } catch (error) {
      console.error(
        "Failed to activate microcycle:",
        error,
      );

      setMessage(
        "Could not change the active Today week.",
      );
    } finally {
      setSaving(false);
    }
  }

  /*
   * ==========================================================
   * AUTOSAVE CURRENT MICROCYCLE
   * ==========================================================
   *
   * CRITICAL DIFFERENCE FROM THE OLD CODE:
   *
   * We save the selected microcycle.
   *
   * We do NOT always save the starting template.
   */

  async function autosaveWorkout(
    daysToSave = days,
  ) {
    if (
      !mesocycle?.id ||
      !selectedMicrocycleId ||
      !hydrated
    ) {
      return;
    }

    try {
      setSaving(true);

      await db.microcycles.update(
        selectedMicrocycleId,
        {
          days:
            daysToSave as any,
          updatedAt:
            Date.now(),
        },
      );

      /*
       * Keep local microcycle collection synchronized.
       */

      setMicrocycles(
        (current) =>
          current.map(
            (microcycle) =>
              microcycle.id ===
              selectedMicrocycleId
                ? {
                    ...microcycle,
                    days:
                      cloneDays(
                        daysToSave,
                      ),
                    updatedAt:
                      Date.now(),
                  }
                : microcycle,
          ),
      );

      setMessage(
        "Saved",
      );
    } catch (error) {
      console.error(
        "Workout autosave failed:",
        error,
      );

      setMessage(
        "Autosave failed",
      );
    } finally {
      setSaving(false);
    }
  }

  /*
   * ==========================================================
   * DEBOUNCED AUTOSAVE
   * ==========================================================
   *
   * Any plan change starts a 500ms timer.
   */

  useEffect(() => {
    if (
      !hydrated ||
      !mesocycle?.id ||
      !selectedMicrocycleId
    ) {
      return;
    }

    if (
      autosaveTimer.current !==
      null
    ) {
      window.clearTimeout(
        autosaveTimer.current,
      );
    }

    autosaveTimer.current =
      window.setTimeout(() => {
        autosaveWorkout(
          days,
        );
      }, 500);

    return () => {
      if (
        autosaveTimer.current !==
        null
      ) {
        window.clearTimeout(
          autosaveTimer.current,
        );
      }
    };
  }, [
    days,
    hydrated,
    mesocycle?.id,
    selectedMicrocycleId,
  ]);

  /*
   * ==========================================================
   * LOADING
   * ==========================================================
   */

  if (loading) {
    return (
      <div className="hero-card">
        <div
          style={{
            fontSize: "11px",
            fontWeight: 800,
            letterSpacing:
              "0.08em",
            color: "#8d8d96",
          }}
        >
          WORKOUT BUILDER
        </div>

        <div
          style={{
            marginTop: "8px",
          }}
        >
          Loading microcycles...
        </div>
      </div>
    );
  }

  /*
   * ==========================================================
   * NO MESOCYCLE
   * ==========================================================
   */

  if (!mesocycle) {
    return (
      <div className="hero-card">
        <div
          style={{
            fontSize: "11px",
            fontWeight: 800,
            letterSpacing:
              "0.08em",
            color: "#8d8d96",
          }}
        >
          WORKOUT BUILDER
        </div>

        <div
          style={{
            marginTop: "8px",
            fontSize: "18px",
            fontWeight: 800,
          }}
        >
          Create a mesocycle first
        </div>

        <div
          style={{
            marginTop: "10px",
            lineHeight: 1.5,
            opacity: 0.75,
          }}
        >
          Your workout weeks are
          generated from the active
          mesocycle.
        </div>
      </div>
    );
  }

  /*
   * ==========================================================
   * CURRENT DAY
   * ==========================================================
   */

  const currentDay =
    days.find(
      (day) =>
        day.dayNumber ===
        selectedDay,
    );

  /*
   * ==========================================================
   * CURRENT WEEK
   * ==========================================================
   */

  const selectedWeek =
    getSelectedWeekNumber();

  const selectedMicrocycle =
    getSelectedMicrocycle();

  /*
   * ==========================================================
   * CURRENT WEEK VOLUME
   * ==========================================================
   */

  const currentDayVolume =
    MUSCLES.map(
      (muscle) => ({
        muscle,
        volume:
          getWeeklyVolume(
            muscle.id,
          ),
        base:
          getMuscleBaseVolume(
            muscle.id,
          ),
        ceiling:
          getVolumeCeiling(
            muscle.id,
          ),
      }),
    );

  /*
   * ==========================================================
   * EXERCISE PICKER FILTER
   * ==========================================================
   */

  const pickerExercises =
    exercises.filter(
      (exercise) => {
        if (
          exercisePickerMuscle ===
          ""
        ) {
          return true;
        }

        return (
          exercise.primaryMuscle ===
            exercisePickerMuscle ||
          exercise.secondaryMuscle ===
            exercisePickerMuscle
        );
      },
    );

  /*
   * ==========================================================
   * RENDER
   * ==========================================================
   */

  return (
    <div>
      {/* ====================================================
          HEADER
          ==================================================== */}

      <div className="hero-card">
        <div
          style={{
            fontSize: "11px",
            fontWeight: 800,
            letterSpacing:
              "0.08em",
            color: "#8d8d96",
          }}
        >
          WORKOUT BUILDER
        </div>

        <div
          style={{
            marginTop: "5px",
            fontSize: "22px",
            fontWeight: 800,
          }}
        >
          {mesocycle.name}
        </div>

        <div
          style={{
            marginTop: "5px",
            fontSize: "13px",
            opacity: 0.7,
          }}
        >
          Week {selectedWeek} of{" "}
          {mesocycle.durationWeeks}
        </div>

        <div
          style={{
            marginTop: "10px",
            fontSize: "12px",
            opacity: 0.65,
          }}
        >
          {saving
            ? "Saving..."
            : message ===
              "Saved"
            ? "All changes saved"
            : message ||
              "Changes autosave automatically"}
        </div>
      </div>

      {/* ====================================================
          MICROCYCLE / WEEK SELECTOR
          ==================================================== */}

      <div
        className="section"
        style={{
          marginTop: "16px",
        }}
      >
        <div
          style={{
            fontSize: "11px",
            fontWeight: 800,
            letterSpacing:
              "0.08em",
            color: "#8d8d96",
            marginBottom: "10px",
          }}
        >
          MICROCYCLES
        </div>

        <div
          style={{
            display: "grid",
            gap: "8px",
          }}
        >
          {microcycles.map(
            (microcycle) => {
              const week =
                getMicrocycleWeekNumber(
                  microcycle,
                  1,
                );

              const selected =
                microcycle.id ===
                selectedMicrocycleId;

              const active =
                microcycle.active ===
                true;

              const weekDays =
                (microcycle.days ??
                  []) as BuilderDay[];

              const exerciseCount =
                weekDays.reduce(
                  (
                    total,
                    day,
                  ) =>
                    total +
                    (
                      day.exercises ??
                      []
                    ).length,
                  0,
                );

              return (
                <button
                  key={
                    microcycle.id
                  }
                  type="button"
                  onClick={() =>
                    selectMicrocycle(
                      microcycle,
                    )
                  }
                  style={{
                    width: "100%",
                    textAlign:
                      "left",
                    padding:
                      "12px",
                    border:
                      selected
                        ? "2px solid #f5f5f5"
                        : "1px solid #303037",
                    borderRadius:
                      "10px",
                    background:
                      selected
                        ? "#303037"
                        : "#151519",
                    color:
                      "#f5f5f5",
                    cursor:
                      "pointer",
                  }}
                >
                  <div
                    style={{
                      display:
                        "flex",
                      justifyContent:
                        "space-between",
                      alignItems:
                        "center",
                      gap: "10px",
                    }}
                  >
                    <div
                      style={{
                        minWidth:
                          0,
                      }}
                    >
                      <div
                        style={{
                          fontSize:
                            "15px",
                          fontWeight:
                            800,
                        }}
                      >
                        Week {week}
                      </div>

                      <div
                        style={{
                          marginTop:
                            "4px",
                          fontSize:
                            "11px",
                          opacity:
                            0.65,
                        }}
                      >
                        {
                          exerciseCount
                        }{" "}
                        planned{" "}
                        {exerciseCount ===
                        1
                          ? "exercise"
                          : "exercises"}
                      </div>
                    </div>

                    <div
                      style={{
                        display:
                          "flex",
                        flexDirection:
                          "column",
                        alignItems:
                          "flex-end",
                        gap:
                          "4px",
                      }}
                    >
                      {active && (
                        <span
                          style={{
                            fontSize:
                              "9px",
                            fontWeight:
                              800,
                            letterSpacing:
                              "0.05em",
                            opacity:
                              0.8,
                          }}
                        >
                          TODAY
                        </span>
                      )}

                      {selected && (
                        <span
                          style={{
                            fontSize:
                              "9px",
                            fontWeight:
                              800,
                            opacity:
                              0.8,
                          }}
                        >
                          EDITING
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            },
          )}
        </div>

        {/* ==================================================
            ACTIVE TODAY WEEK
            ================================================== */}

        {selectedMicrocycleId !==
          null &&
          selectedMicrocycle &&
          selectedMicrocycle.active !==
            true && (
            <button
              type="button"
              className="primary-button"
              style={{
                width:
                  "100%",
                marginTop:
                  "10px",
              }}
              onClick={() =>
                setAsTodayWeek(
                  selectedMicrocycleId,
                )
              }
            >
              Make Week{" "}
              {selectedWeek}{" "}
              Today's Plan
            </button>
          )}

        {selectedMicrocycle?.active ===
          true && (
          <div
            className="empty-card"
            style={{
              marginTop:
                "10px",
              padding:
                "10px",
              fontSize:
                "11px",
              lineHeight:
                1.4,
            }}
          >
            This is the microcycle
            currently designated for
            Today.
            <br />
            Actual workout performance
            is stored separately from
            this plan.
          </div>
        )}
      </div>

      {/* ====================================================
          WEEK VOLUME
          ==================================================== */}

      <div
        className="section"
        style={{
          marginTop: "16px",
        }}
      >
        <div
          style={{
            fontSize: "11px",
            fontWeight: 800,
            letterSpacing:
              "0.08em",
            color: "#8d8d96",
            marginBottom: "10px",
          }}
        >
          WEEK {selectedWeek} VOLUME
        </div>

        <div
          style={{
            display:
              "grid",
            gap: "6px",
          }}
        >
          {currentDayVolume.map(
            ({
              muscle,
              volume,
              base,
              ceiling,
            }) => {
              const priority =
                mesocycle.specializationMuscles.includes(
                  muscle.id,
                );

              return (
                <div
                  key={
                    muscle.id
                  }
                  className="empty-card"
                  style={{
                    padding:
                      "9px 11px",
                  }}
                >
                  <div
                    style={{
                      display:
                        "flex",
                      justifyContent:
                        "space-between",
                      alignItems:
                        "center",
                    }}
                  >
                    <span
                      style={{
                        fontSize:
                          "12px",
                        fontWeight:
                          700,
                      }}
                    >
                      {
                        muscle.name
                      }

                      {priority &&
                        " • Priority"}
                    </span>

                    <span
                      style={{
                        fontSize:
                          "12px",
                        fontWeight:
                          800,
                      }}
                    >
                      {volume} /{" "}
                      {ceiling}
                    </span>
                  </div>

                  <div
                    style={{
                      marginTop:
                        "3px",
                      fontSize:
                        "10px",
                      opacity:
                        0.55,
                    }}
                  >
                    Base:{" "}
                    {base}{" "}
                    effective
                    sets
                  </div>
                </div>
              );
            },
          )}
        </div>
      </div>

      {/* ====================================================
          DAY SELECTOR
          ==================================================== */}

      <div
        className="section"
        style={{
          marginTop: "16px",
        }}
      >
        <div
          style={{
            fontSize: "11px",
            fontWeight: 800,
            letterSpacing:
              "0.08em",
            color: "#8d8d96",
            marginBottom: "10px",
          }}
        >
          WEEK {selectedWeek}
        </div>

        <div
          style={{
            display:
              "grid",
            gridTemplateColumns:
              "repeat(7, 1fr)",
            gap: "5px",
          }}
        >
          {days.map(
            (day) => (
              <button
                key={
                  day.dayNumber
                }
                type="button"
                onClick={() => {
                  setSelectedDay(
                    day.dayNumber,
                  );

                  setExpandedExerciseId(
                    null,
                  );

                  setShowExercisePicker(
                    false,
                  );
                }}
                style={{
                  border:
                    selectedDay ===
                    day.dayNumber
                      ? "2px solid #f5f5f5"
                      : "1px solid #303037",
                  borderRadius:
                    "9px",
                  padding:
                    "8px 3px",
                  background:
                    selectedDay ===
                    day.dayNumber
                      ? "#303037"
                      : "#151519",
                  color:
                    "#f5f5f5",
                  cursor:
                    "pointer",
                  minWidth:
                    0,
                }}
              >
                <div
                  style={{
                    fontSize:
                      "10px",
                    fontWeight:
                      800,
                  }}
                >
                  {
                    day.dayNumber
                  }
                </div>

                <div
                  style={{
                    marginTop:
                      "3px",
                    fontSize:
                      "8px",
                    opacity:
                      day.isRestDay
                        ? 0.55
                        : 0.8,
                  }}
                >
                  {day.isRestDay
                    ? "REST"
                    : "TRAIN"}
                </div>
              </button>
            ),
          )}
        </div>
      </div>

      {/* ====================================================
          DAY SETTINGS
          ==================================================== */}

      {currentDay && (
        <div
          className="hero-card"
          style={{
            marginTop:
              "14px",
          }}
        >
          <div
            style={{
              display:
                "flex",
              justifyContent:
                "space-between",
              alignItems:
                "center",
              gap: "10px",
            }}
          >
            <div
              style={{
                flex: 1,
              }}
            >
              <div
                style={{
                  fontSize:
                    "11px",
                  fontWeight:
                    800,
                  letterSpacing:
                    "0.08em",
                  color:
                    "#8d8d96",
                }}
              >
                DAY{" "}
                {
                  selectedDay
                }
              </div>

              <input
                value={
                  currentDay.name
                }
                onChange={(
                  event,
                ) =>
                  updateDayName(
                    selectedDay,
                    event.target
                      .value,
                  )
                }
                style={{
                  width:
                    "100%",
                  marginTop:
                    "6px",
                  background:
                    "transparent",
                  border:
                    "none",
                  borderBottom:
                    "1px solid #303037",
                  color:
                    "#f5f5f5",
                  fontSize:
                    "18px",
                  fontWeight:
                    800,
                  padding:
                    "4px 0",
                  outline:
                    "none",
                }}
              />
            </div>

            <button
              type="button"
              className="selection-button"
              onClick={() =>
                toggleRestDay(
                  selectedDay,
                )
              }
            >
              {currentDay.isRestDay
                ? "Make Training Day"
                : "Rest Day"}
            </button>
          </div>

          {/* ==============================================
              COPY DAY
              ============================================== */}

          <div
            style={{
              marginTop:
                "14px",
              paddingTop:
                "14px",
              borderTop:
                "1px solid #303037",
            }}
          >
            <div
              style={{
                fontSize:
                  "11px",
                fontWeight:
                  800,
                letterSpacing:
                  "0.08em",
                color:
                  "#8d8d96",
                marginBottom:
                  "8px",
              }}
            >
              COPY FROM ANOTHER
              DAY
            </div>

            <select
              value=""
              onChange={(
                event,
              ) => {
                const sourceDayNumber =
                  Number(
                    event.target
                      .value,
                  );

                if (
                  !sourceDayNumber
                ) {
                  return;
                }

                copyDayExercises(
                  sourceDayNumber,
                  selectedDay,
                );
              }}
              style={{
                width:
                  "100%",
                background:
                  "#151519",
                border:
                  "1px solid #303037",
                borderRadius:
                  "8px",
                color:
                  "#f5f5f5",
                padding:
                  "10px",
              }}
            >
              <option value="">
                Select a day
                to copy…
              </option>

              {days
                .filter(
                  (day) =>
                    day.dayNumber !==
                      selectedDay &&
                    !day.isRestDay &&
                    day.exercises
                      .length >
                      0,
                )
                .map(
                  (day) => (
                    <option
                      key={
                        day.dayNumber
                      }
                      value={
                        day.dayNumber
                      }
                    >
                      Copy{" "}
                      {day.name}{" "}
                      (
                      {
                        day
                          .exercises
                          .length
                      }{" "}
                      exercise
                      {day
                        .exercises
                        .length ===
                      1
                        ? ""
                        : "s"}
                      )
                    </option>
                  ),
                )}
            </select>

            {days.filter(
              (day) =>
                day.dayNumber !==
                  selectedDay &&
                !day.isRestDay &&
                day.exercises
                  .length > 0,
            ).length ===
              0 && (
              <div
                style={{
                  marginTop:
                    "6px",
                  fontSize:
                    "11px",
                  opacity: 0.6,
                }}
              >
                No other
                built-out
                training days
                yet.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ====================================================
          REST DAY
          ==================================================== */}

      {currentDay?.isRestDay && (
        <div
          className="empty-card"
          style={{
            marginTop:
              "14px",
          }}
        >
          <div
            style={{
              fontSize:
                "16px",
              fontWeight:
                800,
              marginBottom:
                "6px",
            }}
          >
            Rest Day
          </div>

          <div
            style={{
              opacity:
                0.7,
              lineHeight:
                1.45,
            }}
          >
            No exercises are
            scheduled for this
            day.
          </div>
        </div>
      )}

      {/* ====================================================
          TRAINING DAY
          ==================================================== */}

      {currentDay &&
        !currentDay.isRestDay && (
          <>
            {/* ==============================================
                ADD EXERCISE
                ============================================== */}

            <div
              className="section"
              style={{
                marginTop:
                  "18px",
              }}
            >
              <button
                type="button"
                className="primary-button"
                onClick={() => {
                  setExpandedExerciseId(
                    null,
                  );

                  setShowExercisePicker(
                    (current) =>
                      !current,
                  );
                }}
              >
                {showExercisePicker
                  ? "Close Exercise Picker"
                  : "+ Add Exercise"}
              </button>

              {showExercisePicker && (
                <div
                  className="hero-card"
                  style={{
                    marginTop:
                      "10px",
                  }}
                >
                  <div
                    style={{
                      fontSize:
                        "12px",
                      fontWeight:
                        800,
                      marginBottom:
                        "8px",
                    }}
                  >
                    Choose Body Part
                  </div>

                  <select
                    value={
                      exercisePickerMuscle
                    }
                    onChange={(
                      event,
                    ) =>
                      setExercisePickerMuscle(
                        event.target
                          .value,
                      )
                    }
                    style={{
                      width:
                        "100%",
                      background:
                        "#151519",
                      border:
                        "1px solid #303037",
                      borderRadius:
                        "8px",
                      color:
                        "#f5f5f5",
                      padding:
                        "10px",
                      marginBottom:
                        "10px",
                    }}
                  >
                    <option value="">
                      All Body Parts
                    </option>

                    {MUSCLES.map(
                      (
                        muscle,
                      ) => (
                        <option
                          key={
                            muscle.id
                          }
                          value={
                            muscle.id
                          }
                        >
                          {
                            muscle.name
                          }
                        </option>
                      ),
                    )}
                  </select>

                  <div
                    style={{
                      display:
                        "grid",
                      gap:
                        "7px",
                    }}
                  >
                    {pickerExercises.length ===
                    0 ? (
                      <div className="empty-card">
                        No exercises
                        found for
                        this body
                        part.
                      </div>
                    ) : (
                      pickerExercises.map(
                        (
                          exercise,
                        ) => {
                          const alreadyAdded =
                            currentDay.exercises.some(
                              (
                                item,
                              ) =>
                                item.exerciseId ===
                                exercise.id,
                            );

                          return (
                            <button
                              key={
                                exercise.id
                              }
                              type="button"
                              className="selection-button"
                              disabled={
                                alreadyAdded
                              }
                              onClick={() =>
                                addExerciseToDay(
                                  exercise.id as number,
                                )
                              }
                              style={{
                                textAlign:
                                  "left",
                                opacity:
                                  alreadyAdded
                                    ? 0.45
                                    : 1,
                              }}
                            >
                              <div
                                style={{
                                  fontWeight:
                                    700,
                                }}
                              >
                                {
                                  exercise.name
                                }
                              </div>

                              {exercise.description && (
                                <div
                                  style={{
                                    marginTop:
                                      "3px",
                                    fontSize:
                                      "11px",
                                    opacity:
                                      0.65,
                                  }}
                                >
                                  {
                                    exercise.description
                                  }
                                </div>
                              )}

                              {alreadyAdded && (
                                <div
                                  style={{
                                    marginTop:
                                      "4px",
                                    fontSize:
                                      "10px",
                                  }}
                                >
                                  Already
                                  added
                                </div>
                              )}
                            </button>
                          );
                        },
                      )
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* ==============================================
                EXERCISES
                ============================================== */}

            <div
              className="section"
              style={{
                marginTop:
                  "18px",
              }}
            >
              <div
                style={{
                  display:
                    "flex",
                  justifyContent:
                    "space-between",
                  alignItems:
                    "center",
                  marginBottom:
                    "10px",
                }}
              >
                <div>
                  <div
                    style={{
                      fontSize:
                        "11px",
                      fontWeight:
                        800,
                      letterSpacing:
                        "0.08em",
                      color:
                        "#8d8d96",
                    }}
                  >
                    PLANNED EXERCISES
                  </div>

                  <div
                    style={{
                      fontSize:
                        "22px",
                      fontWeight:
                        800,
                      marginTop:
                        "3px",
                    }}
                  >
                    {
                      currentDay
                        .exercises
                        .length
                    }
                  </div>
                </div>
              </div>

              {currentDay.exercises
                .length ===
              0 ? (
                <div
                  className="empty-card"
                >
                  <div
                    style={{
                      fontWeight:
                        700,
                      marginBottom:
                        "5px",
                    }}
                  >
                    No exercises
                    programmed
                  </div>

                  <div
                    style={{
                      opacity:
                        0.7,
                      lineHeight:
                        1.45,
                    }}
                  >
                    Add an exercise
                    above to build
                    this week's
                    planned workout.
                  </div>
                </div>
              ) : (
                <div
                  style={{
                    display:
                      "grid",
                    gap:
                      "10px",
                  }}
                >
                  {currentDay.exercises
                    .slice()
                    .sort(
                      (a, b) =>
                        a.order -
                        b.order,
                    )
                    .map(
                      (
                        exercise,
                      ) => {
                        const definition =
                          getExerciseDefinition(
                            exercise.exerciseId,
                          );

                        if (!definition) {
                          return null;
                        }

                        const key =
                          `${currentDay.dayNumber}-${exercise.exerciseId}`;

                        const isExpanded =
                          expandedExerciseId ===
                          exercise.exerciseId;

                        const isProgrammed =
                          programmedExercises.has(
                            key,
                          );

                        /*
                         * ==================================
                         * COMPACT PROGRAMMED LINE
                         * ==================================
                         */

                        if (
                          isProgrammed &&
                          !isExpanded
                        ) {
                          return (
                            <div
                              key={
                                exercise.exerciseId
                              }
                              className="empty-card"
                              style={{
                                padding:
                                  "12px",
                              }}
                            >
                              <div
                                style={{
                                  display:
                                    "flex",
                                  justifyContent:
                                    "space-between",
                                  alignItems:
                                    "center",
                                  gap:
                                    "10px",
                                }}
                              >
                                <div
                                  style={{
                                    minWidth:
                                      0,
                                    flex:
                                      1,
                                  }}
                                >
                                  <div
                                    style={{
                                      fontWeight:
                                        800,
                                      fontSize:
                                        "14px",
                                    }}
                                  >
                                    {
                                      definition.name
                                    }
                                  </div>

                                  <div
                                    style={{
                                      marginTop:
                                        "4px",
                                      fontSize:
                                        "11px",
                                      color:
                                        "#8d8d96",
                                    }}
                                  >
                                    {
                                      exercise.plannedSets
                                    }{" "}
                                    {exercise.plannedSets ===
                                    1
                                      ? "set"
                                      : "sets"}{" "}
                                    ·{" "}
                                    {
                                      exercise.plannedRir
                                    }{" "}
                                    RIR
                                    {exercise.plannedWeight !==
                                      undefined &&
                                      ` · ${exercise.plannedWeight} lb`}
                                    {exercise.plannedReps !==
                                      undefined &&
                                      ` × ${exercise.plannedReps}`}
                                  </div>
                                </div>

                                <div
                                  style={{
                                    display:
                                      "flex",
                                    gap:
                                      "6px",
                                  }}
                                >
                                  <button
                                    type="button"
                                    className="selection-button"
                                    onClick={() =>
                                      editProgrammedExercise(
                                        currentDay.dayNumber,
                                        exercise.exerciseId,
                                      )
                                    }
                                  >
                                    Edit
                                  </button>

                                  <button
                                    type="button"
                                    className="selection-button"
                                    onClick={() =>
                                      removeExercise(
                                        currentDay.dayNumber,
                                        exercise.exerciseId,
                                      )
                                    }
                                  >
                                    Remove
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        }

                        /*
                         * ==================================
                         * LARGE CONFIGURATION PANEL
                         * ==================================
                         */

                        return (
                          <div
                            key={
                              exercise.exerciseId
                            }
                            className="hero-card"
                            style={{
                              marginBottom:
                                "4px",
                            }}
                          >
                            <div
                              style={{
                                display:
                                  "flex",
                                justifyContent:
                                  "space-between",
                                alignItems:
                                  "flex-start",
                                gap:
                                  "10px",
                              }}
                            >
                              <div>
                                <div
                                  style={{
                                    fontSize:
                                      "11px",
                                    fontWeight:
                                      800,
                                    letterSpacing:
                                      "0.08em",
                                    color:
                                      "#8d8d96",
                                  }}
                                >
                                  PLANNED EXERCISE
                                </div>

                                <div
                                  style={{
                                    fontSize:
                                      "18px",
                                    fontWeight:
                                      800,
                                    marginTop:
                                      "5px",
                                  }}
                                >
                                  {
                                    definition.name
                                  }
                                </div>
                              </div>

                              <button
                                type="button"
                                className="selection-button"
                                onClick={() =>
                                  removeExercise(
                                    currentDay.dayNumber,
                                    exercise.exerciseId,
                                  )
                                }
                              >
                                Remove
                              </button>
                            </div>

                            {/* ============================
                                CHANGE EXERCISE
                                ============================ */}

                            <div
                              style={{
                                marginTop:
                                  "14px",
                              }}
                            >
                              <div
                                style={{
                                  fontSize:
                                    "12px",
                                  fontWeight:
                                    800,
                                  marginBottom:
                                    "8px",
                                }}
                              >
                                Change
                                Exercise
                              </div>

                              <select
                                value=""
                                onChange={(
                                  event,
                                ) => {
                                  const newExerciseId =
                                    Number(
                                      event
                                        .target
                                        .value,
                                    );

                                  if (
                                    !newExerciseId
                                  ) {
                                    return;
                                  }

                                  swapDayExercise(
                                    currentDay.dayNumber,
                                    exercise.exerciseId,
                                    newExerciseId,
                                  );
                                }}
                                style={{
                                  width:
                                    "100%",
                                  background:
                                    "#151519",
                                  border:
                                    "1px solid #303037",
                                  borderRadius:
                                    "8px",
                                  color:
                                    "#f5f5f5",
                                  padding:
                                    "10px",
                                }}
                              >
                                <option value="">
                                  Keep{" "}
                                  {
                                    definition.name
                                  }
                                </option>

                                {exercises
                                  .filter(
                                    (
                                      candidate,
                                    ) =>
                                      candidate.id !==
                                      exercise.exerciseId,
                                  )
                                  .slice()
                                  .sort(
                                    (
                                      a,
                                      b,
                                    ) =>
                                      a.name.localeCompare(
                                        b.name,
                                      ),
                                  )
                                  .map(
                                    (
                                      candidate,
                                    ) => {
                                      const alreadyInDay =
                                        currentDay.exercises.some(
                                          (
                                            item,
                                          ) =>
                                            item.exerciseId ===
                                            candidate.id,
                                        );

                                      const maxSets =
                                        getMaximumSetsForExercise(
                                          candidate.id as number,
                                          days,
                                          currentDay.dayNumber,
                                          exercise.exerciseId,
                                        );

                                      const disabled =
                                        alreadyInDay ||
                                        maxSets <
                                          1;

                                      let label =
                                        candidate.name;

                                      if (
                                        alreadyInDay
                                      ) {
                                        label +=
                                          " (already in this day)";
                                      } else if (
                                        maxSets <
                                        1
                                      ) {
                                        label +=
                                          " (set allowance used)";
                                      }

                                      return (
                                        <option
                                          key={
                                            candidate.id
                                          }
                                          value={
                                            candidate.id
                                          }
                                          disabled={
                                            disabled
                                          }
                                        >
                                          {
                                            label
                                          }
                                        </option>
                                      );
                                    },
                                  )}
                              </select>
                            </div>

                            {/* ============================
                                VOLUME CONTRIBUTION
                                ============================ */}

                            <div
                              className="empty-card"
                              style={{
                                marginTop:
                                  "12px",
                              }}
                            >
                              <div
                                style={{
                                  fontSize:
                                    "11px",
                                  fontWeight:
                                    800,
                                  letterSpacing:
                                    "0.05em",
                                  color:
                                    "#8d8d96",
                                }}
                              >
                                VOLUME
                              </div>

                              <div
                                style={{
                                  marginTop:
                                    "6px",
                                  fontSize:
                                    "12px",
                                  lineHeight:
                                    1.5,
                                }}
                              >
                                Primary:{" "}
                                <strong>
                                  {
                                    MUSCLES.find(
                                      (
                                        muscle,
                                      ) =>
                                        muscle.id ===
                                        definition.primaryMuscle,
                                    )?.name ??
                                    definition.primaryMuscle
                                  }
                                </strong>

                                {definition.secondaryMuscle && (
                                  <>
                                    {" "}
                                    · Secondary:{" "}
                                    <strong>
                                      {
                                        MUSCLES.find(
                                          (
                                            muscle,
                                          ) =>
                                            muscle.id ===
                                            definition.secondaryMuscle,
                                        )?.name ??
                                        definition.secondaryMuscle
                                      }
                                    </strong>{" "}
                                    (½ set)
                                  </>
                                )}
                              </div>
                            </div>

                            {/* ============================
                                TARGET SETTINGS
                                ============================ */}

                            <div
                              style={{
                                marginTop:
                                  "14px",
                              }}
                            >
                              <div
                                style={{
                                  fontSize:
                                    "12px",
                                  fontWeight:
                                    800,
                                  marginBottom:
                                    "8px",
                                }}
                              >
                                Planned
                              </div>

                              <div
                                style={{
                                  display:
                                    "grid",
                                  gridTemplateColumns:
                                    "1fr 1fr",
                                  gap:
                                    "10px",
                                }}
                              >
                                <EditableNumber
                                  label="Sets"
                                  value={
                                    exercise.plannedSets
                                  }
                                  onChange={(
                                    value,
                                  ) => {
                                    const max =
                                      getMaximumSetsForExercise(
                                        exercise.exerciseId,
                                        days,
                                        currentDay.dayNumber,
                                        exercise.exerciseId,
                                      );

                                    const safe =
                                      Math.max(
                                        1,
                                        Math.min(
                                          Math.round(
                                            value,
                                          ),
                                          Math.max(
                                            1,
                                            max,
                                          ),
                                        ),
                                      );

                                    updateDayExercise(
                                      currentDay.dayNumber,
                                      exercise.exerciseId,
                                      {
                                        plannedSets:
                                          safe,
                                      },
                                    );
                                  }}
                                  onBlur={() => {}}
                                />

                                <EditableNumber
                                  label="RIR"
                                  value={
                                    exercise.plannedRir
                                  }
                                  onChange={(
                                    value,
                                  ) =>
                                    updateDayExercise(
                                      currentDay.dayNumber,
                                      exercise.exerciseId,
                                      {
                                        plannedRir:
                                          Math.max(
                                            0,
                                            Math.min(
                                              5,
                                              value,
                                            ),
                                          ),
                                      },
                                    )
                                  }
                                  onBlur={() => {}}
                                />

                                <EditableNumber
                                  label="Weight"
                                  value={
                                    exercise.plannedWeight
                                  }
                                  onChange={(
                                    value,
                                  ) =>
                                    updateDayExercise(
                                      currentDay.dayNumber,
                                      exercise.exerciseId,
                                      {
                                        plannedWeight:
                                          value,
                                      },
                                    )
                                  }
                                  onBlur={() => {}}
                                />

                                <EditableNumber
                                  label="Reps"
                                  value={
                                    exercise.plannedReps
                                  }
                                  onChange={(
                                    value,
                                  ) =>
                                    updateDayExercise(
                                      currentDay.dayNumber,
                                      exercise.exerciseId,
                                      {
                                        plannedReps:
                                          Math.max(
                                            exercise.minReps,
                                            Math.min(
                                              exercise.maxReps,
                                              Math.round(
                                                value,
                                              ),
                                            ),
                                          ),
                                      }
                                    )
                                  }
                                  onBlur={() => {}}
                                />
                              </div>
                            </div>

                            {/* ============================
                                REP RANGE
                                ============================ */}

                            <div
                              className="empty-card"
                              style={{
                                marginTop:
                                  "12px",
                              }}
                            >
                              <div
                                style={{
                                  fontSize:
                                    "11px",
                                  fontWeight:
                                    800,
                                  color:
                                    "#8d8d96",
                                }}
                              >
                                REP RANGE
                              </div>

                              <div
                                style={{
                                  display:
                                    "grid",
                                  gridTemplateColumns:
                                    "1fr 1fr",
                                  gap:
                                    "10px",
                                  marginTop:
                                    "8px",
                                }}
                              >
                                <EditableNumber
                                  label="Minimum"
                                  value={
                                    exercise.minReps
                                  }
                                  onChange={(
                                    value,
                                  ) =>
                                    updateDayExercise(
                                      currentDay.dayNumber,
                                      exercise.exerciseId,
                                      {
                                        minReps:
                                          Math.max(
                                            1,
                                            Math.round(
                                              value,
                                            ),
                                          ),
                                      }
                                    )
                                  }
                                  onBlur={() => {}}
                                />

                                <EditableNumber
                                  label="Maximum"
                                  value={
                                    exercise.maxReps
                                  }
                                  onChange={(
                                    value,
                                  ) =>
                                    updateDayExercise(
                                      currentDay.dayNumber,
                                      exercise.exerciseId,
                                      {
                                        maxReps:
                                          Math.max(
                                            exercise.minReps,
                                            Math.round(
                                              value,
                                            ),
                                          ),
                                      }
                                    )
                                  }
                                  onBlur={() => {}}
                                />
                              </div>
                            </div>

                            {/* ============================
                                PROGRESSION
                                ============================ */}

                            <div
                              className="empty-card"
                              style={{
                                marginTop:
                                  "12px",
                              }}
                            >
                              <div
                                style={{
                                  fontSize:
                                    "11px",
                                  fontWeight:
                                    800,
                                  color:
                                    "#8d8d96",
                                }}
                              >
                                PROGRESSION
                              </div>

                              <div
                                style={{
                                  display:
                                    "grid",
                                  gridTemplateColumns:
                                    "1fr 1fr",
                                  gap:
                                    "10px",
                                  marginTop:
                                    "8px",
                                }}
                              >
                                <EditableNumber
                                  label="Weight Increase"
                                  value={
                                    exercise.weightProgression
                                  }
                                  onChange={(
                                    value,
                                  ) =>
                                    updateDayExercise(
                                      currentDay.dayNumber,
                                      exercise.exerciseId,
                                      {
                                        weightProgression:
                                          Math.max(
                                            0,
                                            value,
                                          ),
                                      }
                                    )
                                  }
                                  onBlur={() => {}}
                                />

                                <EditableNumber
                                  label="Rep Increase"
                                  value={
                                    exercise.repProgression
                                  }
                                  onChange={(
                                    value,
                                  ) =>
                                    updateDayExercise(
                                      currentDay.dayNumber,
                                      exercise.exerciseId,
                                      {
                                        repProgression:
                                          Math.max(
                                            0,
                                            value,
                                          ),
                                      }
                                    )
                                  }
                                  onBlur={() => {}}
                                />
                              </div>
                            </div>

                            {/* ============================
                                NOTES
                                ============================ */}

                            <div
                              className="empty-card"
                              style={{
                                marginTop:
                                  "12px",
                              }}
                            >
                              <div
                                style={{
                                  fontSize:
                                    "11px",
                                  fontWeight:
                                    800,
                                  color:
                                    "#8d8d96",
                                }}
                              >
                                PLANNED NOTES
                              </div>

                              <textarea
                                value={
                                  exercise.notes ??
                                  ""
                                }
                                onChange={(
                                  event,
                                ) =>
                                  updateDayExercise(
                                    currentDay.dayNumber,
                                    exercise.exerciseId,
                                    {
                                      notes:
                                        event
                                          .target
                                          .value,
                                    },
                                  )
                                }
                                placeholder="Optional notes for this planned exercise"
                                style={{
                                  width:
                                    "100%",
                                  minHeight:
                                    "70px",
                                  marginTop:
                                    "8px",
                                  padding:
                                    "10px",
                                  border:
                                    "1px solid #303037",
                                  borderRadius:
                                    "8px",
                                  background:
                                    "#1c1c21",
                                  color:
                                    "#f5f5f5",
                                  fontSize:
                                    "13px",
                                  resize:
                                    "vertical",
                                }}
                              />
                            </div>

                            {/* ============================
                                PROGRAM IT
                                ============================ */}

                            <button
                              type="button"
                              className="primary-button"
                              style={{
                                width:
                                  "100%",
                                marginTop:
                                  "14px",
                              }}
                              onClick={() =>
                                programExercise(
                                  currentDay.dayNumber,
                                  exercise.exerciseId,
                                )
                              }
                            >
                              PROGRAM IT
                            </button>
                          </div>
                        );
                      },
                    )}
                </div>
              )}
            </div>

            {/* ==============================================
                WEEK PLAN STATUS
                ============================================== */}

            <div
              className="section"
              style={{
                marginTop:
                  "24px",
              }}
            >
              <div
                className="empty-card"
              >
                <div
                  style={{
                    fontSize:
                      "11px",
                    fontWeight:
                      800,
                    letterSpacing:
                      "0.08em",
                    color:
                      "#8d8d96",
                  }}
                >
                  PLANNED VS ACTUAL
                </div>

                <div
                  style={{
                    marginTop:
                      "7px",
                    fontSize:
                      "13px",
                    lineHeight:
                      1.5,
                  }}
                >
                  This week defines the
                  planned workout only.
                  Actual weights, reps,
                  RIR, and completed sets
                  will be recorded by the
                  Today workout system and
                  stored separately.
                </div>
              </div>
            </div>
/* ============================================================
   EXERCISES
============================================================ */

            <div
              className="section"
              style={{
                marginTop:
                  "18px",
              }}
            >
              <div
                style={{
                  display:
                    "flex",
                  justifyContent:
                    "space-between",
                  alignItems:
                    "center",
                  marginBottom:
                    "10px",
                }}
              >
                <div>
                  <div
                    style={{
                      fontSize:
                        "11px",
                      fontWeight:
                        800,
                      letterSpacing:
                        "0.08em",
                      color:
                        "#8d8d96",
                    }}
                  >
                    EXERCISES
                  </div>

                  <div
                    style={{
                      fontSize:
                        "22px",
                      fontWeight:
                        800,
                      marginTop:
                        "3px",
                    }}
                  >
                    {
                      currentDay
                        .exercises
                        .length
                    }
                  </div>
                </div>
              </div>

              {currentDay.exercises
                .length === 0 ? (
                <div
                  className="empty-card"
                >
                  <div
                    style={{
                      fontWeight:
                        700,
                      marginBottom:
                        "5px",
                    }}
                  >
                    No exercises
                    programmed
                  </div>

                  <div
                    style={{
                      opacity:
                        0.7,
                      lineHeight:
                        1.45,
                    }}
                  >
                    Add an exercise
                    above to build
                    this workout.
                  </div>
                </div>
              ) : (
                <div
                  style={{
                    display:
                      "grid",
                    gap: "10px",
                  }}
                >
                  {currentDay.exercises
                    .slice()
                    .sort(
                      (a, b) =>
                        a.order -
                        b.order,
                    )
                    .map(
                      (
                        exercise,
                      ) => {
                        const definition =
                          getExerciseDefinition(
                            exercise.exerciseId,
                          );

                        if (!definition) {
                          return null;
                        }

                        const key =
                          `${currentDay.dayNumber}-${exercise.exerciseId}`;

                        const isExpanded =
                          expandedExerciseId ===
                          exercise.exerciseId;

                        const isProgrammed =
                          programmedExercises.has(
                            key,
                          );

                        /*
                         * ==================================
                         * COMPACT PROGRAMMED LINE
                         * ==================================
                         */

                        if (
                          isProgrammed &&
                          !isExpanded
                        ) {
                          return (
                            <div
                              key={
                                exercise.exerciseId
                              }
                              className="empty-card"
                              style={{
                                padding:
                                  "12px",
                              }}
                            >
                              <div
                                style={{
                                  display:
                                    "flex",
                                  justifyContent:
                                    "space-between",
                                  alignItems:
                                    "center",
                                  gap:
                                    "10px",
                                }}
                              >
                                <div
                                  style={{
                                    minWidth:
                                      0,
                                    flex:
                                      1,
                                  }}
                                >
                                  <div
                                    style={{
                                      fontWeight:
                                        800,
                                      fontSize:
                                        "14px",
                                    }}
                                  >
                                    {
                                      definition.name
                                    }
                                  </div>

                                  <div
                                    style={{
                                      marginTop:
                                        "4px",
                                      fontSize:
                                        "11px",
                                      color:
                                        "#8d8d96",
                                    }}
                                  >
                                    {
                                      exercise.plannedSets
                                    }{" "}
                                    {exercise.plannedSets ===
                                    1
                                      ? "set"
                                      : "sets"}{" "}
                                    ·{" "}
                                    {
                                      exercise.plannedRir
                                    }{" "}
                                    RIR
                                    {exercise.plannedWeight !==
                                      undefined &&
                                      ` · ${exercise.plannedWeight} lb`}
                                    {exercise.plannedReps !==
                                      undefined &&
                                      ` × ${exercise.plannedReps}`}
                                  </div>
                                </div>

                                <div
                                  style={{
                                    display:
                                      "flex",
                                    gap:
                                      "6px",
                                  }}
                                >
                                  <button
                                    type="button"
                                    className="selection-button"
                                    onClick={() =>
                                      editProgrammedExercise(
                                        currentDay.dayNumber,
                                        exercise.exerciseId,
                                      )
                                    }
                                  >
                                    Edit
                                  </button>

                                  <button
                                    type="button"
                                    className="selection-button"
                                    onClick={() =>
                                      removeExercise(
                                        currentDay.dayNumber,
                                        exercise.exerciseId,
                                      )
                                    }
                                  >
                                    Remove
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        }

                        /*
                         * ==================================
                         * LARGE CONFIGURATION PANEL
                         * ==================================
                         */

                        return (
                          <div
                            key={
                              exercise.exerciseId
                            }
                            className="hero-card"
                            style={{
                              marginBottom:
                                "4px",
                            }}
                          >
                            <div
                              style={{
                                display:
                                  "flex",
                                justifyContent:
                                  "space-between",
                                alignItems:
                                  "flex-start",
                                gap:
                                  "10px",
                              }}
                            >
                              <div>
                                <div
                                  style={{
                                    fontSize:
                                      "11px",
                                    fontWeight:
                                      800,
                                    letterSpacing:
                                      "0.08em",
                                    color:
                                      "#8d8d96",
                                  }}
                                >
                                  EXERCISE
                                </div>

                                <div
                                  style={{
                                    fontSize:
                                      "18px",
                                    fontWeight:
                                      800,
                                    marginTop:
                                      "5px",
                                  }}
                                >
                                  {
                                    definition.name
                                  }
                                </div>
                              </div>

                              <button
                                type="button"
                                className="selection-button"
                                onClick={() =>
                                  removeExercise(
                                    currentDay.dayNumber,
                                    exercise.exerciseId,
                                  )
                                }
                              >
                                Remove
                              </button>
                            </div>

                            {/* ============================
                                CHANGE EXERCISE
                                ============================ */}

                            <div
                              style={{
                                marginTop:
                                  "14px",
                              }}
                            >
                              <div
                                style={{
                                  fontSize:
                                    "12px",
                                  fontWeight:
                                    800,
                                  marginBottom:
                                    "8px",
                                }}
                              >
                                Change
                                Exercise
                              </div>

                              <select
                                value=""
                                onChange={(
                                  event,
                                ) => {
                                  const newExerciseId =
                                    Number(
                                      event
                                        .target
                                        .value,
                                    );

                                  if (
                                    !newExerciseId
                                  ) {
                                    return;
                                  }

                                  swapDayExercise(
                                    currentDay.dayNumber,
                                    exercise.exerciseId,
                                    newExerciseId,
                                  );
                                }}
                                style={{
                                  width:
                                    "100%",
                                  background:
                                    "#151519",
                                  border:
                                    "1px solid #303037",
                                  borderRadius:
                                    "8px",
                                  color:
                                    "#f5f5f5",
                                  padding:
                                    "10px",
                                }}
                              >
                                <option value="">
                                  Keep{" "}
                                  {
                                    definition.name
                                  }
                                </option>

                                {exercises
                                  .filter(
                                    (
                                      candidate,
                                    ) =>
                                      candidate.id !==
                                      exercise.exerciseId,
                                  )
                                  .slice()
                                  .sort(
                                    (
                                      a,
                                      b,
                                    ) =>
                                      a.name.localeCompare(
                                        b.name,
                                      ),
                                  )
                                  .map(
                                    (
                                      candidate,
                                    ) => {
                                      const alreadyInDay =
                                        currentDay.exercises.some(
                                          (
                                            item,
                                          ) =>
                                            item.exerciseId ===
                                            candidate.id,
                                        );

                                      const maxSets =
                                        getMaximumSetsForExercise(
                                          candidate.id as number,
                                          days,
                                          currentDay.dayNumber,
                                          exercise.exerciseId,
                                        );

                                      const disabled =
                                        alreadyInDay ||
                                        maxSets <
                                          1;

                                      let label =
                                        candidate.name;

                                      if (
                                        alreadyInDay
                                      ) {
                                        label +=
                                          " (already in this day)";
                                      } else if (
                                        maxSets <
                                        1
                                      ) {
                                        label +=
                                          " (set allowance used)";
                                      }

                                      return (
                                        <option
                                          key={
                                            candidate.id
                                          }
                                          value={
                                            candidate.id
                                          }
                                          disabled={
                                            disabled
                                          }
                                        >
                                          {
                                            label
                                          }
                                        </option>
                                      );
                                    },
                                  )}
                              </select>
                            </div>

                            {/* ============================
                                MUSCLE CONTRIBUTION
                                ============================ */}

                            <div
                              className="empty-card"
                              style={{
                                marginTop:
                                  "12px",
                              }}
                            >
                              <div
                                style={{
                                  fontSize:
                                    "11px",
                                  fontWeight:
                                    800,
                                  letterSpacing:
                                    "0.05em",
                                  color:
                                    "#8d8d96",
                                }}
                              >
                                VOLUME
                              </div>

                              <div
                                style={{
                                  marginTop:
                                    "6px",
                                  fontSize:
                                    "12px",
                                  lineHeight:
                                    1.5,
                                }}
                              >
                                Primary:{" "}
                                <strong>
                                  {
                                    MUSCLES.find(
                                      (
                                        muscle,
                                      ) =>
                                        muscle.id ===
                                        definition.primaryMuscle,
                                    )?.name ??
                                    definition.primaryMuscle
                                  }
                                </strong>

                                {definition.secondaryMuscle && (
                                  <>
                                    {" "}
                                    · Secondary:{" "}
                                    <strong>
                                      {
                                        MUSCLES.find(
                                          (
                                            muscle,
                                          ) =>
                                            muscle.id ===
                                            definition.secondaryMuscle,
                                        )?.name ??
                                        definition.secondaryMuscle
                                      }
                                    </strong>
                                    {" "}
                                    (½ set)
                                  </>
                                )}
                              </div>
                            </div>

                            {/* ============================
                                TARGET SETTINGS
                                ============================ */}

                            <div
                              style={{
                                marginTop:
                                  "14px",
                              }}
                            >
                              <div
                                style={{
                                  fontSize:
                                    "12px",
                                  fontWeight:
                                    800,
                                  marginBottom:
                                    "8px",
                                }}
                              >
                                Program
                              </div>

                              <div
                                style={{
                                  display:
                                    "grid",
                                  gridTemplateColumns:
                                    "1fr 1fr",
                                  gap:
                                    "10px",
                                }}
                              >
                                <EditableNumber
                                  label="Sets"
                                  value={
                                    exercise.plannedSets
                                  }
                                  onChange={(
                                    value,
                                  ) => {
                                    const max =
                                      getMaximumSetsForExercise(
                                        exercise.exerciseId,
                                        days,
                                        currentDay.dayNumber,
                                        exercise.exerciseId,
                                      );

                                    const safe =
                                      Math.max(
                                        1,
                                        Math.min(
                                          Math.round(
                                            value,
                                          ),
                                          Math.max(
                                            1,
                                            max,
                                          ),
                                        ),
                                      );

                                    updateDayExercise(
                                      currentDay.dayNumber,
                                      exercise.exerciseId,
                                      {
                                        plannedSets:
                                          safe,
                                      },
                                    );
                                  }}
                                  onBlur={() => {}}
                                />

                                <EditableNumber
                                  label="RIR"
                                  value={
                                    exercise.plannedRir
                                  }
                                  onChange={(
                                    value,
                                  ) =>
                                    updateDayExercise(
                                      currentDay.dayNumber,
                                      exercise.exerciseId,
                                      {
                                        plannedRir:
                                          Math.max(
                                            0,
                                            Math.min(
                                              5,
                                              value,
                                            ),
                                          ),
                                      },
                                    )
                                  }
                                  onBlur={() => {}}
                                />

                                <EditableNumber
                                  label="Weight"
                                  value={
                                    exercise.plannedWeight
                                  }
                                  onChange={(
                                    value,
                                  ) =>
                                    updateDayExercise(
                                      currentDay.dayNumber,
                                      exercise.exerciseId,
                                      {
                                        plannedWeight:
                                          value,
                                      },
                                    )
                                  }
                                  onBlur={() => {}}
                                />

                                <EditableNumber
                                  label="Reps"
                                  value={
                                    exercise.plannedReps
                                  }
                                  onChange={(
                                    value,
                                  ) =>
                                    updateDayExercise(
                                      currentDay.dayNumber,
                                      exercise.exerciseId,
                                      {
                                        plannedReps:
                                          Math.max(
                                            exercise.minReps,
                                            Math.min(
                                              exercise.maxReps,
                                              Math.round(
                                                value,
                                              ),
                                            ),
                                          ),
                                      },
                                    )
                                  }
                                  onBlur={() => {}}
                                />
                              </div>
                            </div>

                            {/* ============================
                                REP RANGE
                                ============================ */}

                            <div
                              className="empty-card"
                              style={{
                                marginTop:
                                  "12px",
                              }}
                            >
                              <div
                                style={{
                                  fontSize:
                                    "11px",
                                  fontWeight:
                                    800,
                                  color:
                                    "#8d8d96",
                                }}
                              >
                                REP RANGE
                              </div>

                              <div
                                style={{
                                  display:
                                    "grid",
                                  gridTemplateColumns:
                                    "1fr 1fr",
                                  gap:
                                    "10px",
                                  marginTop:
                                    "8px",
                                }}
                              >
                                <EditableNumber
                                  label="Minimum"
                                  value={
                                    exercise.minReps
                                  }
                                  onChange={(
                                    value,
                                  ) =>
                                    updateDayExercise(
                                      currentDay.dayNumber,
                                      exercise.exerciseId,
                                      {
                                        minReps:
                                          Math.max(
                                            1,
                                            Math.round(
                                              value,
                                            ),
                                          ),
                                      },
                                    )
                                  }
                                  onBlur={() => {}}
                                />

                                <EditableNumber
                                  label="Maximum"
                                  value={
                                    exercise.maxReps
                                  }
                                  onChange={(
                                    value,
                                  ) =>
                                    updateDayExercise(
                                      currentDay.dayNumber,
                                      exercise.exerciseId,
                                      {
                                        maxReps:
                                          Math.max(
                                            exercise.minReps,
                                            Math.round(
                                              value,
                                            ),
                                          ),
                                      },
                                    )
                                  }
                                  onBlur={() => {}}
                                />
                              </div>
                            </div>

                            {/* ============================
                                PROGRESSION
                                ============================ */}

                            <div
                              className="empty-card"
                              style={{
                                marginTop:
                                  "12px",
                              }}
                            >
                              <div
                                style={{
                                  fontSize:
                                    "11px",
                                  fontWeight:
                                    800,
                                  color:
                                    "#8d8d96",
                                }}
                              >
                                PROGRESSION
                              </div>

                              <div
                                style={{
                                  display:
                                    "grid",
                                  gridTemplateColumns:
                                    "1fr 1fr",
                                  gap:
                                    "10px",
                                  marginTop:
                                    "8px",
                                }}
                              >
                                <EditableNumber
                                  label="Weight Increase"
                                  value={
                                    exercise.weightProgression
                                  }
                                  onChange={(
                                    value,
                                  ) =>
                                    updateDayExercise(
                                      currentDay.dayNumber,
                                      exercise.exerciseId,
                                      {
                                        weightProgression:
                                          Math.max(
                                            0,
                                            value,
                                          ),
                                      },
                                    )
                                  }
                                  onBlur={() => {}}
                                />

                                <EditableNumber
                                  label="Rep Increase"
                                  value={
                                    exercise.repProgression
                                  }
                                  onChange={(
                                    value,
                                  ) =>
                                    updateDayExercise(
                                      currentDay.dayNumber,
                                      exercise.exerciseId,
                                      {
                                        repProgression:
                                          Math.max(
                                            0,
                                            value,
                                          ),
                                      },
                                    )
                                  }
                                  onBlur={() => {}}
                                />
                              </div>
                            </div>

                            {/* ============================
                                PROGRAM IT
                                ============================ */}

                            <button
                              type="button"
                              className="primary-button"
                              style={{
                                width:
                                  "100%",
                                marginTop:
                                  "14px",
                              }}
                              onClick={() =>
                                programExercise(
                                  currentDay.dayNumber,
                                  exercise.exerciseId,
                                )
                              }
                            >
                              PROGRAM IT
                            </button>
                          </div>
                        );
                      },
                    )}
                </div>
              )}
            </div>

            {/* ==============================================
                WEEKLY VOLUME SUMMARY
                ============================================== */}

            <div
              className="section"
              style={{
                marginTop:
                  "24px",
              }}
            >
              <div
                style={{
                  fontSize:
                    "11px",
                  fontWeight:
                    800,
                  letterSpacing:
                    "0.08em",
                  color:
                    "#8d8d96",
                  marginBottom:
                    "10px",
                }}
              >
                WEEK 1 VOLUME
              </div>

              <div
                style={{
                  display:
                    "grid",
                  gap:
                    "6px",
                }}
              >
                {currentDayVolume.map(
                  ({
                    muscle,
                    volume,
                    base,
                  }) => (
                    <div
                      key={
                        muscle.id
                      }
                      className="empty-card"
                      style={{
                        padding:
                          "9px 11px",
                      }}
                    >
                      <div
                        style={{
                          display:
                            "flex",
                          justifyContent:
                            "space-between",
                          alignItems:
                            "center",
                        }}
                      >
                        <span
                          style={{
                            fontSize:
                              "12px",
                            fontWeight:
                              700,
                          }}
                        >
                          {
                            muscle.name
                          }
                        </span>

                        <span
                          style={{
                            fontSize:
                              "12px",
                            fontWeight:
                              800,
                          }}
                        >
                          {volume} /{" "}
                          {base}
                        </span>
                      </div>
                    </div>
                  ),
                )}
              </div>
            </div>
          </>
        )}
    </div>
  );
}
/* ============================================================
   EXERCISES
   ============================================================ */
   function Exercises() {
    const [exercises, setExercises] = useState<ExerciseDefinition[]>([]);
    const [showCreateForm, setShowCreateForm] = useState(false);
  
    const [editingExerciseId, setEditingExerciseId] =
      useState<number | null>(null);
  
    const [exerciseName, setExerciseName] = useState("");
    const [description, setDescription] = useState("");
    const [primaryMuscle, setPrimaryMuscle] =
      useState<MuscleGroup | "">("");
    const [secondaryMuscle, setSecondaryMuscle] =
      useState<MuscleGroup | "">("");
  
    const [saving, setSaving] = useState(false);
  
    useEffect(() => {
      loadExercises();
    }, []);
  
    async function loadExercises() {
      try {
        const records =
          (await db.exercises.toArray()) as ExerciseDefinition[];
  
        const sorted = [...records].sort((a, b) =>
          a.name.localeCompare(b.name),
        );
  
        setExercises(sorted);
      } catch (error) {
        console.error(
          "Failed to load exercises:",
          error,
        );
      }
    }
    function getExercisesByMuscle() {
      return MUSCLES.map((muscle) => ({
        muscle,
        exercises: exercises
          .filter(
            (exercise) =>
              exercise.primaryMuscle === muscle.id,
          )
          .sort((a, b) =>
            a.name.localeCompare(b.name),
          ),
      })).filter(
        (group) =>
          group.exercises.length > 0,
      );
    }
    function resetForm() {
      setExerciseName("");
      setDescription("");
      setPrimaryMuscle("");
      setSecondaryMuscle("");
      setEditingExerciseId(null);
    }
  
    function startCreateExercise() {
      resetForm();
      setShowCreateForm(true);
    }
  
    function startEditExercise(
      exercise: ExerciseDefinition,
    ) {
      if (!exercise.id) {
        return;
      }
  
      setEditingExerciseId(exercise.id);
      setExerciseName(exercise.name);
      setDescription(exercise.description ?? "");
      setPrimaryMuscle(exercise.primaryMuscle);
      setSecondaryMuscle(
        exercise.secondaryMuscle ?? "",
      );
      setShowCreateForm(true);
  
      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    }
  
    function cancelEdit() {
      resetForm();
      setShowCreateForm(false);
    }
  
    async function saveExercise() {
      const trimmedName =
        exerciseName.trim();
  
      if (!trimmedName) {
        alert(
          "Enter an exercise name.",
        );
        return;
      }
  
      if (!primaryMuscle) {
        alert(
          "Select a primary muscle group.",
        );
        return;
      }
  
      if (
        secondaryMuscle &&
        secondaryMuscle === primaryMuscle
      ) {
        alert(
          "Primary and secondary muscle groups must be different.",
        );
        return;
      }
  
      const duplicate = exercises.some(
        (exercise) =>
          exercise.id !== editingExerciseId &&
          exercise.name
            .trim()
            .toLowerCase() ===
            trimmedName.toLowerCase(),
      );
  
      if (duplicate) {
        alert(
          "An exercise with that name already exists.",
        );
        return;
      }
  
      setSaving(true);
  
      try {
        const exerciseData = {
          name: trimmedName,
          description:
            description.trim(),
          primaryMuscle:
            primaryMuscle as MuscleGroup,
          secondaryMuscle:
            secondaryMuscle
              ? (secondaryMuscle as MuscleGroup)
              : null,
        };
  
        /*
         * EDIT EXISTING EXERCISE
         *
         * The existing ID is preserved so
         * completed workouts and future
         * workout references remain intact.
         */
        if (editingExerciseId !== null) {
          await db.exercises.update(
            editingExerciseId,
            exerciseData,
          );
  
          await loadExercises();
          resetForm();
          setShowCreateForm(false);
  
          return;
        }
  
        /*
         * CREATE NEW EXERCISE
         */
        await db.exercises.add({
          ...exerciseData,
          custom: true,
          createdAt: Date.now(),
        } as any);
  
        await loadExercises();
        resetForm();
        setShowCreateForm(false);
      } catch (error) {
        console.error(
          "Failed to save exercise:",
          error,
        );
  
        const message =
          error instanceof Error
            ? error.message
            : String(error);
  
        alert(
          `Could not save the exercise.\n\n${message}`,
        );
      } finally {
        setSaving(false);
      }
    }
  
    async function deleteExercise(
      exercise: ExerciseDefinition,
    ) {
      if (!exercise.id) {
        return;
      }
  
      /*
       * Only custom exercises created
       * through this library can be deleted.
       */
      if (!exercise.custom) {
        alert(
          "Built-in exercises cannot be deleted.",
        );
        return;
      }
  
      const confirmed =
        window.confirm(
          `Delete "${exercise.name}"?\n\nThis removes the exercise from your local exercise library.`,
        );
  
      if (!confirmed) {
        return;
      }
  
      try {
        await db.exercises.delete(
          exercise.id,
        );
  
        setExercises((current) =>
          current.filter(
            (item) =>
              item.id !== exercise.id,
          ),
        );
  
        /*
         * If the deleted exercise was
         * currently being edited, close
         * the editor.
         */
        if (
          editingExerciseId ===
          exercise.id
        ) {
          cancelEdit();
        }
      } catch (error) {
        console.error(
          "Failed to delete exercise:",
          error,
        );
  
        alert(
          "Could not delete this exercise.",
        );
      }
    }
  
    return (
      <>
        <section className="hero-card">
          <div className="eyebrow">
            EXERCISE LIBRARY
          </div>
  
          <h2>
            Build Your Exercise Library
          </h2>
  
          <p>
            Save exercises once and reuse
            them throughout your workout
            templates.
          </p>
  
          <button
            type="button"
            className="primary-button"
            onClick={() =>
              showCreateForm
                ? cancelEdit()
                : startCreateExercise()
            }
          >
            {showCreateForm
              ? "Cancel"
              : "Add Exercise"}
          </button>
        </section>
  
        {showCreateForm && (
          <section
            className="hero-card"
            style={{
              marginTop: "14px",
            }}
          >
            <div className="eyebrow">
              {editingExerciseId !== null
                ? "EDIT EXERCISE"
                : "NEW EXERCISE"}
            </div>
  
            <h2>
              {editingExerciseId !== null
                ? "Edit Exercise"
                : "Create Exercise"}
            </h2>
  
            <p>
              Exercise definitions describe
              the movement and its muscle
              relationships. Prescription
              settings are configured later
              inside workouts.
            </p>
  
            <div className="section">
              <div className="card-label">
                EXERCISE NAME
              </div>
  
              <input
                value={exerciseName}
                onChange={(event) =>
                  setExerciseName(
                    event.target.value,
                  )
                }
                placeholder="e.g. Incline Dumbbell Press"
                style={{
                  width: "100%",
                  marginTop: "8px",
                  padding: "13px",
                  border:
                    "1px solid #303037",
                  borderRadius: "12px",
                  background: "#1c1c21",
                  color: "#f5f5f5",
                  fontSize: "15px",
                  outline: "none",
                }}
              />
            </div>
  
            <div className="section">
              <div className="card-label">
                DESCRIPTION / NOTES
              </div>
  
              <textarea
                value={description}
                onChange={(event) =>
                  setDescription(
                    event.target.value,
                  )
                }
                placeholder="Optional notes about setup, execution, equipment, etc."
                rows={4}
                style={{
                  width: "100%",
                  marginTop: "8px",
                  padding: "13px",
                  border:
                    "1px solid #303037",
                  borderRadius: "12px",
                  background: "#1c1c21",
                  color: "#f5f5f5",
                  fontSize: "14px",
                  lineHeight: 1.45,
                  outline: "none",
                  resize: "vertical",
                  fontFamily: "inherit",
                }}
              />
            </div>
  
            <div className="section">
              <div className="card-label">
                PRIMARY MUSCLE GROUP *
              </div>
  
              <select
                value={primaryMuscle}
                onChange={(event) =>
                  setPrimaryMuscle(
                    event.target.value as
                      | MuscleGroup
                      | "",
                  )
                }
                style={{
                  width: "100%",
                  marginTop: "8px",
                  padding: "13px",
                  border:
                    "1px solid #303037",
                  borderRadius: "12px",
                  background: "#1c1c21",
                  color: "#f5f5f5",
                  fontSize: "14px",
                  fontWeight: 650,
                  outline: "none",
                }}
              >
                <option value="">
                  Select primary muscle
                </option>
  
                {MUSCLES.map((muscle) => (
                  <option
                    key={muscle.id}
                    value={muscle.id}
                  >
                    {muscle.name}
                  </option>
                ))}
              </select>
            </div>
  
            <div className="section">
              <div className="card-label">
                SECONDARY MUSCLE GROUP
              </div>
  
              <select
                value={secondaryMuscle}
                onChange={(event) =>
                  setSecondaryMuscle(
                    event.target.value as
                      | MuscleGroup
                      | "",
                  )
                }
                style={{
                  width: "100%",
                  marginTop: "8px",
                  padding: "13px",
                  border:
                    "1px solid #303037",
                  borderRadius: "12px",
                  background: "#1c1c21",
                  color: "#f5f5f5",
                  fontSize: "14px",
                  fontWeight: 650,
                  outline: "none",
                }}
              >
                <option value="">
                  None
                </option>
  
                {MUSCLES.map((muscle) => (
                  <option
                    key={muscle.id}
                    value={muscle.id}
                    disabled={
                      muscle.id ===
                      primaryMuscle
                    }
                  >
                    {muscle.name}
                  </option>
                ))}
              </select>
            </div>
  
            <div
              className="empty-card"
              style={{
                marginTop: "16px",
              }}
            >
              <strong>
                How this will be used
              </strong>
  
              <p>
                Primary: full set
                contribution.
              </p>
  
              <p>
                Secondary: fractional
                contribution. The current
                system will use ½-set
                accounting here.
              </p>
  
              <p>
                Sets, reps, and RIR are
                configured in the workout
                template, not here.
              </p>
            </div>
  
            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  editingExerciseId !== null
                    ? "1fr 1fr"
                    : "1fr",
                gap: "8px",
                marginTop: "14px",
              }}
            >
              {editingExerciseId !== null && (
                <button
                  type="button"
                  className="selection-button"
                  onClick={cancelEdit}
                  disabled={saving}
                >
                  Cancel
                </button>
              )}
  
              <button
                type="button"
                className="primary-button"
                onClick={saveExercise}
                disabled={saving}
              >
                {saving
                  ? "Saving..."
                  : editingExerciseId !== null
                    ? "Save Changes"
                    : "Save Exercise"}
              </button>
            </div>
          </section>
        )}
  
        <section className="section">
          <div className="section-heading">
            <h3>
              Saved Exercises
            </h3>
  
            <span>
              {exercises.length}
            </span>
          </div>
  
          {exercises.length === 0 ? (
  <div className="empty-card">
    No exercises yet
    <p>
      Add your first exercise to
      begin building your library.
    </p>
  </div>
) : (
  getExercisesByMuscle().map(
    ({ muscle, exercises: muscleExercises }) => (
      <div
        key={muscle.id}
        style={{
          marginTop: "16px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "8px",
            padding: "0 2px",
          }}
        >
          <strong
            style={{
              fontSize: "13px",
              letterSpacing: "0.05em",
              textTransform: "uppercase",
            }}
          >
            {muscle.name}
          </strong>

          <span
            style={{
              fontSize: "11px",
              color: "#8d8d96",
            }}
          >
            {muscleExercises.length}{" "}
            {muscleExercises.length === 1
              ? "exercise"
              : "exercises"}
          </span>
        </div>

        <div
          style={{
            display: "grid",
            gap: "8px",
          }}
        >
          {muscleExercises.map(
            (exercise) => (
              <ExerciseLibraryCard
                key={exercise.id}
                exercise={exercise}
                onEdit={() =>
                  startEditExercise(
                    exercise,
                  )
                }
                onDelete={() =>
                  deleteExercise(
                    exercise,
                  )
                }
              />
            ),
          )}
        </div>
      </div>
    ),
  )
)}
        </section>
      </>
    );
  }
/* ============================================================
   EXERCISE LIBRARY CARD
   ============================================================ */

   function ExerciseLibraryCard({
    exercise,
    onEdit,
    onDelete,
  }: {
    exercise: ExerciseDefinition;
    onEdit: () => void;
    onDelete: () => void;
  }) {
    const primaryName =
      MUSCLES.find(
        (muscle) =>
          muscle.id ===
          exercise.primaryMuscle,
      )?.name ??
      exercise.primaryMuscle;
  
    const secondaryName =
      exercise.secondaryMuscle
        ? MUSCLES.find(
            (muscle) =>
              muscle.id ===
              exercise.secondaryMuscle,
          )?.name ??
          exercise.secondaryMuscle
        : "None";
  
    return (
      <div
        className="mesocycle-volume-row"
        style={{
          gridTemplateColumns:
            "minmax(0, 1fr) auto",
        }}
      >
        <div
          style={{
            minWidth: 0,
          }}
        >
          <strong
            style={{
              display: "block",
              overflow: "hidden",
              textOverflow:
                "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {exercise.name}
          </strong>
  
          <span
            style={{
              display: "block",
              marginTop: "4px",
              color: "#8d8d96",
              fontSize: "10px",
              lineHeight: 1.4,
            }}
          >
            Primary: {primaryName}
            {"  •  "}
            Secondary: {secondaryName}
          </span>
  
          {exercise.description && (
            <p
              style={{
                margin:
                  "7px 0 0",
                color: "#777780",
                fontSize: "12px",
                lineHeight: 1.4,
                overflowWrap:
                  "anywhere",
              }}
            >
              {exercise.description}
            </p>
          )}
        </div>
  
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "6px",
            alignSelf:
              "flex-start",
          }}
        >
          <button
            type="button"
            onClick={onEdit}
            style={{
              padding:
                "8px 10px",
              border:
                "1px solid #393940",
              borderRadius: "9px",
              background:
                "#1c1c21",
              color: "#f5f5f5",
              fontSize: "11px",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Edit
          </button>
  
          {exercise.custom && (
            <button
              type="button"
              onClick={onDelete}
              style={{
                padding:
                  "8px 10px",
                border:
                  "1px solid #393940",
                borderRadius: "9px",
                background:
                  "transparent",
                color: "#9a9aa2",
                fontSize: "11px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Delete
            </button>
          )}
        </div>
      </div>
    );
  }
/* ============================================================
   MESOCYCLE
   ============================================================ */
/* ============================================================
MESOCYCLE
============================================================ */
function Mesocycle() {
  const [
    baseVolumes,
    setBaseVolumes,
  ] = useState<Record<string, number>>({});
  const [
    selectedMuscles,
    setSelectedMuscles,
  ] = useState<string[]>([]);
  const [
    durationWeeks,
    setDurationWeeks,
  ] = useState(8);
  const [
    mesocycleName,
    setMesocycleName,
  ] = useState("New Mesocycle");
  const [mesocycleId, setMesocycleId] =
  useState<number | null>(null);
  const [
    loading,
    setLoading,
  ] = useState(true);
  const [
    savingBaseVolume,
    setSavingBaseVolume,
  ] = useState<string | null>(null);
  const [
    activeWeekNumber,
    setActiveWeekNumber,
  ] = useState<number | null>(null);
  const [
    endingMesocycle,
    setEndingMesocycle,
  ] = useState(false);
  useEffect(() => {
    loadMesocycleData();
  }, []);
  async function loadMesocycleData() {
    try {
      setLoading(true);
      /*
       * Load the persisted base volumes from muscleSettings.
       *
       * These are the user's permanent/editable base volumes.
       */
      const settings =
        await db.muscleSettings.toArray();
      const values: Record<string, number> = {};
      settings.forEach((setting) => {
        values[setting.id] = setting.baseSets;
      });
      /*
       * Fill in any missing muscles using the built-in
       * defaults. This prevents an undefined value from
       * appearing if a muscle setting does not exist yet.
       */
      MUSCLES.forEach((muscle) => {
        if (values[muscle.id] === undefined) {
          values[muscle.id] =
            muscle.defaultBaseSets;
        }
      });
      setBaseVolumes(values);
      /*
       * Load the active mesocycle separately.
       */
      const allMesocycles =
        await db.mesocycles.toArray();
      const activeMesocycle =
        allMesocycles.find(
          (mesocycle) =>
            mesocycle.active === true,
        );
        if (activeMesocycle) {
          if (activeMesocycle.id !== undefined) {
            setMesocycleId(activeMesocycle.id);

            const activeMicrocycles =
              await db.microcycles
                .where("mesocycleId")
                .equals(activeMesocycle.id)
                .toArray();

            const currentMicrocycle =
              activeMicrocycles.find(
                (item) =>
                  item.active === true,
              );

            setActiveWeekNumber(
              currentMicrocycle?.weekNumber ??
                null,
            );
          }
        
          setMesocycleName(
            activeMesocycle.name,
          );
        
          setDurationWeeks(
            activeMesocycle.durationWeeks,
          );
        
          setSelectedMuscles(
            activeMesocycle.specializationMuscles,
          );
        } else {
          setActiveWeekNumber(null);
        }
    } catch (error) {
      console.error(
        "Failed to load mesocycle:",
        error,
      );
    } finally {
      setLoading(false);
    }
  }

  /*
   * ==========================================================
   * BASE VOLUME
   * ==========================================================
   *
   * Base volume is a persistent muscle setting.
   *
   * Changing it updates:
   *
   * 1. React state immediately
   * 2. muscleSettings in IndexedDB immediately
   *
   * Therefore the value survives:
   * - changing tabs
   * - closing the app
   * - refreshing the page
   * - reopening the PWA
   */
  async function updateBaseVolume(
    muscleId: string,
    rawValue: string,
  ) {
    const parsedValue =
      Number(rawValue);
    /*
     * Empty/invalid input temporarily uses 1
     * rather than allowing 0 or NaN.
     */
    const value =
      Math.max(
        1,
        Number.isFinite(parsedValue)
          ? parsedValue
          : 1,
      );
    /*
     * Update the UI immediately.
     */
    setBaseVolumes((current) => ({
      ...current,
      [muscleId]: value,
    }));
    /*
     * Persist the new base volume immediately.
     */
    try {
      setSavingBaseVolume(muscleId);
      await db.muscleSettings.update(
        muscleId,
        {
          baseSets: value,
        },
      );
    } catch (error) {
      console.error(
        `Failed to save base volume for ${muscleId}:`,
        error,
      );
      /*
       * Reload from IndexedDB so the UI cannot
       * remain out of sync with the database.
       */
      await loadMesocycleData();
      alert(
        "Could not save this base volume.",
      );
    } finally {
      setSavingBaseVolume(null);
    }
  }
  function toggleMuscle(
    muscleId: string,
  ) {
    const muscle =
      MUSCLES.find(
        (item) =>
          item.id === muscleId,
      );
    if (!muscle) {
      return;
    }
    const alreadySelected =
      selectedMuscles.includes(
        muscleId,
      );
    if (alreadySelected) {
      setSelectedMuscles(
        (current) =>
          current.filter(
            (id) =>
              id !== muscleId,
          ),
      );
      return;
    }
    const selectedDefinitions =
      MUSCLES.filter(
        (item) =>
          selectedMuscles.includes(
            item.id,
          ),
      );
    const largeSelectedCount =
      selectedDefinitions.filter(
        (item) =>
          item.size === "large",
      ).length;
    const smallSelectedCount =
      selectedDefinitions.filter(
        (item) =>
          item.size === "small",
      ).length;
    if (
      muscle.size === "large" &&
      (
        largeSelectedCount >= 1 ||
        smallSelectedCount >= 2
      )
    ) {
      return;
    }
    if (
      muscle.size === "small" &&
      largeSelectedCount >= 1 &&
      smallSelectedCount >= 1
    ) {
      return;
    }
    if (
      muscle.size === "small" &&
      largeSelectedCount === 0 &&
      smallSelectedCount >= 3
    ) {
      return;
    }
    setSelectedMuscles(
      (current) => [
        ...current,
        muscleId,
      ],
    );
  }
  async function saveMesocycle() {
    const trimmedName =
      mesocycleName.trim();
  
    if (!trimmedName) {
      alert(
        "Enter a mesocycle name.",
      );
      return;
    }
  
    if (
      selectedMuscles.length === 0
    ) {
      alert(
        "Select at least one priority muscle.",
      );
      return;
    }
  
    try {
      /*
       * The base volumes have already been
       * saved individually to muscleSettings.
       *
       * Build the current planned volume snapshot
       * for this mesocycle.
       */
      const plannedVolume: Record<
        string,
        number
      > = {};
  
      MUSCLES.forEach(
        (muscle) => {
          plannedVolume[muscle.id] =
            baseVolumes[muscle.id] ??
            muscle.defaultBaseSets;
        },
      );
  
      /*
       * EXISTING MESOCYCLE
       *
       * Update the current active mesocycle
       * instead of creating a duplicate.
       */
      if (mesocycleId !== null) {
        await db.mesocycles.update(
          mesocycleId,
          {
            name: trimmedName,
            durationWeeks,
            specializationMuscles:
              selectedMuscles as MuscleGroup[],
            plannedVolume:
              plannedVolume as Partial<
                Record<
                  MuscleGroup,
                  number
                >
              >,
          },
        );
  
        /*
         * Keep the trimmed version in the UI.
         */
        setMesocycleName(trimmedName);
  
        alert(
          "Mesocycle updated locally.",
        );
  
        return;
      }
  
      /*
       * NEW MESOCYCLE
       *
       * No existing ID means this is the
       * first time the mesocycle is being saved.
       */
      const existingMesocycles =
        await db.mesocycles.toArray();
  
      /*
       * Deactivate any currently active
       * mesocycle before creating the new one.
       */
      for (
        const mesocycle of
        existingMesocycles
      ) {
        if (
          mesocycle.active === true &&
          mesocycle.id !== undefined
        ) {
          await db.mesocycles.update(
            mesocycle.id,
            {
              active: false,
            },
          );
        }
      }
  
      /*
       * Create the new active mesocycle.
       */
      const newId =
        await db.mesocycles.add({
          name: trimmedName,
          week: 1,
          durationWeeks,
          specializationMuscles:
            selectedMuscles as MuscleGroup[],
          plannedVolume:
            plannedVolume as Partial<
              Record<
                MuscleGroup,
                number
              >
            >,
          createdAt: Date.now(),
          active: true,
        });
  
      /*
       * Remember the newly created ID.
       *
       * Future saves will UPDATE this record
       * instead of creating another one.
       */
      setMesocycleId(newId);
  
      setMesocycleName(trimmedName);
  
      alert(
        "Mesocycle saved locally.",
      );
    } catch (error) {
      console.error(
        "FAILED TO SAVE MESOCYCLE:",
        error,
      );
  
      const errorMessage =
        error instanceof Error
          ? error.message
          : String(error);
  
      alert(
        `Could not save the mesocycle.\n\n${errorMessage}`,
      );
    }
  }

  /*
   * ==========================================================
   * END MESOCYCLE / START NEW
   * ==========================================================
   *
   * Ends the current mesocycle — whether it finished its full
   * programmed duration or the user wants to stop early — and
   * resets the builder to create a new one.
   *
   * Nothing is deleted. The mesocycle, its microcycles, and
   * every completedWorkout/completedSet under it stay in the
   * database exactly as they are; only `active` flips to false
   * and `endedAt` is stamped, so History can group everything
   * under this mesocycle's real name as a permanent logbook
   * entry instead of losing it or colliding with the next
   * mesocycle's own "Week 1", "Week 2", etc.
   */

  async function endMesocycleAndStartNew() {
    if (mesocycleId === null) {
      return;
    }

    const finishedFullDuration =
      activeWeekNumber !== null &&
      activeWeekNumber >=
        durationWeeks;

    const confirmed = window.confirm(
      finishedFullDuration
        ? `End "${mesocycleName}" and start a new mesocycle? Its full history stays saved in your logbook.`
        : `End "${mesocycleName}" early (Week ${activeWeekNumber ?? "?"} of ${durationWeeks}) and start a new mesocycle? Its history through today stays saved in your logbook.`,
    );

    if (!confirmed) {
      return;
    }

    try {
      setEndingMesocycle(true);

      await db.mesocycles.update(
        mesocycleId,
        {
          active: false,
          endedAt: Date.now(),
          endedEarly:
            !finishedFullDuration,
        },
      );

      /*
       * Reset the builder to a blank "new mesocycle" state.
       * `mesocycleId === null` is what makes the next
       * `saveMesocycle()` call take the NEW MESOCYCLE branch
       * instead of updating the mesocycle we just ended.
       */

      setMesocycleId(null);
      setMesocycleName("New Mesocycle");
      setDurationWeeks(8);
      setSelectedMuscles([]);
      setActiveWeekNumber(null);

      alert(
        "Mesocycle ended and saved to your history. Build your next mesocycle below.",
      );
    } catch (error) {
      console.error(
        "Failed to end mesocycle:",
        error,
      );

      alert(
        "Could not end the mesocycle. Please try again.",
      );
    } finally {
      setEndingMesocycle(false);
    }
  }

  if (loading) {
    return (
      <div className="empty-card">
        Loading mesocycle...
      </div>
    );
  }
  return (
    <>
      {mesocycleId !== null && (
        <div
          className="empty-card"
          style={{
            marginBottom: "14px",
            borderColor: "#4a4a55",
          }}
        >
          <strong>
            Editing Active Mesocycle
          </strong>

          <p>
            {mesocycleName}
            {activeWeekNumber !== null
              ? ` — Week ${activeWeekNumber} of ${durationWeeks}`
              : ""}
          </p>

          <button
            type="button"
            disabled={
              endingMesocycle
            }
            onClick={
              endMesocycleAndStartNew
            }
            style={{
              marginTop: "10px",
              width: "100%",
              border:
                "1px solid #4a4a55",
              borderRadius: "10px",
              background:
                "transparent",
              color: "#f5f5f5",
              padding: "11px",
              cursor: endingMesocycle
                ? "default"
                : "pointer",
              fontSize: "13px",
              fontWeight: 800,
              opacity: endingMesocycle
                ? 0.6
                : 1,
            }}
          >
            {endingMesocycle
              ? "Ending..."
              : "End Mesocycle & Start New"}
          </button>
        </div>
      )}

      <div className="section-heading">
        <div>
          <div className="eyebrow">
            MESOCYCLE BUILDER
          </div>
          <input
            className="mesocycle-name-input"
            value={mesocycleName}
            onChange={(event) =>
              setMesocycleName(
                event.target.value,
              )
            }
          />
          <p>
            Select up to one large and one
            small specialization muscle,
            or up to three small muscles.
          </p>
        </div>
      </div>
      {/* ======================================================
          DURATION
      ====================================================== */}
      <div className="hero-card">
        <div className="eyebrow">
          Duration
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(3, 1fr)",
            gap: "8px",
          }}
        >
          {[6, 7, 8].map(
            (weeks) => (
              <button
                key={weeks}
                type="button"
                className={
                  durationWeeks === weeks
                    ? "selection-button selected"
                    : "selection-button"
                }
                onClick={() =>
                  setDurationWeeks(
                    weeks,
                  )
                }
              >
                {weeks} weeks
              </button>
            ),
          )}
        </div>
      </div>
      {/* ======================================================
          PRIORITY MUSCLES
      ====================================================== */}
      <div className="hero-card">
        <div className="eyebrow">
          Priority Muscles
        </div>
        <div
          style={{
            marginTop: "4px",
            color: "#8d8d96",
          }}
        >
          {selectedMuscles.length}
        </div>
      </div>
      <div className="hero-card">
        <div className="eyebrow">
          CHOOSE YOUR SPECIALIZATION
        </div>
        <p>
          One large + one small, or up
          to three small muscles.
        </p>
        <div
          style={{
            display: "grid",
            gap: "8px",
          }}
        >
          {MUSCLES.map(
            (muscle) => {
              const selected =
                selectedMuscles.includes(
                  muscle.id,
                );
              const selectedDefinitions =
                MUSCLES.filter(
                  (item) =>
                    selectedMuscles.includes(
                      item.id,
                    ),
                );
              const largeSelectedCount =
                selectedDefinitions.filter(
                  (item) =>
                    item.size ===
                    "large",
                ).length;
              const smallSelectedCount =
                selectedDefinitions.filter(
                  (item) =>
                    item.size ===
                    "small",
                ).length;
              const disabledByLarge =
                !selected &&
                muscle.size ===
                  "large" &&
                (
                  largeSelectedCount >=
                    1 ||
                  smallSelectedCount >=
                    2
                );
              const disabledByLargeSmallRule =
                !selected &&
                muscle.size ===
                  "small" &&
                largeSelectedCount >=
                  1 &&
                smallSelectedCount >=
                  1;
              const disabledByThreeSmallRule =
                !selected &&
                muscle.size ===
                  "small" &&
                largeSelectedCount ===
                  0 &&
                smallSelectedCount >=
                  3;
              return (
                <button
                  key={muscle.id}
                  type="button"
                  className={
                    selected
                      ? "muscle-option selected"
                      : "muscle-option"
                  }
                  disabled={
                    disabledByLarge ||
                    disabledByLargeSmallRule ||
                    disabledByThreeSmallRule
                  }
                  onClick={() =>
                    toggleMuscle(
                      muscle.id,
                    )
                  }
                >
                  <span>
                    {muscle.name}
                  </span>
                  <span>
                    {muscle.size ===
                    "large"
                      ? "Large"
                      : "Small"}
                  </span>
                  <span>
                    {selected
                      ? "✓"
                      : "+"}
                  </span>
                </button>
              );
            },
          )}
        </div>
      </div>
      {/* ======================================================
          BASE VOLUMES
      ====================================================== */}
      <div className="hero-card">
        <div className="eyebrow">
          Mesocycle Volumes
        </div>
        <p>
          Base volume is manually editable
          and is saved immediately to your
          local database.
        </p>
        {MUSCLES.map(
          (muscle) => {
            const base =
              baseVolumes[muscle.id] ??
              muscle.defaultBaseSets;
            const max =
              base +
              muscle.maxAdditionalSets;
            const priority =
              selectedMuscles.includes(
                muscle.id,
              );
            const isSaving =
              savingBaseVolume ===
              muscle.id;
            return (
              <div
                key={muscle.id}
                className={
                  priority
                    ? "mesocycle-volume-row priority"
                    : "mesocycle-volume-row"
                }
              >
                <div>
                  <strong>
                    {muscle.name}
                  </strong>
                  <span
                    style={{
                      display:
                        "block",
                      marginTop:
                        "4px",
                      color:
                        "#8d8d96",
                    }}
                  >
                    {priority
                      ? `Specialization • Max ${max}`
                      : "Maintenance"}
                  </span>
                </div>
                <div
                  style={{
                    display:
                      "flex",
                    alignItems:
                      "center",
                    gap: "8px",
                  }}
                >
                  <span
                    style={{
                      fontSize:
                        "10px",
                      color:
                        "#8d8d96",
                      fontWeight:
                        700,
                      textTransform:
                        "uppercase",
                    }}
                  >
                    Base
                  </span>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={base}
                    disabled={isSaving}
                    onChange={(
                      event,
                    ) =>
                      updateBaseVolume(
                        muscle.id,
                        event.target
                          .value,
                      )
                    }
                    style={{
                      width: "64px",
                      padding:
                        "8px",
                      border:
                        "1px solid #303037",
                      borderRadius:
                        "8px",
                      background:
                        "#1c1c21",
                      color:
                        "#f5f5f5",
                      fontSize:
                        "16px",
                      fontWeight:
                        700,
                      textAlign:
                        "center",
                    }}
                  />
                </div>
              </div>
            );
          },
        )}
      </div>
      {/* ======================================================
          SAVE MESOCYCLE
      ====================================================== */}
      <button
        type="button"
        className="primary-button"
        disabled={
          selectedMuscles.length ===
          0
        }
        onClick={saveMesocycle}
      >
        Save Mesocycle
      </button>
    </>
  );
}
/* ============================================================
   HISTORY
============================================================ */

type HistoryWorkout = {
  id: number;
  sessionId: string;
  microcycleId?: number;
  microcycleDayNumber?: number;
  date: string;
  energy: number;
  fatigue: number;
};

type HistoryPrescription = {
  id?: number;
  workoutSessionId: string;
  exerciseId: number;

  previousWeight?: number;
  previousReps?: number;
  previousSets?: number;
  previousRir?: number;

  targetWeight?: number;
  targetReps?: number;
  targetSets: number;
  targetRir: number;

  order: number;
};

type HistorySet = {
  id?: number;
  workoutId: number;
  exerciseId: number;
  setNumber: number;
  weight: number;
  reps: number;
  rir: number;
};

type HistoryExercise = {
  exerciseId: number;
  name: string;
  order: number;

  planned?: HistoryPrescription;

  minReps?: number;
  maxReps?: number;

  sets: HistorySet[];
};

type HistoryWeek = {
  weekNumber: number;
  microcycleId?: number;
  mesocycleId?: number;
  mesocycleName?: string;
  mesocycleEndedAt?: number;
  mesocycleActive?: boolean;
};

function History() {
  const [workouts, setWorkouts] =
    useState<HistoryWorkout[]>([]);

  const [weeks, setWeeks] =
    useState<HistoryWeek[]>([]);

  const [selectedWeek, setSelectedWeek] =
    useState<number | null>(null);

  const [
    selectedMicrocycleId,
    setSelectedMicrocycleId,
  ] = useState<number | null>(null);

  const [selectedDay, setSelectedDay] =
    useState<number | null>(null);

  const [selectedWorkout, setSelectedWorkout] =
    useState<HistoryWorkout | null>(null);

  const [exerciseHistory, setExerciseHistory] =
    useState<HistoryExercise[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [loadingDetails, setLoadingDetails] =
    useState(false);

  const [saving, setSaving] =
    useState(false);

  const [editingActual, setEditingActual] =
    useState(false);

  const [message, setMessage] =
    useState("");

  const [
    expandedMesocycleIds,
    setExpandedMesocycleIds,
  ] = useState<Set<number>>(
    new Set(),
  );

  /* ==========================================================
     LOAD HISTORY
  ========================================================== */

  useEffect(() => {
    loadHistory();
  }, []);

  async function loadHistory() {
    setLoading(true);
    setMessage("");

    try {
      /*
       * History groups completed workouts by microcycle
       * weekNumber. Repair any legacy records missing that
       * field first so historical weeks aren't silently
       * dropped.
       */

      await migrateMicrocycleWeekNumbers();

      const records =
        (await db.completedWorkouts.toArray()) as HistoryWorkout[];

      records.sort(
        (a, b) =>
          new Date(b.date).getTime() -
          new Date(a.date).getTime(),
      );

      setWorkouts(records);

      const microcycles =
        (await db.microcycles.toArray()) as Microcycle[];

      const allMesocycles =
        (await db.mesocycles.toArray()) as Mesocycle[];

      const mesocycleById =
        new Map<number, Mesocycle>();

      for (
        const item of allMesocycles
      ) {
        if (item.id !== undefined) {
          mesocycleById.set(
            item.id,
            item,
          );
        }
      }

      /*
       * A microcycle is relevant to History if either:
       *  - it belongs to the currently active mesocycle
       *    (so this week is visible even before anything is
       *    logged for it), or
       *  - it has at least one completed workout (so ended
       *    mesocycles remain permanently in the logbook).
       *
       * Every mesocycle's weeks stay separate and correctly
       * labeled — nothing from an ended mesocycle is ever
       * dropped or merged into another mesocycle's identical
       * week number.
       */

      const microcycleIdsWithWorkouts =
        new Set(
          records
            .map(
              (workout) =>
                workout.microcycleId,
            )
            .filter(
              (
                id,
              ): id is number =>
                id !== undefined,
            ),
        );

      const relevantMicrocycles =
        microcycles.filter(
          (microcycle) =>
            microcycle.id !==
              undefined &&
            microcycle.weekNumber !==
              undefined &&
            (mesocycleById.get(
              microcycle.mesocycleId ??
                -1,
            )?.active === true ||
              microcycleIdsWithWorkouts.has(
                microcycle.id,
              )),
        );

      /*
       * Key by microcycle.id — globally unique across every
       * mesocycle, past and present — instead of the bare week
       * number, which repeats ("Week 1") in every mesocycle and
       * would otherwise silently collide/collapse.
       */

      const weekMap =
        new Map<
          number,
          HistoryWeek
        >();

      for (
        const microcycle of
          relevantMicrocycles
      ) {
        if (
          microcycle.id ===
          undefined
        ) {
          continue;
        }

        const parentMesocycle =
          microcycle.mesocycleId !==
          undefined
            ? mesocycleById.get(
                microcycle.mesocycleId,
              )
            : undefined;

        weekMap.set(
          microcycle.id,
          {
            weekNumber:
              microcycle.weekNumber,
            microcycleId:
              microcycle.id,
            mesocycleId:
              microcycle.mesocycleId,
            mesocycleName:
              parentMesocycle?.name ??
              "Unnamed Mesocycle",
            mesocycleEndedAt:
              parentMesocycle?.endedAt,
            mesocycleActive:
              parentMesocycle?.active ===
              true,
          },
        );
      }

      const orderedWeeks =
        Array.from(
          weekMap.values(),
        ).sort((a, b) => {
          /*
           * Active mesocycle's weeks first, then ended
           * mesocycles ordered most-recently-ended first, and
           * weeks within the same mesocycle in week order.
           */

          if (
            a.mesocycleActive !==
            b.mesocycleActive
          ) {
            return a.mesocycleActive
              ? -1
              : 1;
          }

          if (
            (a.mesocycleEndedAt ??
              0) !==
            (b.mesocycleEndedAt ?? 0)
          ) {
            return (
              (b.mesocycleEndedAt ??
                0) -
              (a.mesocycleEndedAt ?? 0)
            );
          }

          if (
            a.mesocycleId !==
            b.mesocycleId
          ) {
            return (
              (a.mesocycleId ?? 0) -
              (b.mesocycleId ?? 0)
            );
          }

          return (
            a.weekNumber -
            b.weekNumber
          );
        });

      setWeeks(
        orderedWeeks,
      );
    } catch (error) {
      console.error(
        "History load error:",
        error,
      );

      setMessage(
        "There was a problem loading training history.",
      );
    } finally {
      setLoading(false);
    }
  }

  /* ==========================================================
     FIND WORKOUT FOR DAY
  ========================================================== */

  function getWorkoutForDay(
    week: HistoryWeek,
    dayNumber: number,
  ) {
    const matching =
      workouts
        .filter(
          (workout) =>
            workout.microcycleId ===
              week.microcycleId &&
            workout.microcycleDayNumber ===
              dayNumber,
        )
        .sort(
          (a, b) =>
            new Date(b.date).getTime() -
            new Date(a.date).getTime(),
        );

    return (
      matching[0] ??
      null
    );
  }

  /* ==========================================================
     TOGGLE MESOCYCLE GROUP (LOGBOOK)
  ========================================================== */

  function toggleMesocycleGroup(
    mesocycleId: number,
  ) {
    setExpandedMesocycleIds(
      (current) => {
        const next = new Set(
          current,
        );

        if (next.has(mesocycleId)) {
          next.delete(mesocycleId);
        } else {
          next.add(mesocycleId);
        }

        return next;
      },
    );
  }

  /* ==========================================================
     OPEN WEEK
  ========================================================== */

  function openWeek(
    week: HistoryWeek,
  ) {
    setSelectedWeek(
      week.weekNumber,
    );

    setSelectedMicrocycleId(
      week.microcycleId ?? null,
    );

    setSelectedDay(null);
    setSelectedWorkout(null);
    setExerciseHistory([]);
    setEditingActual(false);
    setMessage("");
  }

  /* ==========================================================
     CLOSE WEEK
  ========================================================== */

  function closeWeek() {
    setSelectedWeek(null);
    setSelectedMicrocycleId(null);
    setSelectedDay(null);
    setSelectedWorkout(null);
    setExerciseHistory([]);
    setEditingActual(false);
    setMessage("");
  }

  /* ==========================================================
     OPEN DAY
  ========================================================== */

  async function openDay(
    week: HistoryWeek,
    dayNumber: number,
  ) {
    setSelectedWeek(
      week.weekNumber,
    );

    setSelectedMicrocycleId(
      week.microcycleId ?? null,
    );

    setSelectedDay(
      dayNumber,
    );

    const workout =
      getWorkoutForDay(
        week,
        dayNumber,
      );

    if (!workout) {
      setSelectedWorkout(null);
      setExerciseHistory([]);
      setEditingActual(false);

      setMessage(
        `Week ${week.weekNumber}, Day ${dayNumber} has no completed workout.`,
      );

      return;
    }

    await openWorkout(
      workout,
    );
  }

  /* ==========================================================
     LOAD COMPLETED WORKOUT
  ========================================================== */

  async function openWorkout(
    workout: HistoryWorkout,
  ) {
    setSelectedWorkout(
      workout,
    );

    setSelectedDay(
      workout.microcycleDayNumber ??
        null,
    );

    setLoadingDetails(true);
    setEditingActual(false);
    setMessage("");

    try {
      /*
       * Load the frozen prescription for this exact
       * completed workout session.
       */
      const prescriptions =
        (await db.workoutPrescriptions
          .where("workoutSessionId")
          .equals(workout.sessionId)
          .toArray()) as HistoryPrescription[];

      /*
       * Load the actual completed sets.
       */
      const completedSets =
        (await db.completedSets
          .where("workoutId")
          .equals(workout.id)
          .toArray()) as HistorySet[];

      prescriptions.sort(
        (a, b) =>
          a.order -
          b.order,
      );

      /*
       * Collect all exercise IDs represented by either
       * the planned prescription or actual performance.
       */
      const exerciseIds =
        Array.from(
          new Set([
            ...prescriptions.map(
              (item) =>
                item.exerciseId,
            ),

            ...completedSets.map(
              (item) =>
                item.exerciseId,
            ),
          ]),
        );

      const exerciseDefinitions =
        (await db.exercises.bulkGet(
          exerciseIds,
        )) as Array<
          ExerciseDefinition | undefined
        >;

      const result:
        HistoryExercise[] = [];

      /* ========================================================
         PLANNED EXERCISES
      ======================================================== */

      for (
        const prescription of
          prescriptions
      ) {
        const exercise =
          exerciseDefinitions.find(
            (item) =>
              item?.id ===
              prescription.exerciseId,
          );

        const sets =
          completedSets
            .filter(
              (set) =>
                set.exerciseId ===
                prescription.exerciseId,
            )
            .sort(
              (a, b) =>
                a.setNumber -
                b.setNumber,
            );

        result.push({
          exerciseId:
            prescription.exerciseId,

          name:
            exercise?.name ??
            "Unknown Exercise",

          order:
            prescription.order,

          planned:
            prescription,

          minReps:
            exercise?.minReps,

          maxReps:
            exercise?.maxReps,

          sets,
        });
      }

      /* ========================================================
         UNPLANNED ACTUAL EXERCISES
      ======================================================== */

      const alreadyIncluded =
        new Set(
          prescriptions.map(
            (item) =>
              item.exerciseId,
          ),
        );

      const unplannedExerciseIds =
        Array.from(
          new Set(
            completedSets
              .map(
                (set) =>
                  set.exerciseId,
              )
              .filter(
                (id) =>
                  !alreadyIncluded.has(
                    id,
                  ),
              ),
          ),
        );

      for (
        const exerciseId of
          unplannedExerciseIds
      ) {
        const exercise =
          exerciseDefinitions.find(
            (item) =>
              item?.id ===
              exerciseId,
          );

        const sets =
          completedSets
            .filter(
              (set) =>
                set.exerciseId ===
                exerciseId,
            )
            .sort(
              (a, b) =>
                a.setNumber -
                b.setNumber,
            );

        result.push({
          exerciseId,

          name:
            exercise?.name ??
            "Unknown Exercise",

          order:
            prescriptions.length +
            result.length,

          minReps:
            exercise?.minReps,

          maxReps:
            exercise?.maxReps,

          sets,
        });
      }

      setExerciseHistory(
        result,
      );
    } catch (error) {
      console.error(
        "History workout error:",
        error,
      );

      setMessage(
        "There was a problem loading this workout.",
      );
    } finally {
      setLoadingDetails(false);
    }
  }

  /* ==========================================================
     UPDATE ACTUAL SET
  ========================================================== */

  function updateSet(
    exerciseId: number,
    setId: number,
    changes: Partial<HistorySet>,
  ) {
    setExerciseHistory(
      (current) =>
        current.map(
          (exercise) =>
            exercise.exerciseId !==
            exerciseId
              ? exercise
              : {
                  ...exercise,

                  sets:
                    exercise.sets.map(
                      (set) =>
                        set.id ===
                        setId
                          ? {
                              ...set,
                              ...changes,
                            }
                          : set,
                    ),
                },
        ),
    );
  }

  /* ==========================================================
     SAVE ACTUAL PERFORMANCE
  ========================================================== */

  async function saveAllActuals() {
    try {
      setSaving(true);
      setMessage("");

      for (
        const exercise of
          exerciseHistory
      ) {
        for (
          const set of exercise.sets
        ) {
          if (
            set.id ===
            undefined
          ) {
            continue;
          }

          await db.completedSets.update(
            set.id,
            {
              weight:
                set.weight,

              reps:
                set.reps,

              rir:
                set.rir,
            },
          );
        }
      }

      setEditingActual(false);

      setMessage(
        "Actual performance saved.",
      );
    } catch (error) {
      console.error(
        "History save error:",
        error,
      );

      setMessage(
        "There was a problem saving the actual performance.",
      );
    } finally {
      setSaving(false);
    }
  }

  /* ==========================================================
     CANCEL EDITING
  ========================================================== */

  async function cancelActualEditing() {
    if (!selectedWorkout) {
      return;
    }

    setEditingActual(false);

    await openWorkout(
      selectedWorkout,
    );
  }

  /* ==========================================================
     CLOSE WORKOUT
  ========================================================== */

  function closeWorkout() {
    setSelectedWorkout(null);
    setExerciseHistory([]);
    setEditingActual(false);
    setMessage("");
  }

  /* ==========================================================
     FORMAT DATE
  ========================================================== */

  function formatWorkoutDate(
    date: string,
  ) {
    return new Date(
      date,
    ).toLocaleDateString(
      undefined,
      {
        weekday:
          "short",
        month:
          "short",
        day:
          "numeric",
        year:
          "numeric",
      },
    );
  }

  /* ==========================================================
     FORMAT PLANNED REPS
  ========================================================== */

  function formatPlannedReps(
    exercise: HistoryExercise,
  ) {
    if (
      exercise.minReps !==
        undefined &&
      exercise.maxReps !==
        undefined
    ) {
      return `${exercise.minReps}–${exercise.maxReps}`;
    }

    return (
      exercise.planned
        ?.targetReps ??
      "—"
    );
  }

  /* ==========================================================
     FORMAT PLANNED SNAPSHOT
  ========================================================== */

  function formatPlannedSnapshot(
    exercise: HistoryExercise,
  ) {
    if (!exercise.planned) {
      return "No planned prescription";
    }

    const planned =
      exercise.planned;

    const weight =
      planned.targetWeight ??
      "—";

    const sets =
      planned.targetSets;

    const reps =
      formatPlannedReps(
        exercise,
      );

    const rir =
      planned.targetRir;

    return `${weight} lb · ${sets} sets · ${reps} reps · ${rir} RIR`;
  }

  /* ==========================================================
     FORMAT ACTUAL SNAPSHOT
  ========================================================== */

  function formatActualSnapshot(
    exercise: HistoryExercise,
  ) {
    if (
      exercise.sets.length ===
      0
    ) {
      return "No actual sets recorded";
    }

    const orderedSets =
      [...exercise.sets].sort(
        (a, b) =>
          a.setNumber -
          b.setNumber,
      );

    const setText =
      orderedSets
        .map(
          (set) =>
            `${set.weight}×${set.reps}`,
        )
        .join(" · ");

    const rirValues =
      Array.from(
        new Set(
          orderedSets.map(
            (set) =>
              set.rir,
          ),
        ),
      );

    if (
      rirValues.length ===
      1
    ) {
      return `${setText} · ${rirValues[0]} RIR`;
    }

    return (
      `${setText} · RIR ` +
      orderedSets
        .map(
          (set) =>
            set.rir,
        )
        .join("/")
    );
  }

  /* ==========================================================
     SELECTED WEEK
  ========================================================== */

  const selectedWeekData =
    weeks.find(
      (week) =>
        week.microcycleId ===
        selectedMicrocycleId,
    ) ?? null;

  /* ==========================================================
     WORKOUT DETAIL
  ========================================================== */

  if (
    selectedWorkout !==
    null
  ) {
    return (
      <>
        <div className="eyebrow">
          WEEK{" "}
          {selectedWeek ??
            "—"}{" "}
          · DAY{" "}
          {selectedDay ??
            "—"}
        </div>

        <div
          className="hero-card"
          style={{
            paddingBottom:
              "14px",
          }}
        >
          <button
            type="button"
            onClick={
              closeWorkout
            }
            style={{
              border:
                "none",
              background:
                "transparent",
              color:
                "#8d8d96",
              padding: 0,
              marginBottom:
                "10px",
              cursor:
                "pointer",
              fontSize:
                "13px",
              fontWeight:
                700,
            }}
          >
            ← Back to Week
          </button>

          <h2
            style={{
              marginBottom:
                "4px",
            }}
          >
            Day{" "}
            {selectedDay ??
              "—"}
          </h2>

          <p
            style={{
              margin: 0,
              fontSize:
                "13px",
              opacity:
                0.65,
            }}
          >
            {formatWorkoutDate(
              selectedWorkout.date,
            )}
          </p>

          <div
            style={{
              display:
                "flex",
              gap:
                "18px",
              marginTop:
                "12px",
              fontSize:
                "12px",
              opacity:
                0.7,
            }}
          >
            <span>
              Energy{" "}
              {
                selectedWorkout.energy
              }
            </span>

            <span>
              Fatigue{" "}
              {
                selectedWorkout.fatigue
              }
            </span>
          </div>
        </div>

        {message && (
          <div
            className="empty-card"
            style={{
              marginBottom:
                "10px",
            }}
          >
            {message}
          </div>
        )}

        <div className="section">
          <div className="section-heading">
            <h3>
              Planned vs Actual
            </h3>

            <span>
              {
                exerciseHistory.length
              }
            </span>
          </div>

          {loadingDetails ? (
            <div className="empty-card">
              Loading workout...
            </div>
          ) : exerciseHistory.length ===
            0 ? (
            <div className="empty-card">
              <strong>
                No performance data
              </strong>

              <p>
                No recorded sets
                were found for
                this workout.
              </p>
            </div>
          ) : (
            exerciseHistory.map(
              (exercise) => (
                <div
                  key={
                    exercise.exerciseId
                  }
                  style={{
                    borderBottom:
                      "1px solid #25252b",
                    padding:
                      "10px 0",
                  }}
                >
                  <div
                    style={{
                      fontSize:
                        "14px",
                      fontWeight:
                        800,
                      marginBottom:
                        "5px",
                    }}
                  >
                    {
                      exercise.name
                    }
                  </div>

                  <div
                    style={{
                      fontSize:
                        "11px",
                      lineHeight:
                        "1.45",
                      opacity:
                        0.72,
                    }}
                  >
                    <span
                      style={{
                        fontWeight:
                          800,
                        opacity: 1,
                      }}
                    >
                      Planned:
                    </span>{" "}
                    {formatPlannedSnapshot(
                      exercise,
                    )}
                  </div>

                  <div
                    style={{
                      marginTop:
                        "3px",
                      fontSize:
                        "11px",
                      lineHeight:
                        "1.45",
                    }}
                  >
                    <span
                      style={{
                        fontWeight:
                          800,
                      }}
                    >
                      Actual:
                    </span>{" "}
                    {formatActualSnapshot(
                      exercise,
                    )}
                  </div>

                  {/*
                   * Only expose the actual performance
                   * inputs after Modify is pressed.
                   */}
                  {editingActual && (
                    <div
                      className="empty-card"
                      style={{
                        marginTop:
                          "10px",
                        padding:
                          "10px",
                      }}
                    >
                      <div
                        style={{
                          fontSize:
                            "10px",
                          fontWeight:
                            800,
                          letterSpacing:
                            "0.08em",
                          marginBottom:
                            "8px",
                          opacity:
                            0.65,
                        }}
                      >
                        MODIFY ACTUAL
                      </div>

                      {exercise.sets.length ===
                      0 ? (
                        <div
                          style={{
                            fontSize:
                              "12px",
                            opacity:
                              0.7,
                          }}
                        >
                          No sets to
                          modify.
                        </div>
                      ) : (
                        exercise.sets.map(
                          (
                            set,
                            index,
                          ) => (
                            <div
                              key={
                                set.id ??
                                `${exercise.exerciseId}-${index}`
                              }
                              style={{
                                marginBottom:
                                  "9px",
                              }}
                            >
                              <div
                                style={{
                                  fontSize:
                                    "10px",
                                  fontWeight:
                                    800,
                                  opacity:
                                    0.6,
                                  marginBottom:
                                    "5px",
                                }}
                              >
                                SET{" "}
                                {index +
                                  1}
                              </div>

                              <div
                                style={{
                                  display:
                                    "grid",
                                  gridTemplateColumns:
                                    "1fr 1fr 1fr",
                                  gap:
                                    "6px",
                                }}
                              >
                                <HistoryNumberInput
                                  label="Weight"
                                  value={
                                    set.weight
                                  }
                                  onChange={(
                                    value,
                                  ) => {
                                    if (
                                      set.id ===
                                      undefined
                                    ) {
                                      return;
                                    }

                                    updateSet(
                                      exercise.exerciseId,
                                      set.id,
                                      {
                                        weight:
                                          value,
                                      },
                                    );
                                  }}
                                />

                                <HistoryNumberInput
                                  label="Reps"
                                  value={
                                    set.reps
                                  }
                                  onChange={(
                                    value,
                                  ) => {
                                    if (
                                      set.id ===
                                      undefined
                                    ) {
                                      return;
                                    }

                                    updateSet(
                                      exercise.exerciseId,
                                      set.id,
                                      {
                                        reps:
                                          value,
                                      },
                                    );
                                  }}
                                />

                                <HistoryNumberInput
                                  label="RIR"
                                  value={
                                    set.rir
                                  }
                                  onChange={(
                                    value,
                                  ) => {
                                    if (
                                      set.id ===
                                      undefined
                                    ) {
                                      return;
                                    }

                                    updateSet(
                                      exercise.exerciseId,
                                      set.id,
                                      {
                                        rir:
                                          value,
                                      },
                                    );
                                  }}
                                />
                              </div>
                            </div>
                          ),
                        )
                      )}
                    </div>
                  )}
                </div>
              ),
            )
          )}
        </div>

        {/*
         * ======================================================
         * EDIT CONTROLS
         * ======================================================
         */}

        <div
          className="section"
          style={{
            paddingBottom:
              "20px",
          }}
        >
          {!editingActual ? (
            <button
              type="button"
              className="primary-button"
              onClick={() =>
                setEditingActual(
                  true,
                )
              }
              disabled={
                loadingDetails ||
                exerciseHistory.length ===
                  0
              }
            >
              Modify / Edit Actual
            </button>
          ) : (
            <>
              <button
                type="button"
                className="primary-button"
                onClick={
                  saveAllActuals
                }
                disabled={
                  saving
                }
              >
                {saving
                  ? "Saving Changes..."
                  : "Save Changes"}
              </button>

              <button
                type="button"
                onClick={
                  cancelActualEditing
                }
                disabled={
                  saving
                }
                style={{
                  width:
                    "100%",
                  marginTop:
                    "10px",
                  border:
                    "1px solid #303037",
                  borderRadius:
                    "10px",
                  background:
                    "#151519",
                  color:
                    "#f5f5f5",
                  padding:
                    "12px",
                  cursor:
                    "pointer",
                  fontSize:
                    "14px",
                  fontWeight:
                    700,
                }}
              >
                Cancel
              </button>
            </>
          )}
        </div>
      </>
    );
  }

  /* ==========================================================
     WEEK VIEW
  ========================================================== */

  if (
    selectedWeekData !==
      null &&
    selectedWeek !==
      null
  ) {
    return (
      <>
        <div className="eyebrow">
          TRAINING HISTORY
        </div>

        <div
          className="hero-card"
          style={{
            paddingBottom:
              "14px",
          }}
        >
          <button
            type="button"
            onClick={
              closeWeek
            }
            style={{
              border:
                "none",
              background:
                "transparent",
              color:
                "#8d8d96",
              padding: 0,
              marginBottom:
                "10px",
              cursor:
                "pointer",
              fontSize:
                "13px",
              fontWeight:
                700,
            }}
          >
            ← Back to Weeks
          </button>

          <h2>
            Week{" "}
            {selectedWeek}
          </h2>

          <p>
            {selectedWeekData.mesocycleName ??
              "Unnamed Mesocycle"}
            {" · "}
            Select a training
            day to view its
            planned vs actual
            snapshot.
          </p>
        </div>

        {message && (
          <div
            className="empty-card"
            style={{
              marginBottom:
                "10px",
            }}
          >
            {message}
          </div>
        )}

        <div className="section">
          <div className="section-heading">
            <h3>
              Days
            </h3>

            <span>
              1–7
            </span>
          </div>

          {Array.from(
            {
              length: 7,
            },
            (_, index) => {
              const dayNumber =
                index + 1;

              const workout =
                getWorkoutForDay(
                  selectedWeekData,
                  dayNumber,
                );

              return (
                <button
                  key={
                    dayNumber
                  }
                  type="button"
                  onClick={() =>
                    openDay(
                      selectedWeekData,
                      dayNumber,
                    )
                  }
                  style={{
                    width:
                      "100%",
                    display:
                      "flex",
                    alignItems:
                      "center",
                    justifyContent:
                      "space-between",
                    textAlign:
                      "left",
                    border:
                      "1px solid #303037",
                    borderRadius:
                      "10px",
                    background:
                      "#151519",
                    color:
                      "#f5f5f5",
                    padding:
                      "12px 14px",
                    marginBottom:
                      "7px",
                    cursor:
                      "pointer",
                  }}
                >
                  <span
                    style={{
                      fontSize:
                        "14px",
                      fontWeight:
                        800,
                    }}
                  >
                    Day{" "}
                    {dayNumber}
                  </span>

                  <span
                    style={{
                      fontSize:
                        "12px",
                      opacity:
                        workout
                          ? 1
                          : 0.4,
                      fontWeight:
                        700,
                    }}
                  >
                    {workout
                      ? "✓ Completed"
                      : "—"}
                  </span>
                </button>
              );
            },
          )}
        </div>
      </>
    );
  }

  /* ==========================================================
     WEEK LIST
  ========================================================== */

  return (
    <>
      <div className="eyebrow">
        TRAINING HISTORY
      </div>

      <div className="hero-card">
        <h2>
          Training History
        </h2>

        <p>
          Select a week, then
          a training day, to
          quickly review
          planned vs actual
          performance.
        </p>
      </div>

      {message && (
        <div
          className="empty-card"
          style={{
            marginTop:
              "12px",
          }}
        >
          {message}
        </div>
      )}

      <div className="section">
        <div className="section-heading">
          <h3>
            Logbook
          </h3>

          <span>
            {weeks.length}
          </span>
        </div>

        {loading ? (
          <div className="empty-card">
            Loading history...
          </div>
        ) : weeks.length ===
          0 ? (
          <div className="empty-card">
            <strong>
              No training weeks yet
            </strong>

            <p>
              Completed training
              sessions will
              appear here
              automatically.
            </p>
          </div>
        ) : (
          (() => {
            /*
             * Group weeks by mesocycle. `weeks` is already
             * ordered active-mesocycle-first, then most-
             * recently-ended, with weeks in week order within
             * each — so a simple pass preserves that grouping.
             */

            const groups: {
              mesocycleId: number;
              mesocycleName: string;
              mesocycleActive: boolean;
              mesocycleEndedAt?: number;
              weeks: HistoryWeek[];
            }[] = [];

            for (
              const week of weeks
            ) {
              const groupId =
                week.mesocycleId ??
                -1;

              const existingGroup =
                groups.find(
                  (group) =>
                    group.mesocycleId ===
                    groupId,
                );

              if (existingGroup) {
                existingGroup.weeks.push(
                  week,
                );

                continue;
              }

              groups.push({
                mesocycleId:
                  groupId,
                mesocycleName:
                  week.mesocycleName ??
                  "Unnamed Mesocycle",
                mesocycleActive:
                  week.mesocycleActive ===
                  true,
                mesocycleEndedAt:
                  week.mesocycleEndedAt,
                weeks: [week],
              });
            }

            return groups.map(
              (group) => {
                const isExpanded =
                  group.mesocycleActive ||
                  expandedMesocycleIds.has(
                    group.mesocycleId,
                  );

                const totalCompletedDays =
                  group.weeks.reduce(
                    (total, week) => {
                      const weekWorkouts =
                        workouts.filter(
                          (workout) =>
                            workout.microcycleId ===
                            week.microcycleId,
                        );

                      const days =
                        new Set(
                          weekWorkouts.map(
                            (workout) =>
                              workout.microcycleDayNumber,
                          ),
                        ).size;

                      return (
                        total + days
                      );
                    },
                    0,
                  );

                return (
                  <div
                    key={
                      group.mesocycleId
                    }
                    style={{
                      marginBottom:
                        "14px",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        toggleMesocycleGroup(
                          group.mesocycleId,
                        )
                      }
                      style={{
                        width:
                          "100%",
                        display:
                          "flex",
                        alignItems:
                          "center",
                        justifyContent:
                          "space-between",
                        textAlign:
                          "left",
                        border:
                          "1px solid #303037",
                        borderRadius:
                          "12px",
                        background:
                          group.mesocycleActive
                            ? "#1c1c21"
                            : "#151519",
                        color:
                          "#f5f5f5",
                        padding:
                          "13px 15px",
                        marginBottom:
                          "8px",
                        cursor:
                          "pointer",
                      }}
                    >
                      <div>
                        <div
                          style={{
                            fontSize:
                              "14px",
                            fontWeight: 800,
                          }}
                        >
                          {
                            group.mesocycleName
                          }
                        </div>

                        <div
                          style={{
                            marginTop:
                              "3px",
                            fontSize:
                              "11px",
                            opacity: 0.55,
                          }}
                        >
                          {group.mesocycleActive
                            ? "Active"
                            : group.mesocycleEndedAt
                              ? `Ended ${new Date(
                                  group.mesocycleEndedAt,
                                ).toLocaleDateString()}`
                              : "Ended"}
                          {" · "}
                          {
                            group.weeks
                              .length
                          }{" "}
                          {group.weeks
                            .length === 1
                            ? "week"
                            : "weeks"}
                          {" · "}
                          {
                            totalCompletedDays
                          }{" "}
                          days logged
                        </div>
                      </div>

                      <div
                        style={{
                          fontSize:
                            "16px",
                          opacity: 0.45,
                        }}
                      >
                        {isExpanded
                          ? "▾"
                          : "▸"}
                      </div>
                    </button>

                    {isExpanded &&
                      group.weeks.map(
                        (week) => {
                          const weekWorkouts =
                            workouts.filter(
                              (
                                workout,
                              ) =>
                                workout.microcycleId ===
                                week.microcycleId,
                            );

                          const completedDays =
                            new Set(
                              weekWorkouts
                                .map(
                                  (
                                    workout,
                                  ) =>
                                    workout.microcycleDayNumber,
                                )
                                .filter(
                                  (
                                    day,
                                  ): day is number =>
                                    day !==
                                    undefined,
                                ),
                            ).size;

                          return (
                            <button
                              key={`${week.weekNumber}-${week.microcycleId ?? "unknown"}`}
                              type="button"
                              onClick={() =>
                                openWeek(
                                  week,
                                )
                              }
                              style={{
                                display:
                                  "flex",
                                alignItems:
                                  "center",
                                justifyContent:
                                  "space-between",
                                textAlign:
                                  "left",
                                border:
                                  "1px solid #303037",
                                borderRadius:
                                  "12px",
                                background:
                                  "#151519",
                                color:
                                  "#f5f5f5",
                                padding:
                                  "15px",
                                marginBottom:
                                  "9px",
                                marginLeft:
                                  "10px",
                                width:
                                  "calc(100% - 10px)",
                                cursor:
                                  "pointer",
                              }}
                            >
                              <div>
                                <div
                                  style={{
                                    fontSize:
                                      "16px",
                                    fontWeight: 800,
                                  }}
                                >
                                  Week{" "}
                                  {
                                    week.weekNumber
                                  }
                                </div>

                                <div
                                  style={{
                                    marginTop:
                                      "4px",
                                    fontSize:
                                      "11px",
                                    opacity: 0.55,
                                  }}
                                >
                                  {
                                    completedDays
                                  }{" "}
                                  of 7 days
                                  completed
                                </div>
                              </div>

                              <div
                                style={{
                                  fontSize:
                                    "20px",
                                  opacity: 0.45,
                                }}
                              >
                                →
                              </div>
                            </button>
                          );
                        },
                      )}
                  </div>
                );
              },
            );
          })()
        )}
      </div>
    </>
  );
}

/* ============================================================
   HISTORY NUMBER INPUT
============================================================ */

function HistoryNumberInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (
    value: number,
  ) => void;
}) {
  return (
    <div>
      <div
        style={{
          fontSize:
            "10px",
          fontWeight:
            700,
          opacity:
            0.65,
          marginBottom:
            "5px",
        }}
      >
        {label}
      </div>

      <input
        type="number"
        value={
          value ?? ""
        }
        onChange={(
          event,
        ) =>
          onChange(
            Number(
              event.target.value,
            ),
          )
        }
        style={{
          width:
            "100%",
          boxSizing:
            "border-box",
          padding:
            "9px 7px",
          borderRadius:
            "8px",
          border:
            "1px solid #303037",
          background:
            "#1c1c21",
          color:
            "#f5f5f5",
          fontSize:
            "16px",
          fontWeight:
            700,
        }}
      />
    </div>
  );
}

export default App;