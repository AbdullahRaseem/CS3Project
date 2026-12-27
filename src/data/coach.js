import { exercises } from "./exercises.js";
import { catalog as builtInCatalog, exerciseUnit, generateRoutine, prescriptions } from "./planner";

// General training rules applied to the member's own log. Nothing leaves the device.
const hour = 3_600_000;
const day = 24 * hour;
export const coachMuscles = ["Chest", "Back", "Legs", "Shoulders", "Biceps", "Triceps", "Abs"];

const alsoWorks = [
  [/pector|chest/i, "Chest"], [/lat|rhomboid|back|trap|erector/i, "Back"], [/glute|quad|hamstring|calves|soleus|gastroc|adduct|abduct|leg/i, "Legs"],
  [/delt|shoulder/i, "Shoulders"], [/bicep|brachi/i, "Biceps"], [/tricep/i, "Triceps"], [/abdom|abs|oblique/i, "Abs"],
];
// "Triceps brachii" and "Quadratus lumborum" would otherwise match the wrong group.
const muscleGroup = (name) => /tricep/i.test(name) ? "Triceps" : /lumborum/i.test(name) ? "Back" : /lateral delt/i.test(name) ? "Shoulders"
  : alsoWorks.find(([pattern]) => pattern.test(name))?.[1];

const entryTime = (entry) => Number.isFinite(entry.created) ? entry.created : new Date(entry.day + "T12:00:00").getTime();
const newestFirst = (history) => history.toSorted((a, b) => entryTime(b) - entryTime(a));

export function exerciseSessions(history, id) {
  return newestFirst(history).flatMap((entry) => {
    const sets = entry.sets.filter((set) => set.exercise === id && set.amount > 0);
    if (!sets.length) return [];
    const weight = Math.max(...sets.map((set) => set.weight || 0));
    const top = sets.filter((set) => (set.weight || 0) === weight);
    return [{ time: entryTime(entry), day: entry.day, effort: entry.effort?.[id], eased: Boolean(entry.eased?.includes(id)), weight, amount: Math.min(...top.map((set) => set.amount)),
      strength: Math.max(...sets.map((set) => (set.weight || 1) * (1 + Math.min(set.amount, 30) / 30))) }];
  });
}

export const roundWeight = (value) => Math.max(2.5, Math.round(value / 2.5) * 2.5);

export const weightStep = (id, weight, catalog = builtInCatalog) => weight < 20 ? 2.5 : catalog[id]?.muscle === "Legs" && weight >= 100 ? 10 : 5;

// Lighter days don't show what someone can lift, so progress is judged on full sessions.
const fullSessions = (sessions) => sessions.some((item) => !item.eased) ? sessions.filter((item) => !item.eased) : sessions;

// What to aim for next, based on how the last sessions went against the planned reps.
export function nextTarget(history, id, amount, catalog = builtInCatalog, now = Date.now()) {
  const all = exerciseSessions(history, id);
  const sessions = fullSessions(all);
  const last = sessions[0];
  const when = last === all[0] ? "last time" : "in your last full session";
  const unit = exerciseUnit(id, catalog);
  if (!last || unit === "Minutes") return null;
  if (unit === "Seconds") return last.amount >= amount
    ? { weight: last.weight, amount: Math.min(180, last.amount + 5), reason: `You held ${last.amount} seconds ${when}.` }
    : { weight: last.weight, amount: Math.min(amount, last.amount + 5), reason: "Build toward your target time." };
  if (!last.weight) return { weight: 0, amount: Math.min(30, last.amount + 1),
    reason: last.amount >= 30 ? "You’re at 30 reps. Try a harder variation." : `One more than the ${last.amount} you did ${when}.` };

  const away = Math.floor((now - all[0].time) / day);
  if (away >= 21) return { weight: roundWeight(last.weight * 0.9), amount, dropped: true, reason: `It’s been ${away} days, so start a little lighter.` };
  if (last.amount >= amount) {
    const step = weightStep(id, last.weight, catalog);
    const before = sessions[1];
    // One very hard session at a new weight is worth repeating. A second one isn't.
    if (last.effort === "hard" && !(before?.weight === last.weight && before.amount >= amount)) {
      return { weight: last.weight, amount, reason: `You got every rep ${when}, but it was very hard. Repeat it once.` };
    }
    if (last.effort === "easy") return { weight: last.weight + step * 2, amount, reason: `You got every rep ${when} and it felt easy. Take a bigger step.` };
    return { weight: last.weight + step, amount, reason: `Every top set reached ${amount} reps ${when}. Time to go up.` };
  }
  const recent = sessions.slice(0, 3);
  if (recent.length === 3 && recent.every((item) => item.weight >= last.weight && item.amount < amount)) {
    return { weight: roundWeight(last.weight * 0.9), amount, dropped: true, reason: "Three sessions short of your reps. Drop back and build up again." };
  }
  return { weight: last.weight, amount: last.amount + 1, reason: `Same weight, one more rep than the ${last.amount} you did ${when}.` };
}

// Rough recovery per muscle: more hard sets need more rest, up to three days.
export function muscleRecovery(history, catalog = builtInCatalog, now = Date.now()) {
  const status = new Map(coachMuscles.map((name) => [name, { name, percent: 100, last: null, weekSets: 0 }]));
  for (const entry of history) {
    const age = Math.max(0, now - entryTime(entry));
    const work = new Map();
    const trained = new Set();
    for (const set of entry.sets) {
      const item = catalog[set.exercise];
      if (!item || ["Cardio", "Mobility"].includes(item.muscle)) continue;
      const helpers = new Set((item.secondary ?? []).map(muscleGroup));
      trained.add(item.muscle);
      for (const name of coachMuscles) {
        const share = item.muscle === name ? 1 : helpers.has(name) ? 0.5 : 0;
        if (share) work.set(name, (work.get(name) ?? 0) + share);
      }
    }
    for (const [name, sets] of work) {
      const muscle = status.get(name);
      const needed = (sets < 4 ? 24 : sets < 8 ? 48 : 72) * hour;
      muscle.percent = Math.min(muscle.percent, Math.round(age / needed * 100));
      if (age < 7 * day) muscle.weekSets += sets;
      // A muscle that only helped still needs its own session, so only direct work resets this.
      if (trained.has(name) && (muscle.last === null || age < now - muscle.last)) muscle.last = now - age;
    }
  }
  return [...status.values()];
}

const focuses = [
  { name: "Push day", muscles: ["Chest", "Shoulders", "Triceps"] },
  { name: "Pull day", muscles: ["Back", "Biceps"] },
  { name: "Leg day", muscles: ["Legs", "Abs"] },
];
const levels = ["Beginner", "Intermediate", "Advanced"];
const listOf = (names) => new Intl.ListFormat(undefined, { type: "conjunction" }).format(names.map((name) => name.toLocaleLowerCase()));

// Today's workout: the most rested focus, using movements the member already does where possible.
export function suggestWorkout({ history, gym, preferences, sore = [], catalog = builtInCatalog, now = Date.now() }) {
  const { goal, experience, duration } = preferences;
  const plan = prescriptions[goal] ?? prescriptions["General fitness"];
  if (!history.length) {
    const first = generateRoutine(gym, { muscle: "Full Body", goal: prescriptions[goal] ? goal : "General fitness", experience, duration, excluded: [] });
    return first && { routine: { ...first, name: "Full body starter" }, reason: "A balanced first session. Suggestions get personal once you log it." };
  }

  const recovery = new Map(muscleRecovery(history, catalog, now).map((item) => [item.name, item]));
  const waited = (name) => Math.min(14, recovery.get(name).last === null ? 14 : (now - recovery.get(name).last) / day);
  for (const name of sore) if (recovery.has(name)) recovery.get(name).percent = Math.min(50, recovery.get(name).percent);
  const rested = focuses.filter(({ muscles: [main] }) => !sore.includes(main)).filter(({ muscles: [main] }) => recovery.get(main).percent >= 80 || waited(main) >= 5)
    .toSorted((a, b) => waited(b.muscles[0]) - waited(a.muscles[0]));
  if (!rested.length) return { rest: true, reason: "Your main muscle groups are still recovering. Rest, walk, or do some mobility work." };

  const available = new Set(gym.equipment);
  const uses = new Map();
  for (const entry of history) for (const id of new Set(entry.sets.map((set) => set.exercise))) {
    const item = catalog[id];
    if (item && (entry.gym === gym.id || item.equipment.every((part) => available.has(part)))) uses.set(id, (uses.get(id) ?? 0) + 1);
  }
  const familiar = [...uses].toSorted((a, b) => b[1] - a[1]).map(([id]) => catalog[id]);
  const eligible = exercises.filter((item) => levels.indexOf(item.difficulty) <= Math.max(0, levels.indexOf(experience))
    && item.equipment.every((part) => available.has(part)));
  const limit = Math.min(6, Math.max(2, Math.floor((duration - 5) / (2 + Math.ceil(plan.sets * (40 + plan.rest) / 60)))));
  const known = [...new Set([...familiar, ...eligible])];
  // Skip a focus this gym has no equipment for.
  const lead = rested.find(({ muscles: [main] }) => known.some((item) => item.muscle === main));
  if (!lead) return null;
  const ready = lead.muscles.filter((name, index) => (index === 0 || recovery.get(name).percent >= 60) && known.some((item) => item.muscle === name));
  const pools = ready.map((name) => known.filter((item) => item.muscle === name));
  const chosen = [];
  // Two for the main muscle first, then take turns.
  chosen.push(...pools[0].splice(0, 2));
  while (chosen.length < limit && pools.some((pool) => pool.length)) {
    for (const pool of [...pools.slice(1), pools[0]]) if (pool.length && chosen.length < limit) chosen.push(pool.shift());
  }

  const targets = Object.fromEntries(chosen.map((item) => {
    const amount = exerciseUnit(item.id, catalog) === "Reps" ? plan.reps : 30;
    return [item.id, { sets: plan.sets, amount, rest: plan.rest }];
  }));
  const last = recovery.get(lead.muscles[0]).last;
  const days = last === null ? null : Math.floor((now - last) / day);
  return {
    routine: { name: lead.name, gym: gym.id, exercises: chosen.map((item) => item.id), ...plan, targets },
    reason: days === null ? `You haven’t logged ${listOf([lead.muscles[0]])} yet.`
      : `${listOf(ready)[0].toLocaleUpperCase()}${listOf(ready).slice(1)} ${ready.length > 1 ? "are" : "is"} rested. Last trained ${days < 1 ? "today" : days === 1 ? "yesterday" : days + " days ago"}.`,
  };
}

// Short notes on lifts that stopped improving and muscles that were left out.
export function coachNotes(history, catalog = builtInCatalog, now = Date.now()) {
  const ids = [...new Set(newestFirst(history).slice(0, 20).flatMap((entry) => entry.sets.map((set) => set.exercise)))];
  const stalled = ids.flatMap((id) => {
    const sessions = fullSessions(exerciseSessions(history, id));
    if (!catalog[id] || sessions.length < 5 || now - sessions[0].time > 21 * day || !sessions[0].weight) return [];
    const best = (items) => Math.max(...items.map((item) => item.strength));
    return best(sessions.slice(0, 3)) <= best(sessions.slice(3))
      ? [{ id, text: `${catalog[id].name} hasn’t improved in 3 sessions. Try a lighter week, more rest between sets, or a similar exercise.` }] : [];
  });
  const missed = history.length >= 4 ? muscleRecovery(history, catalog, now).filter((item) => item.last === null || now - item.last > 10 * day) : [];
  return [
    ...stalled.slice(0, 3),
    ...(missed.length ? [{ id: "missed", text: `No exercises aimed at ${listOf(missed.map((item) => item.name))} in the last 10 days.` }] : []),
  ];
}
