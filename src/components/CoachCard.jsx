import { lazy, Suspense, useMemo, useState } from "react";
import AutoAwesomeRounded from "@mui/icons-material/AutoAwesomeRounded";
import { coachNotes, muscleRecovery, nextTarget, suggestWorkout } from "../data/coach";
import { exerciseUnit, makeId } from "../data/planner";
import { ExerciseStack } from "./ExerciseVisual";
import Sheet from "./Sheet";

const CoachChat = lazy(() => import("./CoachChat"));
const chatReady = Boolean(import.meta.env.VITE_RECAPTCHA_SITE_KEY);

function targetText(target, unit) {
  return (target.weight ? `${target.weight} lb × ` : "") + target.amount + (unit === "Reps" ? target.weight ? "" : " reps" : " s");
}

export default function CoachCard({ uid, data, gym, catalog, busy, start }) {
  const [open, setOpen] = useState(false);
  const [chatting, setChatting] = useState(false);
  const { history, preferences } = data;
  const advice = useMemo(() => suggestWorkout({ history, gym, preferences, catalog }), [history, gym, preferences, catalog]);

  function begin() {
    setOpen(false);
    start({ ...advice.routine, id: makeId() });
  }

  return <section className="dashboard-section" aria-labelledby="dashboard-coach-title">
    <div className="dashboard-section-heading"><h2 id="dashboard-coach-title">Coach</h2>
      <button type="button" className="dashboard-link" onClick={() => setOpen(true)}>Details</button></div>
    <div className="dashboard-card coach-card">
      <AutoAwesomeRounded aria-hidden="true" />
      <div>
        <strong>{!advice ? "Add your equipment" : advice.rest ? "Recovery day" : "Suggested: " + advice.routine.name}</strong>
        <p>{advice?.reason ?? "Set what your gym has under Gyms, and the coach can build a workout for you."}</p>
        {advice?.routine && <ExerciseStack ids={advice.routine.exercises} catalog={catalog} />}
      </div>
      {advice?.routine && <button type="button" className="dashboard-quiet" disabled={busy} onClick={begin} aria-label={"Start " + advice.routine.name}>Start</button>}
    </div>
    {chatReady && <button type="button" className="dashboard-quiet coach-ask" onClick={() => setChatting(true)}>Ask the AI coach</button>}
    {chatting && <Suspense fallback={null}><CoachChat uid={uid} data={data} gym={gym} onClose={() => setChatting(false)} /></Suspense>}
    {open && <CoachSheet data={data} catalog={catalog} advice={advice} busy={busy} begin={begin} onClose={() => setOpen(false)} />}
  </section>;
}

function CoachSheet({ data, catalog, advice, busy, begin, onClose }) {
  const { history } = data;
  const recovery = muscleRecovery(history, catalog);
  const notes = coachNotes(history, catalog);
  const recent = [...new Set(history.slice(0, 6).flatMap((entry) => entry.sets.map((set) => set.exercise)))].flatMap((id) => {
    const lastSet = history.find((entry) => entry.sets.some((set) => set.exercise === id)).sets.find((set) => set.exercise === id);
    const goal = data.routines.find((routine) => routine.exercises.includes(id));
    const target = catalog[id] && nextTarget(history, id, goal?.targets?.[id]?.amount ?? goal?.reps ?? Math.max(8, lastSet.amount), catalog);
    return target ? [{ id, target }] : [];
  }).slice(0, 6);

  return <Sheet title="Your coach" onClose={onClose} footer={advice?.routine && <button type="button" disabled={busy} onClick={begin}>Start {advice.routine.name}</button>}>
    {advice?.routine && <section><h3>Suggested: {advice.routine.name}</h3>
      <p>{advice.reason}</p>
      <ul className="coach-list">{advice.routine.exercises.map((id) => {
        const plan = advice.routine.targets?.[id] ?? { sets: advice.routine.sets, amount: advice.routine.reps };
        const target = nextTarget(history, id, plan.amount, catalog);
        return <li key={id}><strong>{catalog[id].name}</strong><span>{plan.sets} × {targetText(target ?? { amount: plan.amount }, exerciseUnit(id, catalog))}</span></li>;
      })}</ul></section>}
    {advice?.rest && <section><h3>Recovery day</h3><p>{advice.reason}</p></section>}
    {notes.length > 0 && <section><h3>Worth a look</h3><ul className="coach-list is-notes">{notes.map((note) => <li key={note.id}>{note.text}</li>)}</ul></section>}
    {history.length > 0 && <section><h3>Muscle recovery</h3>
      <ul className="coach-recovery">{recovery.map(({ name, percent, weekSets }) => <li key={name}>
        <span>{name}</span>
        <meter min="0" max="100" value={percent} aria-label={name + " recovery"}>{percent}%</meter>
        <small>{percent >= 100 ? "Ready" : percent + "%"} · {Math.round(weekSets)} sets this week</small>
      </li>)}</ul></section>}
    {recent.length > 0 && <section><h3>Next targets</h3>
      <ul className="coach-list">{recent.map(({ id, target }) => <li key={id}><div><strong>{catalog[id].name}</strong><small>{target.reason}</small></div>
        <span>{targetText(target, exerciseUnit(id, catalog))}</span></li>)}</ul></section>}
    <p className="muted">These suggestions apply general training rules to your own log, on this device. They aren’t medical advice. Stop if something hurts.</p>
  </Sheet>;
}
