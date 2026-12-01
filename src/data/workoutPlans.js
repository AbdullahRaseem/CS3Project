import { catalog, exerciseUnit, localDay, makeId, starterRoutines } from "./planner.js";

export const workoutLevels = ["Beginner", "Intermediate", "Advanced"];
export const splits = {
  "Full body": ["Full body", "Full body", "Full body", "Full body"],
  "Upper / lower": ["Upper body", "Lower body", "Upper body", "Lower body"],
  "Push / pull / legs": ["Push", "Pull", "Lower body"],
};

export function exerciseTarget(routine, id) {
  const target = routine.targets?.[id];
  return {
    sets: Number.isInteger(target?.sets) && target.sets >= 1 && target.sets <= 10 ? target.sets : routine.sets,
    amount: Number.isInteger(target?.amount) && target.amount >= 1 && target.amount <= 180 ? target.amount : routine.reps,
    rest: Number.isInteger(target?.rest) && target.rest >= 0 && target.rest <= 600 ? target.rest : routine.rest,
  };
}

export function workoutMetadata(routine) {
  const movements = routine.exercises.map((id) => catalog[id]).filter(Boolean);
  const level = Math.max(0, ...movements.map((item) => workoutLevels.indexOf(item.difficulty)));
  const seconds = movements.reduce((total, item) => {
    const target = exerciseTarget(routine, item.id);
    const unit = exerciseUnit(item.id);
    const active = unit === "Minutes" ? target.amount * 60 : unit === "Seconds" ? target.amount : target.amount * 4;
    return total + target.sets * active + Math.max(0, target.sets - 1) * target.rest + 60;
  }, 0);
  return {
    routine,
    level,
    equipment: [...new Set(movements.flatMap((item) => item.equipment))].sort(),
    minutes: Math.ceil(seconds / 60),
    search: [routine.name, routine.category, ...movements.flatMap((item) => [item.name, item.muscle, ...item.aliases])].join(" ").toLowerCase(),
  };
}

export const workoutLibrary = starterRoutines.map(workoutMetadata);

export function planSession(routine) {
  const id = makeId();
  return { id, label: routine.name, routine: { ...routine, id } };
}

export function generateTrainingPlan({ name, split, count, level, gym }) {
  const days = splits[split]?.slice(0, count);
  if (!days || days.length !== count || !name.trim()) return null;
  const compatible = workoutLibrary.filter((item) =>
    item.level <= workoutLevels.indexOf(level) && item.equipment.every((equipment) => gym.equipment.includes(equipment))
  ).sort((a, b) => b.routine.exercises.length - a.routine.exercises.length);
  const used = new Set();
  const sessions = [];
  for (const category of days) {
    const options = compatible.filter((item) => item.routine.category === category);
    const choice = options.find((item) => !used.has(item.routine.id)) ?? options[0];
    if (!choice) return null;
    used.add(choice.routine.id);
    sessions.push(planSession({ ...choice.routine, gym: gym.id }));
  }
  return { id: makeId(), name: name.trim(), sessions };
}

export function scheduleTrainingPlan({ plan, startDay, weeks, scheduled }) {
  const firstDay = new Date(startDay + "T12:00:00");
  if (Number.isNaN(firstDay.getTime()) || !plan.sessions.length || plan.sessions.length > 7 ||
      !Number.isInteger(weeks) || weeks < 1 || weeks > 4) return [];
  const existing = new Set(scheduled.map((item) => item.day + "/" + item.routine));
  const entries = [];
  for (let week = 0; week < weeks; week++) {
    plan.sessions.forEach((session, index) => {
      const date = new Date(firstDay);
      date.setDate(date.getDate() + week * 7 + Math.floor(index * 7 / plan.sessions.length));
      const day = localDay(date);
      if (!existing.has(day + "/" + session.id)) {
        entries.push({
          id: makeId(), day, routine: session.id, planName: plan.name,
          routineSnapshot: { ...session.routine, id: session.id, name: session.label },
        });
      }
    });
  }
  return entries;
}
