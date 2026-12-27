// The workout in progress stays on this device so a reload or a closed app doesn't lose logged sets.
const sessionKey = (uid) => "gymfit:workout:" + uid;
const progressKey = (uid) => "gymfit:workout-progress:" + uid;

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // The workout continues in memory when browser storage is full or blocked.
  }
}

export function readActiveWorkout(uid) {
  const session = read(sessionKey(uid));
  return Array.isArray(session?.routine?.exercises) && Number.isFinite(session.started) ? session : null;
}

export function saveActiveWorkout(uid, session) {
  write(sessionKey(uid), session);
}

export function readWorkoutProgress(uid, started) {
  const progress = read(progressKey(uid));
  return progress?.started === started && Array.isArray(progress.ids) && Array.isArray(progress.sets) ? progress : null;
}

export function saveWorkoutProgress(uid, progress) {
  write(progressKey(uid), progress);
}

export function clearActiveWorkout(uid) {
  try {
    localStorage.removeItem(sessionKey(uid));
    localStorage.removeItem(progressKey(uid));
  } catch {
    // Nothing was stored.
  }
}
