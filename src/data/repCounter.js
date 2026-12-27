import { exerciseUnit } from "./planner";

// Joints are MediaPipe pose landmark numbers, left side then right side.
const knee = [[23, 25, 27], [24, 26, 28]];
const elbow = [[11, 13, 15], [12, 14, 16]];

export const movements = {
  squat: { joints: knee, bent: 115, straight: 155, tip: "Stand side-on or at an angle, with your hips, knees, and feet in view." },
  lunge: { joints: knee, bent: 120, straight: 152, tip: "Stand side-on, with your hips, knees, and feet in view." },
  pushUp: { joints: elbow, bent: 110, straight: 148, tip: "Put the phone on the floor beside you, with your arms and shoulders in view." },
  press: { joints: elbow, bent: 100, straight: 148, tip: "Face the camera, with room above your head for your hands." },
  curl: { joints: elbow, bent: 75, straight: 138, tip: "Stand side-on or at an angle, with your whole arm in view." },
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

// A rep is one bend and one full straighten. The gap between the two limits stops small wobbles from counting.
export function createRepCounter({ joints, bent, straight }) {
  let count = 0;
  let isBent = false;
  let angle = null;
  let lastRep = -Infinity;
  return {
    update(landmarks, world, time) {
      const readings = joints.flatMap((points) => {
        const seen = Math.min(...points.map((point) => landmarks[point]?.visibility ?? 0));
        return seen >= 0.5 ? [{ seen, angle: jointAngle(...points.map((point) => world[point])) }] : [];
      });
      if (!readings.length) return { count, visible: false, counted: false };
      const weight = readings.reduce((sum, item) => sum + item.seen, 0);
      const reading = readings.reduce((sum, item) => sum + item.angle * item.seen, 0) / weight;
      angle = angle === null ? reading : angle * 0.45 + reading * 0.55;
      let counted = false;
      if (angle < bent) isBent = true;
      else if (angle > straight && isBent) {
        isBent = false;
        if (time - lastRep >= 500) {
          count += 1;
          lastRep = time;
          counted = true;
        }
      }
      return { count, visible: true, counted };
    },
  };
}
