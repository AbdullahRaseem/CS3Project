import { nextTarget, roundWeight, weightStep } from "./coach";
import { catalog as builtInCatalog, exerciseUnit } from "./planner";

// How today's plan changes with sleep, energy, and sore muscles. Everything stays in the member's own account.
export const sleepOptions = [["short", "Under 5 h"], ["ok", "5 to 7 h"], ["good", "7 h or more"]];
export const energyOptions = [["low", "Low"], ["ok", "Okay"], ["high", "High"]];
export const effortOptions = [["easy", "Easy"], ["good", "About right"], ["hard", "Very hard"]];

export const todaysCheckin = (preferences, today) => preferences.checkin?.day === today ? preferences.checkin : null;

const normal = { sets: 0, weight: 1, reason: "" };

// What to hold back on for one exercise. Poor sleep or a sore muscle takes off a set and some weight.
export function easeFor(exercise, checkin) {
  if (!checkin || !exercise || ["Cardio", "Mobility"].includes(exercise.muscle)) return normal;
  const sore = checkin.sore?.includes(exercise.muscle);
  const why = [checkin.sleep === "short" && "you slept under 5 hours", checkin.energy === "low" && "your energy is low",
    sore && `your ${exercise.muscle.toLowerCase()} ${exercise.muscle.endsWith("s") ? "are" : "is"} sore`].filter(Boolean);
  if (!why.length) return normal;
  const lighter = sore || checkin.sleep === "short";
  return { sets: -1, weight: lighter ? 0.9 : 1, reason: new Intl.ListFormat("en").format(why) };
}

export const easedSets = (sets, ease) => Math.max(1, sets + ease.sets);

// The coach's target for today, with any holding back included.
export function targetToday(history, id, amount, { catalog = builtInCatalog, now = Date.now(), checkin = null } = {}) {
  const target = nextTarget(history, id, amount, catalog, now);
  const ease = easeFor(catalog[id], checkin);
  // A target that already drops back doesn't need to drop twice.
  if (!target || ease.weight === 1 || target.dropped) return target;
  const reason = `Lighter today because ${ease.reason}.`;
  if (target.weight) return { ...target, weight: Math.min(target.weight, roundWeight(target.weight * ease.weight)), reason, eased: true };
  return { ...target, amount: Math.max(1, Math.round(target.amount * ease.weight)), reason, eased: true };
}

// Mid-workout: change the weight for the sets that are left when the last one was far off.
export function nextSetAdvice(id, done, aim, catalog = builtInCatalog) {
  const last = done.at(-1);
  const [weight, amount] = [Number(last?.weight), Number(last?.amount)];
  if (!weight || exerciseUnit(id, catalog) !== "Reps") return null;
  if (amount <= aim - 2) {
    const less = Math.max(0, Math.min(weight - 2.5, roundWeight(weight * (amount <= aim / 2 ? 0.85 : 0.93))));
    return less ? { weight: less, amount: aim, reason: `You got ${amount} of ${aim}. Go lighter so you can finish your reps.` } : null;
  }
  if (amount >= aim + 3) return { weight: weight + weightStep(id, weight, catalog), amount: aim, reason: `You got ${amount}, well past ${aim}. You can go heavier.` };
  return null;
}

// Diaries are often incomplete, so this only ever suggests a snack. It never changes the plan.
export function foodNote(meals, yesterday, goal) {
  const entries = meals.filter((entry) => entry.day === yesterday);
  if (entries.length < 3 || !(goal > 0) || entries.some((entry) => !Number.isFinite(entry.calories))) return "";
  const total = entries.reduce((sum, entry) => sum + entry.calories * (entry.servings ?? 1), 0);
  return total < goal * 0.6 ? "Yesterday’s food diary looks light. If that’s everything you ate, have something before you train." : "";
}
