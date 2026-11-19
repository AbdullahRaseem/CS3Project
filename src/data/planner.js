import { exercises } from "./exercises";

export const catalog = Object.fromEntries(exercises.map((item) => [item.id, item]));
export const defaultGyms = [
  { id: "lakeway", name: "Crunch Fitness · Lakeway", description: "Lakeway, Texas. Confirm equipment before generating a plan.", visibility: "Public", equipment: ["Bodyweight"] },
  { id: "home", name: "Home gym", description: "Your private training space.", visibility: "Private", equipment: ["Bodyweight"] },
];
export const starterRoutines = [
  { id: "starter-full", name: "Full-body foundations", gym: "", exercises: ["push-up", "goblet-squat", "dumbbell-row", "plank"], sets: 3, reps: 10, rest: 60 },
  { id: "starter-upper", name: "Upper-body strength", gym: "", exercises: ["dumbbell-bench", "pulldown", "overhead-press"], sets: 3, reps: 6, rest: 120 },
];
export const initialData = {
  gyms: defaultGyms, selectedGym: "lakeway", routines: [], history: [], goals: [], tasks: [],
  meals: [], recipes: [], scheduled: [], foods: [], preferences: { calories: 2000, experience: "Beginner", goal: "General fitness", duration: 45 },
};
export const makeId = () => crypto.randomUUID();
export function localDay(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

export function exerciseUnit(id) {
  if (id === "plank" || id === "farmer-carry") return "Seconds";
  if (id === "bike") return "Minutes";
  return "Reps";
}

export const volume = (sets) => sets.reduce((total, set) => total + (exerciseUnit(set.exercise) === "Reps" ? set.weight * set.amount : 0), 0);
export const dateLabel = (day) => new Date(day + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" });

