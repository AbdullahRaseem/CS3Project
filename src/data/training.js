import { localDay, volume } from "./planner";

export function weekOf(day) {
  const first = new Date(day + "T12:00:00");
  first.setDate(first.getDate() - (first.getDay() + 6) % 7);
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(first);
    date.setDate(first.getDate() + index);
    return date;
  });
}

// Totals per Monday-to-Sunday week, oldest first.
export function weeklyTraining(history, today, weeks = 8) {
  const monday = weekOf(today)[0];
  return Array.from({ length: weeks }, (_, index) => {
    const start = new Date(monday);
    start.setDate(monday.getDate() - (weeks - 1 - index) * 7);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    const [from, to] = [localDay(start), localDay(end)];
    const entries = history.filter((entry) => entry.day >= from && entry.day <= to);
    return { day: from, workouts: entries.length, volume: entries.reduce((sum, entry) => sum + volume(entry.sets), 0) };
  });
}

// Weeks in a row that reached the goal. This week counts once it gets there, and doesn't break the streak before then.
export function weekStreak(history, today, goal) {
  const days = history.map((entry) => entry.day);
  const monday = weekOf(today)[0];
  for (let streak = 0, week = 0; ; week++) {
    const start = new Date(monday);
    start.setDate(monday.getDate() - week * 7);
    const [from, to] = [localDay(start), localDay(weekOf(localDay(start))[6])];
    const met = days.filter((day) => day >= from && day <= to).length >= goal;
    if (met) streak += 1;
    else if (week > 0) return streak;
  }
}

// Heaviest earlier weight for an exercise, used to flag a new best.
export function bestWeight(history, exercise) {
  return Math.max(0, ...history.flatMap((entry) => entry.sets.filter((set) => set.exercise === exercise).map((set) => set.weight || 0)));
}
