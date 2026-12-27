import { useEffect, useState } from "react";
import {
  addDoc, collection, deleteDoc, doc, getDoc, getDocsFromServer, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc,
} from "firebase/firestore";
import { db } from "../firebase";
import { volume } from "./planner";

export const challengeKinds = {
  workouts: { label: "Workouts", unit: "workouts", goals: [3, 4, 5, 8, 12, 16] },
  sets: { label: "Sets", unit: "sets", goals: [50, 100, 150, 250, 400] },
  volume: { label: "Weight lifted", unit: "lb", goals: [10000, 25000, 50000, 100000, 250000] },
};
const challengesOf = (owner) => collection(db, "friendActivity", owner, "challenges");
const scoresOf = (owner, id) => collection(db, "friendActivity", owner, "challenges", id, "scores");
const liveOf = (uid) => doc(db, "friendActivity", uid, "live", "now");
// A workout that stopped reporting was probably closed without finishing.
const liveFor = 45 * 60000;

// Only this one number is shared with a challenge.
export function challengeScore(history, { kind, start, end }) {
  const entries = history.filter((entry) => entry.day >= start && entry.day <= end);
  if (kind === "workouts") return entries.length;
  const sets = entries.flatMap((entry) => entry.sets);
  return kind === "sets" ? sets.length : Math.round(volume(sets));
}

// Follows one source per person and combines the answers. The key drops results from an earlier list of people.
function usePerPerson(ids, subscribe) {
  const key = JSON.stringify([...new Set(ids)].sort());
  const [results, setResults] = useState({});
  useEffect(() => {
    const stops = JSON.parse(key).map((id) => subscribe(id,
      (value) => setResults((current) => ({ ...current, [id]: { key, value } })),
      (error) => setResults((current) => ({ ...current, [id]: { key, error: error.code } }))));
    return () => stops.forEach((stop) => stop());
  }, [key, subscribe]);
  return new Map(JSON.parse(key).flatMap((id) => results[id]?.key === key ? [[id, results[id]]] : []));
}

const followChallenges = (owner, next, fail) => onSnapshot(query(challengesOf(owner), orderBy("created", "desc"), limit(5)),
  (snapshot) => { if (!snapshot.metadata.fromCache) next(snapshot.docs.map((entry) => ({ ...entry.data(), id: entry.id, owner }))); }, fail);

export function useFriendChallenges(uid, friends) {
  const results = usePerPerson([uid, ...friends.map(({ id }) => id)], followChallenges);
  return {
    challenges: [...results.values()].flatMap(({ value }) => value ?? []).sort((a, b) => a.end.localeCompare(b.end)),
    loading: !results.has(uid),
    // Members can always read their own, so a refusal means the rules aren't published.
    off: results.get(uid)?.error === "permission-denied",
  };
}

export function useChallengeScores(owner, id) {
  const [scores, setScores] = useState([]);
  useEffect(() => onSnapshot(query(scoresOf(owner, id), limit(20)),
    (snapshot) => setScores(snapshot.docs.map((entry) => ({ id: entry.id, value: entry.data().value }))), () => setScores([])), [owner, id]);
  return scores;
}

export async function createChallenge(uid, { kind, goal, start, end }) {
  const { id } = await addDoc(challengesOf(uid), { kind, goal, start, end, created: serverTimestamp() });
  return { owner: uid, id, kind, start, end };
}

const writeScore = ({ owner, id }, uid, value) => setDoc(doc(scoresOf(owner, id), uid), { value, updated: serverTimestamp() });

export const joinChallenge = (uid, challenge, history) => writeScore(challenge, uid, challengeScore(history, challenge));
export const leaveChallenge = (uid, { owner, id }) => deleteDoc(doc(scoresOf(owner, id), uid));

export async function removeChallenge(uid, id) {
  for (;;) {
    const page = await getDocsFromServer(query(scoresOf(uid, id), limit(20)));
    if (page.empty) break;
    await Promise.all(page.docs.map((entry) => deleteDoc(entry.ref)));
  }
  await deleteDoc(doc(challengesOf(uid), id));
}

export async function removeAllChallenges(uid) {
  const saved = await getDoc(doc(db, "users", uid, "plannerRecords", "preferences:challenges"));
  await Promise.all((saved.data()?.item?.value ?? []).map((challenge) => leaveChallenge(uid, challenge)));
  for (;;) {
    const page = await getDocsFromServer(query(challengesOf(uid), limit(5)));
    if (page.empty) break;
    for (const entry of page.docs) await removeChallenge(uid, entry.id);
  }
  await deleteDoc(liveOf(uid));
}

// Keeps the member's score current in the challenges they joined, on whichever page they are.
export function useChallengeSync(uid, data, loaded) {
  const { history } = data;
  const joined = data.preferences.challenges;
  useEffect(() => {
    if (!loaded || !joined?.length) return;
    const key = "gymfit:challenge-scores:" + uid;
    const today = Date.now();
    // Written after a pause, because loading and saving can change the history several times in a row.
    const timer = setTimeout(async () => {
      let sent = {};
      try { sent = JSON.parse(localStorage.getItem(key)) ?? {}; } catch { /* Send the scores again. */ }
      for (const challenge of joined) {
        // A workout can still be corrected for a few days after the end.
        if (new Date(challenge.end + "T23:59:59").getTime() + 3 * 864e5 < today) continue;
        const value = challengeScore(history, challenge);
        if (sent[challenge.id] === value) continue;
        try {
          await writeScore(challenge, uid, value);
          sent[challenge.id] = value;
        } catch { /* The challenge ended, or the friendship did. */ }
      }
      try { localStorage.setItem(key, JSON.stringify(sent)); } catch { /* Send them again next time. */ }
    }, 1500);
    return () => clearTimeout(timer);
  }, [uid, history, joined, loaded]);
}

const followLive = (id, next, fail) => onSnapshot(liveOf(id), (snapshot) => {
  const live = snapshot.data({ serverTimestamps: "estimate" });
  next(live ? { ...live, updated: live.updated?.toMillis() ?? 0 } : null);
}, fail);

export function useLiveFriends(friends) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const results = usePerPerson(friends.map(({ id }) => id), followLive);
  return friends.flatMap((friend) => {
    const live = results.get(friend.id)?.value;
    return live && now - live.updated < liveFor ? [{ ...friend, ...live }] : [];
  });
}

export function useShareLive(uid, done, total) {
  useEffect(() => {
    const timer = setTimeout(() => setDoc(liveOf(uid), { done, total, updated: serverTimestamp() }).catch(() => {}), 1200);
    return () => clearTimeout(timer);
  }, [uid, done, total]);
  useEffect(() => () => { deleteDoc(liveOf(uid)).catch(() => {}); }, [uid]);
}
