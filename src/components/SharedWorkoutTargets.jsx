import { catalog, exerciseUnit } from "../data/planner";
import { exerciseTarget } from "../data/workoutPlans";
import "./SharedWorkoutTargets.css";

export default function SharedWorkoutTargets({ routine }) {
  const exercises = Array.isArray(routine.exercises) ? routine.exercises : [];
  if (!exercises.length) return null;

  return <ul className="shared-workout-targets" aria-label="Exercise targets">
    {exercises.map((id, index) => {
      const exercise = typeof id === "string" && Object.hasOwn(catalog, id) ? catalog[id] : null;
      const { sets, amount } = exerciseTarget(routine, id);
      const unit = exerciseUnit(id);
      const target = Number.isFinite(sets) && Number.isFinite(amount)
        ? `${sets} ${sets === 1 ? "set" : "sets"} × ${amount} ${amount === 1 ? unit.toLowerCase().slice(0, -1) : unit.toLowerCase()}`
        : "Target unavailable";
      return <li key={index}><strong>{exercise?.name ?? "Exercise"}</strong><span>{target}</span></li>;
    })}
  </ul>;
}
