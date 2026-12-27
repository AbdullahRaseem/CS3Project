import { exercises } from "./exercises.js";
import { exerciseCatalog } from "./exerciseCatalog.js";
import { makeId } from "./id.js";

export { makeId };

export const catalog = Object.fromEntries(exerciseCatalog.map((item) => [item.id, item]));
export const defaultGyms = [
  { id: "lakeway", name: "Crunch Fitness · Lakeway", description: "Lakeway, Texas. Confirm equipment before generating a plan.", visibility: "Public", equipment: ["Bodyweight"] },
  { id: "home", name: "Home gym", description: "Your private training space.", visibility: "Private", equipment: ["Bodyweight"] },
];
export { workoutPresets as starterRoutines } from "./workoutPresets.js";
export const initialData = {
  gyms: defaultGyms, selectedGym: "lakeway", favoriteGyms: [], routines: [], routineFolders: [], customExercises: [], trainingPlans: [], history: [], goals: [], tasks: [],
  meals: [], recipes: [], mealPlans: [], scheduled: [], foods: [], preferences: { calories: 2000, experience: "Beginner", goal: "General fitness", duration: 45 },
};
export const newRoutine = () => ({ id: makeId(), name: "", exercises: [], sets: 3, reps: 10, rest: 60, gym: "" });
export function localDay(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

export function exerciseUnit(id, exercisesById = catalog) {
  if (exercisesById[id]?.unit) return exercisesById[id].unit;
  if (id === "plank" || id === "farmer-carry") return "Seconds";
  if (id === "bike" || id === "walking") return "Minutes";
  return "Reps";
}

export const volume = (sets) => sets.reduce((total, set) => total + ((set.unit ?? exerciseUnit(set.exercise)) === "Reps" ? set.weight * set.amount : 0), 0);
export const dateLabel = (day) => new Date(day + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" });

export const prescriptions = {
  Strength: { sets: 4, reps: 5, rest: 150 },
  "Muscle growth": { sets: 3, reps: 10, rest: 90 },
  "General fitness": { sets: 3, reps: 10, rest: 60 },
  "Muscular endurance": { sets: 2, reps: 15, rest: 45 },
};

export function generateRoutine(gym, { muscle, goal, experience, duration, excluded }) {
  const available = new Set(gym.equipment.filter((item) => !excluded.includes(item)));
  const level = ["Beginner", "Intermediate", "Advanced"].indexOf(experience);
  const prescription = prescriptions[goal];
  const eligible = exercises.filter((item) =>
    !["Cardio", "Mobility"].includes(item.muscle) &&
    (muscle === "Full Body" || item.muscle === muscle) &&
    ["Beginner", "Intermediate", "Advanced"].indexOf(item.difficulty) <= level &&
    item.equipment.every((equipment) => available.has(equipment))
  );
  const balanced = [...new Set([...muscleGroups.flatMap((group) => eligible.find((item) => item.muscle === group) ?? []), ...eligible])];
  const minutesPerExercise = 2 + Math.ceil(prescription.sets * (40 + prescription.rest) / 60);
  const chosen = balanced.slice(0, Math.floor((duration - 5) / minutesPerExercise));
  if (!chosen.length) return null;
  return {
    id: makeId(), name: muscle + " · " + goal, gym: gym.id, exercises: chosen.map((item) => item.id),
    minutes: 5 + chosen.length * minutesPerExercise, ...prescription,
  };
}

export const muscleGroups = [...new Set(exercises.map((item) => item.muscle))];
export const equipmentOptions = [...new Set(exercises.flatMap((item) => item.equipment))].sort();
export const clock = (seconds) => [
  ...(seconds >= 3600 ? [Math.floor(seconds / 3600)] : []), Math.floor(seconds % 3600 / 60), seconds % 60,
].map((value) => String(value).padStart(2, "0")).join(":");
