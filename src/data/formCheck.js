// Turns the camera's rep measurements into plain feedback. One phone camera gives estimates, so only clear patterns are reported.
const average = (values) => {
  const known = values.filter((value) => value !== null);
  return known.length ? known.reduce((sum, value) => sum + value, 0) / known.length : null;
};
const seconds = (ms) => (ms / 1000).toFixed(1) + " s";

export const isDeep = (rep, movement) => (movement.depth === "thigh" ? rep.slope : rep.angle) <= movement.deep;

const phases = (rep, movement) => movement.lift === "bending"
  ? { lift: rep.bending, lower: rep.straightening } : { lift: rep.straightening, lower: rep.bending };

// The short message shown right after a rep.
export function repCue(rep, movement) {
  if (!isDeep(rep, movement)) return movement.lift === "bending" ? "Go higher" : "Go deeper";
  return (phases(rep, movement).lower ?? 1000) < 450 ? "Lower slower" : "Good rep";
}

export function formSummary(reps, movement) {
  if (reps.length < 2) return null;
  const timed = reps.map((rep) => phases(rep, movement));
  const deep = reps.filter((rep) => isDeep(rep, movement)).length;
  const lower = average(timed.map((item) => item.lower));
  const rows = [["Full range", `${deep} of ${reps.length} reps`], ...(lower === null ? [] : [["Lowering", "about " + seconds(lower)]])];
  const tips = [];
  if (deep < reps.length * 0.7) tips.push(`Aim for ${movement.goal} on every rep. If you can’t reach it, use less weight.`);
  if (lower !== null && lower < 600) tips.push("Slow down on the way down. One to two seconds gives you more control.");

  // Lifting speed drops as a set gets close to failure.
  let nearLimit = false;
  if (reps.length >= 5) {
    const fresh = average(timed.slice(0, 2).map((item) => item.lift));
    const last = average(timed.slice(-2).map((item) => item.lift));
    const slower = Math.round((last / fresh - 1) * 100);
    nearLimit = slower >= 45 && last - fresh >= 300;
    rows.push(["Last reps", slower >= 15 ? `${slower}% slower than the first` : "Same speed as the first"]);
    if (nearLimit) tips.push("Your last reps slowed down a lot, so you were near your limit. The coach will take that into account.");
  }

  const gaps = movement.uneven ? [] : reps.map((rep) => rep.gap).filter((gap) => gap !== null);
  if (gaps.length >= 3 && gaps.length >= reps.length * 0.6) {
    const lean = average(gaps);
    // A smaller angle is a deeper bend, and the left side is listed first.
    const uneven = Math.abs(lean) >= 15 && gaps.filter((gap) => Math.sign(gap) === Math.sign(lean) && Math.abs(gap) >= 10).length >= gaps.length * 0.7;
    rows.push(["Left and right", uneven ? (lean < 0 ? "Left" : "Right") + " side bends more" : "Even"]);
    if (uneven) tips.push("One side bends more than the other. Film straight from the front to check, and keep your weight centered.");
  }
  if (!tips.length) tips.push("Steady reps with a full range. Keep it up.");
  return { rows, tips, nearLimit };
}
