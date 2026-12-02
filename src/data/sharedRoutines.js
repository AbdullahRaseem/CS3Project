import { catalog, makeId } from "./planner.js";

const inRange = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;

export function sharedRoutine(routine, description = routine?.description ?? "") {
  const name = typeof routine?.name === "string" ? routine.name.trim() : "";
  const { exercises, sets, reps, rest, targets } = routine ?? {};
  if (!name || name.length > 80 || !Array.isArray(exercises) || !exercises.length || exercises.length > 30 ||
      !inRange(sets, 1, 10) || !inRange(reps, 1, 180) || !inRange(rest, 0, 600)) {
    throw new Error("Use a saved routine with a name and between 1 and 30 exercises.");
  }

  const ids = [...new Set(exercises)];
  if (ids.some((id) => typeof id !== "string" || !Object.hasOwn(catalog, id))) {
    throw new Error("Shared routines use exercises from the built-in library.");
  }
  const details = typeof description === "string" ? description.trim().slice(0, 240) : "";
  const exerciseTargets = Object.fromEntries(ids.flatMap((id) => {
    const target = targets?.[id];
    if (!target || !inRange(target.sets, 1, 10) || !inRange(target.amount, 1, 180) || !inRange(target.rest, 0, 600)) return [];
    return [[id, { sets: target.sets, amount: target.amount, rest: target.rest }]];
  }));
  return {
    name, exercises: ids, sets, reps, rest,
    ...(details && { description: details }),
    ...(Object.keys(exerciseTargets).length && { targets: exerciseTargets }),
  };
}

export function makeRoutineCopy(item, { source, gym = "" }) {
  return {
    ...sharedRoutine(item),
    id: makeId(),
    gym,
    ...(source && { sharedSource: source }),
  };
}
