import { lazy, Suspense, useMemo, useState } from "react";
import AutoAwesomeRounded from "@mui/icons-material/AutoAwesomeRounded";
import { coachNotes, muscleRecovery, suggestWorkout } from "../data/coach";
import { exerciseUnit, localDay, makeId } from "../data/planner";
import { easedSets, easeFor, energyOptions, foodNote, sleepOptions, targetToday, todaysCheckin } from "../data/readiness";
import CheckIn from "./CheckIn";
import { ExerciseStack } from "./ExerciseVisual";
import Sheet from "./Sheet";

const CoachChat = lazy(() => import("./CoachChat"));
const chatReady = Boolean(import.meta.env.VITE_RECAPTCHA_SITE_KEY);

function targetText(target, unit) {
  return (target.weight ? `${target.weight} lb × ` : "") + target.amount + (unit === "Reps" ? target.weight ? "" : " reps" : " s");
}

function checkinText({ sleep, energy, sore }) {
  const label = (options, key) => options.find(([name]) => name === key)?.[1].toLowerCase();
  return [`${label(sleepOptions, sleep)} of sleep`, `${label(energyOptions, energy)} energy`, sore.length ? "sore " + sore.join(", ").toLowerCase() : ""].filter(Boolean).join(" · ");
}

function dayBefore(day) {
  const date = new Date(day + "T12:00:00");
  date.setDate(date.getDate() - 1);
  return localDay(date);
}

export default function CoachCard({ uid, data, update, today, gym, catalog, busy, start }) {
  const [open, setOpen] = useState(false);
  const [checking, setChecking] = useState(false);
  const [chatting, setChatting] = useState(false);
  const { history, preferences } = data;
  const checkin = todaysCheckin(preferences, today);
  const advice = useMemo(() => suggestWorkout({ history, gym, preferences, sore: todaysCheckin(preferences, today)?.sore, catalog }), [history, gym, preferences, today, catalog]);
  const snack = foodNote(data.meals, dayBefore(today), preferences.calories);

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
        {snack && <p>{snack}</p>}
        {advice?.routine && <ExerciseStack ids={advice.routine.exercises} catalog={catalog} />}
      </div>
      {advice?.routine && <button type="button" className="dashboard-quiet" disabled={busy} onClick={begin} aria-label={"Start " + advice.routine.name}>Start</button>}
    </div>
    <button type="button" className="dashboard-quiet coach-check" onClick={() => setChecking(true)}>
      {checkin ? <><span>{checkinText(checkin)}</span><strong>Change</strong></> : "Check in to adjust today’s plan"}</button>
    {checking && <CheckIn checkin={checkin} onClose={() => setChecking(false)} onSave={(value) => {
      if (update({ preferences: { ...preferences, checkin: { ...value, day: today } } })) setChecking(false);
    }} />}
    {chatReady && <button type="button" className="dashboard-quiet coach-ask" onClick={() => setChatting(true)}>Ask the AI coach</button>}
    {chatting && <Suspense fallback={null}><CoachChat uid={uid} data={data} gym={gym} onClose={() => setChatting(false)} /></Suspense>}
    {open && <CoachSheet data={data} catalog={catalog} advice={advice} checkin={checkin} busy={busy} begin={begin} onClose={() => setOpen(false)} />}
  </section>;
}

function CoachSheet({ data, catalog, advice, checkin, busy, begin, onClose }) {
  const { history } = data;
  const recovery = muscleRecovery(history, catalog);
  const notes = coachNotes(history, catalog);
  const recent = [...new Set(history.slice(0, 6).flatMap((entry) => entry.sets.map((set) => set.exercise)))].flatMap((id) => {
    const lastSet = history.find((entry) => entry.sets.some((set) => set.exercise === id)).sets.find((set) => set.exercise === id);
    const goal = data.routines.find((routine) => routine.exercises.includes(id));
    const target = catalog[id] && targetToday(history, id, goal?.targets?.[id]?.amount ?? goal?.reps ?? Math.max(8, lastSet.amount), { catalog, checkin });
    return target ? [{ id, target }] : [];
  }).slice(0, 6);

  return <Sheet title="Your coach" onClose={onClose} footer={advice?.routine && <button type="button" disabled={busy} onClick={begin}>Start {advice.routine.name}</button>}>
    {advice?.routine && <section><h3>Suggested: {advice.routine.name}</h3>
      <p>{advice.reason}</p>
      <ul className="coach-list">{advice.routine.exercises.map((id) => {
        const plan = advice.routine.targets?.[id] ?? { sets: advice.routine.sets, amount: advice.routine.reps };
        const target = targetToday(history, id, plan.amount, { catalog, checkin });
        const sets = easedSets(plan.sets, easeFor(catalog[id], checkin));
        return <li key={id}><strong>{catalog[id].name}</strong><span>{sets} × {targetText(target ?? { amount: plan.amount }, exerciseUnit(id, catalog))}</span></li>;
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
    <p className="muted">These suggestions apply general training rules to your own log and check-in, on this device. They aren’t medical advice. Stop if something hurts.</p>
  </Sheet>;
}
