import type { MuscleGroup } from "./db";

export type DefaultExercise = {
  key: string;
  name: string;
  description: string;
  primaryMuscle: MuscleGroup;
  secondaryMuscle?: MuscleGroup | null;
};

export const DEFAULT_EXERCISES: DefaultExercise[] = [
  // CHEST
  {
    key: "barbell-bench-press",
    name: "Barbell Bench Press",
    description:
      "Flat barbell press emphasizing the chest through a controlled range of motion.",
    primaryMuscle: "pecs",
    secondaryMuscle: "triceps",
  },
  {
    key: "barbell-incline-press",
    name: "Barbell Incline Press",
    description:
      "Incline barbell press emphasizing the upper chest while maintaining controlled shoulder and elbow movement.",
    primaryMuscle: "pecs",
    secondaryMuscle: "triceps",
  },
  {
    key: "cambered-bar-incline-press",
    name: "Cambered Bar Incline Press",
    description:
      "Incline press using a cambered bar to allow additional range of motion and a deeper loaded chest stretch.",
    primaryMuscle: "pecs",
    secondaryMuscle: "triceps",
  },
  {
    key: "incline-dumbbell-press",
    name: "Incline Dumbbell Press",
    description:
      "Incline dumbbell press emphasizing the upper chest through a controlled pressing range.",
    primaryMuscle: "pecs",
    secondaryMuscle: "triceps",
  },
  {
    key: "machine-chest-press",
    name: "Machine Chest Press",
    description:
      "Machine-based horizontal press providing stable resistance while emphasizing the chest.",
    primaryMuscle: "pecs",
    secondaryMuscle: "triceps",
  },
  {
    key: "flat-dumbbell-fly",
    name: "Flat Dumbbell Fly",
    description:
      "Flat-bench fly emphasizing horizontal shoulder adduction and a controlled loaded chest stretch.",
    primaryMuscle: "pecs",
  },
  {
    key: "cable-fly",
    name: "Cable Fly",
    description:
      "Cable fly emphasizing chest adduction with continuous resistance throughout the movement.",
    primaryMuscle: "pecs",
  },
  {
    key: "pec-deck",
    name: "Pec Deck",
    description:
      "Machine fly emphasizing controlled chest contraction and shoulder adduction.",
    primaryMuscle: "pecs",
  },
  {
    key: "deficit-push-up",
    name: "Deficit Push-Up",
    description:
      "Push-up performed with the hands elevated on handles or plates to increase range of motion and chest stretch.",
    primaryMuscle: "pecs",
    secondaryMuscle: "triceps",
  },

  // LATS
  {
    key: "pull-up",
    name: "Pull-Up",
    description:
      "Vertical pulling movement emphasizing the lats while driving the elbows down toward the torso.",
    primaryMuscle: "lats",
    secondaryMuscle: "biceps",
  },
  {
    key: "assisted-pull-up",
    name: "Assisted Pull-Up",
    description:
      "Assisted vertical pull allowing controlled full-range repetitions while emphasizing the lats.",
    primaryMuscle: "lats",
    secondaryMuscle: "biceps",
  },
  {
    key: "lat-pulldown",
    name: "Lat Pulldown",
    description:
      "Cable vertical pull emphasizing shoulder extension and elbow drive toward the torso.",
    primaryMuscle: "lats",
    secondaryMuscle: "biceps",
  },
  {
    key: "single-arm-cable-pulldown",
    name: "Single-Arm Cable Pulldown",
    description:
      "Unilateral cable pulldown emphasizing the lat through shoulder extension and controlled range of motion.",
    primaryMuscle: "lats",
    secondaryMuscle: "biceps",
  },
  {
    key: "chest-supported-lat-row",
    name: "Chest-Supported Lat Row",
    description:
      "Chest-supported row performed with an elbow path biased toward the hip to emphasize the lats.",
    primaryMuscle: "lats",
    secondaryMuscle: "biceps",
  },
  {
    key: "lat-prayer",
    name: "Lat Prayer",
    description:
      "Cable pullover variation emphasizing shoulder extension and strong lat contraction through the shortened position.",
    primaryMuscle: "lats",
  },

  // UPPER BACK
  {
    key: "chest-supported-row",
    name: "Chest-Supported Row",
    description:
      "Chest-supported horizontal row minimizing lower-back fatigue while emphasizing the upper back.",
    primaryMuscle: "upperBack",
    secondaryMuscle: "biceps",
  },
  {
    key: "cable-row",
    name: "Cable Row",
    description:
      "Horizontal cable row emphasizing controlled scapular retraction and upper-back loading.",
    primaryMuscle: "upperBack",
    secondaryMuscle: "biceps",
  },
  {
    key: "machine-row",
    name: "Machine Row",
    description:
      "Stable machine-based horizontal row emphasizing the upper back through controlled scapular movement.",
    primaryMuscle: "upperBack",
    secondaryMuscle: "biceps",
  },
  {
    key: "kelso-shrug",
    name: "Kelso Shrug",
    description:
      "Chest-supported scapular retraction movement emphasizing the mid and upper back without turning the movement into a conventional row.",
    primaryMuscle: "upperBack",
  },
  {
    key: "upright-row",
    name: "Upright Row",
    description:
      "Vertical pulling movement emphasizing the lateral delts and upper back while keeping the load close to the body.",
    primaryMuscle: "sideDelts",
    secondaryMuscle: "upperBack",
  },
  {
    key: "dead-hang",
    name: "Dead Hang",
    description:
      "Timed hang from a pull-up bar used to develop grip, hanging capacity, and shoulder tolerance.",
    primaryMuscle: "forearms",
  },

  // GLUTES
  {
    key: "barbell-hip-thrust",
    name: "Barbell Hip Thrust",
    description:
      "Hip extension movement emphasizing the glutes through a controlled lockout and shortened position.",
    primaryMuscle: "glutes",
  },
  {
    key: "romanian-deadlift",
    name: "Romanian Deadlift",
    description:
      "Hip-hinge movement emphasizing the hamstrings and glutes through controlled hip flexion and extension.",
    primaryMuscle: "hamstrings",
    secondaryMuscle: "glutes",
  },
  {
    key: "bulgarian-split-squat",
    name: "Bulgarian Split Squat",
    description:
      "Unilateral squat variation emphasizing the quads and glutes through a deep controlled range of motion.",
    primaryMuscle: "glutes",
    secondaryMuscle: "quads",
  },

  // QUADS
  {
    key: "back-squat",
    name: "Back Squat",
    description:
      "Barbell squat emphasizing the quads and glutes through a controlled full range of motion.",
    primaryMuscle: "quads",
    secondaryMuscle: "glutes",
  },
  {
    key: "front-squat",
    name: "Front Squat",
    description:
      "Front-loaded squat encouraging an upright torso and strong quadriceps contribution.",
    primaryMuscle: "quads",
    secondaryMuscle: "glutes",
  },
  {
    key: "heel-elevated-squat",
    name: "Heel-Elevated Squat",
    description:
      "Squat performed with elevated heels to allow greater knee travel and emphasize the quadriceps.",
    primaryMuscle: "quads",
    secondaryMuscle: "glutes",
  },
  {
    key: "heel-elevated-dumbbell-squat",
    name: "Heel-Elevated Dumbbell Squat",
    description:
      "Dumbbell squat with elevated heels allowing increased knee flexion and a more upright torso.",
    primaryMuscle: "quads",
    secondaryMuscle: "glutes",
  },
  {
    key: "leg-press",
    name: "Leg Press",
    description:
      "Machine squat pattern emphasizing the quadriceps through controlled knee and hip flexion.",
    primaryMuscle: "quads",
    secondaryMuscle: "glutes",
  },
  {
    key: "hack-squat",
    name: "Hack Squat",
    description:
      "Machine squat variation providing a stable setup and strong quadriceps loading.",
    primaryMuscle: "quads",
    secondaryMuscle: "glutes",
  },
  {
    key: "leg-extension",
    name: "Leg Extension",
    description:
      "Open-chain knee extension isolating the quadriceps through controlled flexion and extension.",
    primaryMuscle: "quads",
  },

  // HAMSTRINGS
  {
    key: "seated-leg-curl",
    name: "Seated Leg Curl",
    description:
      "Seated knee-flexion movement emphasizing the hamstrings in a lengthened position.",
    primaryMuscle: "hamstrings",
  },
  {
    key: "lying-leg-curl",
    name: "Lying Leg Curl",
    description:
      "Machine knee-flexion movement emphasizing the hamstrings through controlled repetitions.",
    primaryMuscle: "hamstrings",
  },
  {
    key: "nordic-curl",
    name: "Nordic Curl",
    description:
      "Bodyweight hamstring curl emphasizing controlled eccentric knee flexion and high hamstring loading.",
    primaryMuscle: "hamstrings",
  },

  // SIDE DELTS
  {
    key: "lateral-raise",
    name: "Lateral Raise",
    description:
      "Shoulder abduction movement emphasizing the lateral deltoid while minimizing momentum.",
    primaryMuscle: "sideDelts",
  },
  {
    key: "cable-lateral-raise",
    name: "Cable Lateral Raise",
    description:
      "Cable lateral raise providing consistent resistance while emphasizing the lateral deltoid.",
    primaryMuscle: "sideDelts",
  },
  {
    key: "machine-lateral-raise",
    name: "Machine Lateral Raise",
    description:
      "Machine-based shoulder abduction movement emphasizing the lateral deltoid with a stable setup.",
    primaryMuscle: "sideDelts",
  },

  // BICEPS
  {
    key: "flat-bench-biceps-curl",
    name: "Flat-Bench Biceps Curl",
    description:
      "Curl performed with the upper arm positioned behind the torso to increase the loaded lengthened position of the biceps.",
    primaryMuscle: "biceps",
  },
  {
    key: "preacher-curl",
    name: "Preacher Curl",
    description:
      "Supported curl limiting shoulder movement and emphasizing controlled elbow flexion.",
    primaryMuscle: "biceps",
  },
  {
    key: "incline-dumbbell-curl",
    name: "Incline Dumbbell Curl",
    description:
      "Dumbbell curl performed on an incline bench to place the biceps under greater lengthened tension.",
    primaryMuscle: "biceps",
  },
  {
    key: "hammer-curl",
    name: "Hammer Curl",
    description:
      "Neutral-grip curl emphasizing the brachialis and biceps while allowing a strong controlled contraction.",
    primaryMuscle: "biceps",
  },

  // TRICEPS
  {
    key: "skull-crusher",
    name: "Skull Crusher",
    description:
      "Lying triceps extension emphasizing the triceps through controlled elbow flexion and extension.",
    primaryMuscle: "triceps",
  },
  {
    key: "overhead-triceps-extension",
    name: "Overhead Triceps Extension",
    description:
      "Overhead extension emphasizing the triceps in a lengthened shoulder position.",
    primaryMuscle: "triceps",
  },
  {
    key: "cable-triceps-pushdown",
    name: "Cable Triceps Pushdown",
    description:
      "Cable elbow-extension movement emphasizing the triceps through a controlled range of motion.",
    primaryMuscle: "triceps",
  },
  {
    key: "close-grip-bench-press",
    name: "Close-Grip Bench Press",
    description:
      "Narrower-grip bench press increasing triceps contribution while still training the chest and shoulders.",
    primaryMuscle: "triceps",
    secondaryMuscle: "pecs",
  },

  // CALVES
  {
    key: "standing-calf-raise",
    name: "Standing Calf Raise",
    description:
      "Standing plantar-flexion movement emphasizing the gastrocnemius through a controlled stretch and contraction.",
    primaryMuscle: "calves",
  },
  {
    key: "seated-calf-raise",
    name: "Seated Calf Raise",
    description:
      "Seated plantar-flexion movement emphasizing the soleus through controlled ankle movement.",
    primaryMuscle: "calves",
  },

  // ABS
  {
    key: "dragon-flag",
    name: "Dragon Flag",
    description:
      "Advanced bodyweight trunk movement requiring a rigid body while controlling the lowering and raising phase.",
    primaryMuscle: "abs",
  },
  {
    key: "cable-crunch",
    name: "Cable Crunch",
    description:
      "Loaded spinal-flexion movement emphasizing the abdominal muscles through controlled trunk flexion.",
    primaryMuscle: "abs",
  },
  {
    key: "hanging-leg-raise",
    name: "Hanging Leg Raise",
    description:
      "Hanging trunk movement emphasizing the abs through controlled hip flexion and pelvic movement.",
    primaryMuscle: "abs",
  },

  // FOREARMS
  {
    key: "wrist-curl",
    name: "Wrist Curl",
    description:
      "Wrist-flexion movement isolating the forearm flexors through controlled repetitions.",
    primaryMuscle: "forearms",
  },
  {
    key: "reverse-wrist-curl",
    name: "Reverse Wrist Curl",
    description:
      "Wrist-extension movement emphasizing the forearm extensors through controlled repetitions.",
    primaryMuscle: "forearms",
  },
];