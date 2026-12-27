import { coachNotes, muscleRecovery, nextTarget, suggestWorkout } from "./coach";
import { catalog as builtInCatalog, exerciseUnit } from "./planner";

const day = 86_400_000;
const ago = (time, now) => {
  const days = Math.max(0, Math.floor((now - time) / day));
  return days === 0 ? "today" : days === 1 ? "yesterday" : days + " days ago";
};

// What the AI coach is told. Only built-in exercise names and workout numbers go in.
// Names, email, notes, messages, food, gym, dates, and anything the member typed stay out.
export function coachContext({ data, gym, now = Date.now() }) {
  const { preferences } = data;
  const history = data.history.map((entry) => ({ ...entry, sets: entry.sets.filter((set) => builtInCatalog[set.exercise]) }))
    .filter((entry) => entry.sets.length);
  const lines = [
    `Goal: ${preferences.goal}. Experience: ${preferences.experience}. Time per workout: ${preferences.duration} minutes.`,
    `Equipment: ${gym.equipment.join(", ") || "not set"}.`,
  ];
  const recent = history.slice(0, 8);
  if (!recent.length) lines.push("No workouts logged yet.");
  else {
    lines.push("Recent workouts, newest first (weights in pounds, 0 means bodyweight):");
    for (const entry of recent) {
      const exercises = new Map();
      for (const set of entry.sets) exercises.set(set.exercise, [...(exercises.get(set.exercise) ?? []), set]);
      lines.push(`- ${ago(entry.created ?? new Date(entry.day + "T12:00:00").getTime(), now)}: ` + [...exercises].map(([id, sets]) =>
        `${builtInCatalog[id].name} ${sets.map((set) => `${set.weight || 0}x${set.amount}`).join(", ")}${exerciseUnit(id) === "Reps" ? "" : " " + exerciseUnit(id).toLowerCase()}`).join("; "));
    }
    lines.push("Muscle recovery: " + muscleRecovery(history, builtInCatalog, now).map((item) => `${item.name} ${item.percent}%`).join(", ") + ".");
    const targets = [...new Set(recent.flatMap((entry) => entry.sets.map((set) => set.exercise)))].slice(0, 8).flatMap((id) => {
      const target = nextTarget(history, id, 10, builtInCatalog, now);
      return target ? [`${builtInCatalog[id].name} ${target.weight || 0}x${target.amount}`] : [];
    });
    if (targets.length) lines.push("App's next targets: " + targets.join("; ") + ".");
    lines.push(...coachNotes(history, builtInCatalog, now).map((note) => "App note: " + note.text));
  }
  const advice = suggestWorkout({ history, gym, preferences, now });
  if (advice?.routine) lines.push(`App's suggestion today: ${advice.routine.name} (${advice.routine.exercises.map((id) => builtInCatalog[id].name).join(", ")}).`);
  else if (advice?.rest) lines.push("App's suggestion today: rest.");
  return lines.join("\n");
}
