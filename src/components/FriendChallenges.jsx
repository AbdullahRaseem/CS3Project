import { useEffect, useState } from "react";
import EmojiEventsOutlined from "@mui/icons-material/EmojiEventsOutlined";
import { doc, getDoc } from "firebase/firestore";
import {
  challengeKinds, createChallenge, joinChallenge, leaveChallenge, removeChallenge, useChallengeScores, useFriendChallenges, useLiveFriends,
} from "../data/challenges";
import { dateLabel, localDay } from "../data/planner";
import { db } from "../firebase";
import { LiveList } from "./LiveFriends";
import Sheet from "./Sheet";

function lastDay(today, weeks) {
  const date = new Date(today + "T12:00:00");
  date.setDate(date.getDate() + weeks * 7 - 1);
  return localDay(date);
}

const goalText = ({ kind, goal }) => kind === "volume" ? `Lift ${goal.toLocaleString()} lb` : `${goal} ${challengeKinds[kind].unit}`;

export default function FriendChallenges({ uid, friends, blocked, data, update, today }) {
  const { challenges, loading, off } = useFriendChallenges(uid, friends);
  const live = useLiveFriends(friends);
  const [creating, setCreating] = useState(false);
  const [status, setStatus] = useState("");
  const joined = data.preferences.challenges ?? [];
  const saveJoined = (next) => update({ preferences: { ...data.preferences, challenges: next.slice(0, 50) } });
  // Finished ones stay up for a week so everyone sees the result.
  const shown = challenges.filter(({ end }) => lastDay(end, 1) >= today);

  async function run(action, failure) {
    setStatus("");
    try {
      await action();
      return true;
    } catch {
      setStatus(failure);
      return false;
    }
  }

  const join = (challenge) => run(async () => {
    // Saved first, so deleting an account always finds every score.
    const { owner, id, kind, start, end } = challenge;
    saveJoined([{ owner, id, kind, start, end }, ...joined.filter((item) => item.id !== id)]);
    await joinChallenge(uid, challenge, data.history);
  }, "Couldn’t join. Check your connection and try again.");
  const leave = (challenge) => run(async () => {
    await leaveChallenge(uid, challenge);
    saveJoined(joined.filter((item) => item.id !== challenge.id));
  }, "Couldn’t leave. Check your connection and try again.");
  const end = (challenge) => run(async () => {
    await removeChallenge(uid, challenge.id);
    saveJoined(joined.filter((item) => item.id !== challenge.id));
  }, "Couldn’t delete the challenge. Check your connection and try again.");

  async function create(event) {
    event.preventDefault();
    const { kind, goal, weeks } = Object.fromEntries(new FormData(event.currentTarget));
    const done = await run(async () => {
      const challenge = await createChallenge(uid, { kind, goal: Number(goal), start: today, end: lastDay(today, Number(weeks)) });
      saveJoined([challenge, ...joined]);
      await joinChallenge(uid, challenge, data.history);
    }, "Couldn’t start the challenge. Check your connection and try again.");
    setCreating(false);
    if (done) setStatus("Challenge started. Your friends can join it here.");
  }

  if (loading || off) return off ? <section className="panel challenge-list"><h2>Challenges</h2><p>Challenges aren’t switched on for this project yet.</p></section> : null;
  return <>
    {live.length > 0 && <section className="panel"><h2>Training now</h2><LiveList live={live} /></section>}
    <section className="panel challenge-list" aria-labelledby="challenges-title">
      <header><h2 id="challenges-title">Challenges</h2>
        <button type="button" className="secondary" onClick={() => { setStatus(""); setCreating(true); }}>New challenge</button></header>
      {status && <p role="status">{status}</p>}
      {!shown.length && <p>{friends.length ? "Start one and your friends can join." : "Add friends, then start a challenge together."}</p>}
      {shown.map((challenge) => <Challenge key={challenge.owner + challenge.id} challenge={challenge} uid={uid} friends={friends} blocked={blocked} today={today}
        join={() => join(challenge)} leave={() => leave(challenge)} end={() => end(challenge)} />)}
    </section>
    {creating && <NewChallenge onSubmit={create} onClose={() => setCreating(false)} />}
  </>;
}

function NewChallenge({ onSubmit, onClose }) {
  const [kind, setKind] = useState("workouts");
  return <Sheet title="New challenge" onClose={onClose}>
    <form className="stack" onSubmit={onSubmit}>
      <label>Count<select name="kind" value={kind} onChange={(event) => setKind(event.target.value)}>
        {Object.entries(challengeKinds).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <label>Goal for each person<select name="goal" key={kind}>
        {challengeKinds[kind].goals.map((goal) => <option key={goal} value={goal}>{goal.toLocaleString()} {challengeKinds[kind].unit}</option>)}</select></label>
      <label>How long<select name="weeks">{[[1, "1 week"], [2, "2 weeks"], [4, "4 weeks"]].map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <p className="muted">Starts today. Friends who follow you back can see it, join it, and see everyone’s name and total. Your workouts stay private.</p>
      <button>Start challenge</button>
    </form>
  </Sheet>;
}

function Challenge({ challenge, uid, friends, blocked, today, join, leave, end }) {
  const scores = useChallengeScores(challenge.owner, challenge.id);
  const [working, setWorking] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const { unit } = challengeKinds[challenge.kind];
  const names = new Map(friends.map(({ id, name }) => [id, name]));
  const hidden = new Set(blocked.map(({ id }) => id));
  const rows = scores.filter(({ id }) => !hidden.has(id)).toSorted((a, b) => b.value - a.value);
  const others = useNames(rows.map(({ id }) => id).filter((id) => id !== uid && !names.has(id)));
  const mine = scores.some(({ id }) => id === uid);
  const own = challenge.owner === uid;
  const over = challenge.end < today;
  const act = (action) => async () => {
    setWorking(true);
    await action();
    setWorking(false);
    setConfirming(false);
  };

  return <article className="challenge">
    <EmojiEventsOutlined aria-hidden="true" />
    <div>
      <h3>{goalText(challenge)}</h3>
      <p>{own ? "Started by you" : "Started by " + (names.get(challenge.owner) ?? "a friend")} · {over ? "ended " : "ends "}{dateLabel(challenge.end)}</p>
    </div>
    {rows.length > 0 && <ol>{rows.map(({ id, value }) => {
      const name = id === uid ? "You" : names.get(id) ?? others[id] ?? "Gym member";
      return <li key={id} className={value >= challenge.goal ? "is-done" : undefined}>
        <span>{name}</span><meter min="0" max={challenge.goal} value={Math.min(value, challenge.goal)} aria-label={`${name}: ${value} ${unit}`} />
        <strong className="tabular">{value.toLocaleString()}</strong></li>;
    })}</ol>}
    {confirming ? <div className="actions"><span>Delete it for everyone?</span>
      <button type="button" disabled={working} onClick={act(end)}>Delete challenge</button>
      <button type="button" className="secondary" onClick={() => setConfirming(false)}>Keep it</button></div>
      : <div className="actions">
        {!mine && !over && <button type="button" disabled={working} onClick={act(join)}>Join</button>}
        {mine && !own && <button type="button" className="ghost" disabled={working} onClick={act(leave)}>Leave</button>}
        {own && <button type="button" className="ghost" onClick={() => setConfirming(true)}>Delete</button>}
      </div>}
  </article>;
}

// People in a challenge may be friends of the person who started it, but not of this member.
function useNames(ids) {
  const key = JSON.stringify(ids);
  const [names, setNames] = useState({});
  useEffect(() => {
    let live = true;
    JSON.parse(key).forEach((id) => getDoc(doc(db, "memberProfiles", id))
      .then((snapshot) => { if (live && snapshot.data()?.name) setNames((current) => ({ ...current, [id]: snapshot.data().name })); }).catch(() => {}));
    return () => { live = false; };
  }, [key]);
  return names;
}
