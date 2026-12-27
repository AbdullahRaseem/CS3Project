import { exerciseUnit } from "./planner";

// Joints are MediaPipe pose landmark numbers, left side then right side.
const knee = [[23, 25, 27], [24, 26, 28]];
const elbow = [[11, 13, 15], [12, 14, 16]];

export const movements = {
  squat: { joints: knee, depth: "thigh", deep: 0.3, goal: "hips level with your knees", bent: 115, straight: 155, tip: "Stand side-on or at an angle, with your hips, knees, and feet in view." },
  lunge: { joints: knee, deep: 105, goal: "front knee near a right angle", uneven: true, bent: 120, straight: 152, tip: "Stand side-on, with your hips, knees, and feet in view." },
  pushUp: { joints: elbow, deep: 98, goal: "elbows bent to a right angle", bent: 110, straight: 148, tip: "Put the phone on the floor beside you, with your arms and shoulders in view." },
  press: { joints: elbow, deep: 95, goal: "hands down to your shoulders", bent: 100, straight: 148, tip: "Face the camera, with room above your head for your hands." },
  curl: { joints: elbow, deep: 65, goal: "all the way up", lift: "bending", bent: 75, straight: 138, tip: "Stand side-on or at an angle, with your whole arm in view." },
};

const unsupported = /hold|isometric|pulse|wrist|leg curl|hamstring|nordic|jefferson|lying|hack|sissy|turkish|get-up|alternat|walking|cossack|side|single|one[- ]arm|pistol|shrimp|depth jump|clock|clap|curl and press|lunge press|and press|pass through|sprint|crescent|low lunge|twist|rotational|finger|lower back|jerk|speed|kneeling|one leg/i;

export function movementFor(exercise, catalog) {
  if (!exercise || unsupported.test(exercise.name) || exerciseUnit(exercise.id, catalog) !== "Reps") return null;
  const { name } = exercise;
  if (/lunge|split squat/i.test(name)) return movements.lunge;
  if (/squat/i.test(name)) return movements.squat;
  if (/push-?ups?\b/i.test(name)) return movements.pushUp;
  if (/(shoulder|overhead|military) press/i.test(name)) return movements.press;
  if (/curl/i.test(name)) return movements.curl;
  return null;
}

export function jointAngle(a, b, c) {
  const [ab, cb] = [a, c].map((point) => [point.x - b.x, point.y - b.y, (point.z ?? 0) - (b.z ?? 0)]);
  const dot = ab.reduce((sum, value, index) => sum + value * cb[index], 0);
  const size = Math.hypot(...ab) * Math.hypot(...cb);
  return size ? Math.acos(Math.min(1, Math.max(-1, dot / size))) * 180 / Math.PI : 180;
}

// How far from level the thigh is: 1 when standing tall, 0 when the hip is as low as the knee.
function thighSlope(points, world) {
  const [hip, joint] = points.map((point) => world[point]);
  const length = Math.hypot(joint.x - hip.x, joint.y - hip.y, (joint.z ?? 0) - (hip.z ?? 0));
  return length ? (joint.y - hip.y) / length : 1;
}

// A rep is one bend and one full straighten. The gap between the two limits stops small wobbles from counting.
// Each counted rep comes with its depth, its timing, and how evenly both sides bent.
export function createRepCounter({ joints, bent, straight, depth }) {
  let count = 0;
  let isBent = false;
  let angle = null;
  let lastRep = -Infinity;
  let lastStraight = null;
  let low = null;
  return {
    update(landmarks, world, time) {
      const readings = joints.flatMap((points, side) => {
        const seen = Math.min(...points.map((point) => landmarks[point]?.visibility ?? 0));
        return seen >= 0.5 ? [{ seen, side, points, angle: jointAngle(...points.map((point) => world[point])) }] : [];
      });
      if (!readings.length) return { count, visible: false, counted: false };
      const weight = readings.reduce((sum, item) => sum + item.seen, 0);
      const reading = readings.reduce((sum, item) => sum + item.angle * item.seen, 0) / weight;
      angle = angle === null ? reading : angle * 0.45 + reading * 0.55;
      let counted = false;
      let rep = null;
      let partial = false;

      if (low === null || angle < low.angle) {
        const both = readings.length === 2 && readings.every((item) => item.seen >= 0.8);
        low = {
          ...low, angle, start: low ? low.start : lastStraight,
          slope: depth === "thigh" ? Math.min(low?.slope ?? 1, readings.reduce((sum, item) => sum + thighSlope(item.points, world) * item.seen, 0) / weight) : null,
          gap: both ? readings[0].angle - readings[1].angle : null,
        };
      }
      // Pausing at the bottom isn't slow movement, so time each way from the edges of the pause.
      if (angle > low.angle + 8 && low.left === undefined) low.left = time;
      else if (angle <= low.angle + 8) {
        if (low.near === undefined || angle < low.nearAngle - 8) Object.assign(low, { near: time, nearAngle: angle });
        low.left = undefined;
      }

      if (angle < bent) isBent = true;
      else if (angle > straight) {
        if (isBent) {
          isBent = false;
          if (time - lastRep >= 500) {
            count += 1;
            lastRep = time;
            counted = true;
            rep = { angle: low.angle, slope: low.slope, gap: low.gap, bending: low.start === null ? null : low.near - low.start, straightening: time - low.left };
          }
        } else partial = low.angle < bent + 18;
        lastStraight = time;
        low = null;
      }
      return { count, visible: true, counted, rep, partial };
    },
  };
}
