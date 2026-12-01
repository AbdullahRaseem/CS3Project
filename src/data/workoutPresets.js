// Presets use the same exercise IDs as the logger and exercise library.
const sessions = {
  "Full body": [
    ["mat-foundations", "Mat foundations", ["split-squat", "push-up", "dead-bug", "wall-slide"]],
    ["no-gear-circuit", "No-equipment circuit", ["push-up", "split-squat", "plank", "walking"]],
    ["compact-strength", "Compact dumbbell strength", ["goblet-squat", "overhead-press", "rdl", "farmer-carry"]],
    ["db-foundations", "Dumbbell and bench foundations", ["goblet-squat", "dumbbell-row", "incline-push-up", "dead-bug"]],
    ["carry-day", "Squat and carry", ["goblet-squat", "farmer-carry", "plank"]],
    ["strength-mix", "Rack and dumbbell session", ["back-squat", "dumbbell-bench", "dumbbell-row", "dead-bug"]],
    ["full-gym", "Cable and dumbbell full body", ["goblet-squat", "dumbbell-bench", "pulldown", "farmer-carry"]],
  ],
  "Upper body": [
    ["bench-basics", "Bench and dumbbell basics", ["incline-push-up", "dumbbell-row", "dumbbell-curl"]],
    ["upper-circuit", "Upper-body circuit", ["dumbbell-bench", "dumbbell-row", "lateral-raise", "dumbbell-curl"]],
    ["gym-upper", "Bench and cable upper body", ["dumbbell-bench", "pulldown", "lateral-raise", "pushdown"]],
    ["overhead-row", "Overhead press and row", ["overhead-press", "dumbbell-row", "wall-slide"]],
    ["pull-up-upper", "Press and pull-up", ["pull-up", "dumbbell-bench", "dumbbell-row", "push-up"]],
    ["upper-at-home", "Upper body at home", ["wall-slide", "push-up", "plank"]],
  ],
  "Lower body": [
    ["lower-at-home", "Lower body at home", ["split-squat", "dead-bug", "walking"]],
    ["squat-basics", "Squat foundations", ["split-squat", "goblet-squat", "plank"]],
    ["hinge-and-core", "Hinge and core", ["rdl", "split-squat", "dead-bug"]],
    ["dumbbell-legs", "Dumbbell legs", ["goblet-squat", "rdl", "split-squat", "farmer-carry"]],
    ["rack-lower", "Rack and hinge session", ["back-squat", "rdl", "plank"]],
    ["rack-and-split", "Rack and split squat", ["back-squat", "split-squat", "goblet-squat"]],
    ["leg-day-bike", "Leg day with cycling", ["bike", "goblet-squat", "split-squat", "dead-bug"]],
  ],
  Push: [
    ["push-beginner", "Push-up practice", ["incline-push-up", "push-up", "dead-bug"]],
    ["push-at-home", "Bodyweight push day", ["wall-slide", "push-up", "plank"]],
    ["chest-and-triceps", "Chest and triceps", ["dumbbell-bench", "incline-push-up", "pushdown"]],
    ["dumbbell-push", "Dumbbell push day", ["dumbbell-bench", "overhead-press", "lateral-raise"]],
    ["push-shoulder", "Shoulder-focused push", ["wall-slide", "overhead-press", "lateral-raise", "push-up"]],
    ["push-cable", "Press and cable pushdown", ["overhead-press", "pushdown", "incline-push-up"]],
  ],
  Pull: [
    ["row-basics", "Row foundations", ["wall-slide", "dumbbell-row", "dumbbell-curl"]],
    ["pull-beginnings", "Cable pull foundations", ["wall-slide", "pulldown", "dumbbell-curl"]],
    ["vertical-and-row", "Pulldown and row", ["pulldown", "dumbbell-row", "dumbbell-curl"]],
    ["carry-and-row", "Rows and grip", ["dumbbell-row", "farmer-carry", "dead-bug"]],
    ["pull-up-and-carry", "Pull-ups and carries", ["pull-up", "farmer-carry", "dumbbell-curl"]],
    ["vertical-pull", "Vertical pulling session", ["pull-up", "pulldown", "plank"]],
  ],
  Core: [
    ["core-basics", "Core foundations", ["dead-bug", "plank"]],
    ["standing-core", "Standing and floor core", ["farmer-carry", "dead-bug", "plank"]],
    ["core-stability", "Core and single-leg control", ["split-squat", "plank", "dead-bug"]],
    ["core-and-posture", "Core and upper-back control", ["wall-slide", "dead-bug", "plank"]],
    ["core-and-row", "Core and supported row", ["dumbbell-row", "plank", "dead-bug"]],
    ["core-and-hinge", "Hinge stability", ["rdl", "dead-bug", "plank", "farmer-carry"]],
  ],
  Cardio: [
    ["walking-break", "Short walking break", ["walking"], { walking: [1, 12, 0] }],
    ["steady-walk", "Steady park walk", ["walking"], { walking: [1, 25, 0] }],
    ["bike-break", "Short bike session", ["bike"], { bike: [1, 12, 0] }],
    ["steady-cycle", "Steady indoor ride", ["bike"], { bike: [1, 25, 0] }],
    ["walk-and-core", "Walk and core", ["walking", "dead-bug", "plank"], { walking: [1, 18, 0] }],
    ["walk-and-bike", "Walk and cycle", ["walking", "bike"], { walking: [1, 10, 0], bike: [1, 15, 0] }],
  ],
  Mobility: [
    ["wall-reset", "Shoulder mobility break", ["wall-slide"]],
    ["move-and-walk", "Mobility and easy walk", ["wall-slide", "walking"], { walking: [1, 10, 0] }],
    ["movement-control", "Slow movement practice", ["wall-slide", "dead-bug", "split-squat"]],
    ["upright-warmup", "Upright warm-up", ["walking", "wall-slide", "split-squat"], { walking: [1, 5, 0] }],
  ],
};

const defaultTargets = { plank: [2, 25, 45], "farmer-carry": [2, 25, 60], bike: [1, 10, 0], walking: [1, 10, 0], "wall-slide": [2, 8, 30] };
const preset = (id, name, category, exercises, targets = {}) => ({
  id, name, category, exercises, gym: "", sets: 2, reps: 10, rest: 60,
  targets: Object.fromEntries(exercises.flatMap((exercise) => {
    const target = targets[exercise] ?? defaultTargets[exercise];
    return target ? [[exercise, { sets: target[0], amount: target[1], rest: target[2] }]] : [];
  })),
});

// Preserve the IDs used by existing calendar entries.
export const workoutPresets = [
  { ...preset("starter-full", "Full-body foundations", "Full body", ["push-up", "goblet-squat", "dumbbell-row", "plank"]), sets: 3 },
  { ...preset("starter-upper", "Upper-body strength", "Upper body", ["dumbbell-bench", "pulldown", "overhead-press"]), sets: 3, reps: 6, rest: 120 },
  ...Object.entries(sessions).flatMap(([category, routines]) =>
    routines.map(([id, name, exercises, targets]) => preset("starter-" + id, name, category, exercises, targets))),
];
