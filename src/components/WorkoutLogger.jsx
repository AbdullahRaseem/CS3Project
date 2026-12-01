import { useEffect, useState } from "react";
import { clock, exerciseUnit, localDay, makeId } from "../data/planner";
import { exerciseTarget } from "../data/workoutPlans";
import ExercisePicker from "./ExercisePicker";
import MovementGuide from "./MovementGuide";
import { ExerciseThumbnail } from "./ExerciseVisual";

function makeSets(routine, item) {
  const target = exerciseTarget(routine, item.id);
  return Array.from({ length: target.sets }, () => ({
    id: makeId(), exercise: item.id, weight: "", amount: target.amount, done: false,
  }));
}

export default function WorkoutLogger({ session, history, finish, cancel, catalog, onCreate, minimize }) {
  const { routine, started, gym } = session;
  const [now, setNow] = useState(Date.now);
  const [restUntil, setRestUntil] = useState(0);
  const [autoRest, setAutoRest] = useState(true);
  const [lastRest, setLastRest] = useState(() => exerciseTarget(routine, routine.exercises[0]).rest);
  const [notes, setNotes] = useState("");
  const [ids, setIds] = useState(routine.exercises);
  const [sets, setSets] = useState(() => routine.exercises.flatMap((id) => makeSets(routine, { id })));
  const [collapsed, setCollapsed] = useState([]);
  const [guide, setGuide] = useState(null);
  const [watch, setWatch] = useState({ started: null, elapsed: 0 });
  const [picker, setPicker] = useState(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);

  const watchMs = Math.max(0, watch.elapsed + (watch.started === null ? 0 : now - watch.started));
  const done = sets.filter((set) => set.done);
  const restLeft = Math.max(0, Math.ceil((restUntil - now) / 1000));

  function toggleStopwatch() {
    const time = new Date().getTime();
    setNow(time);
    setWatch((current) => current.started === null
      ? { ...current, started: time }
      : { started: null, elapsed: current.elapsed + time - current.started });
  }

  function change(id, patch) {
    setSets((previous) => previous.map((set) => set.id === id ? { ...set, ...patch } : set));
  }

  function addExercise(item) {
    if (picker?.replaceId) {
      const old = picker.replaceId;
      setIds(ids.map((id) => id === old ? item.id : id));
      setSets(sets.filter((set) => set.exercise !== old).concat(makeSets(routine, item)));
    } else {
      setIds([...ids, item.id]);
      setSets([...sets, ...makeSets(routine, item)]);
    }
    setNotice(item.name + " added.");
    setPicker(null);
  }

  function complete(set, target) {
    if (!set.done) {
      const amount = Number(set.amount);
      const weight = Number(set.weight);
      if (!Number.isInteger(amount) || amount < 1 || amount > 9999 || !Number.isFinite(weight) || weight < 0 || weight > 9999) {
        setNotice("Enter a valid target and weight before marking the set done.");
        return;
      }
      setLastRest(target.rest);
      if (autoRest) setRestUntil(target.rest ? new Date().getTime() + target.rest * 1000 : 0);
    }
    change(set.id, { done: !set.done });
    setNotice("");
  }

  function save(event) {
    event.preventDefault();
    if (!done.length) return;
    const logged = done.map((set) => ({
      ...set, weight: Number(set.weight), amount: Number(set.amount), unit: exerciseUnit(set.exercise, catalog),
    }));
    if (logged.some((set) => !Number.isInteger(set.amount) || set.amount < 1 || set.amount > 9999 ||
      !Number.isFinite(set.weight) || set.weight < 0 || set.weight > 9999)) {
      setNotice("Check the targets and weights for your completed sets.");
      return;
    }
    finish({
      id: makeId(), name: routine.name, gym, day: localDay(), created: Date.now(),
      duration: Math.floor((Date.now() - started) / 1000), sets: logged, notes: notes.trim(),
    });
  }

  return <main className="workout-logger">
    <form id="active-workout" onSubmit={save} noValidate>
      <header className="logger-header">
        <div><h1>{routine.name}</h1><small>{done.length} of {sets.length} sets logged</small></div>
        <div className="logger-times">
          <div><span>Elapsed</span><strong role="timer" aria-label="Workout elapsed time">{clock(Math.max(0, Math.floor((now - started) / 1000)))}</strong></div>
          <div><span>Rest</span><strong role="timer" aria-label="Rest countdown">{clock(restLeft)}</strong></div>
        </div>
        <div className="actions">
          <button disabled={!done.length}>Finish workout</button>
          <button type="button" className="secondary" onClick={minimize}>Minimize</button>
        </div>
      </header>
      <section className="panel logger-notes">
        <div className="stopwatch-panel">
          <div><span>Stopwatch</span><strong role="timer" aria-label="Stopwatch time">{clock(Math.floor(watchMs / 1000))}</strong></div>
          <div className="actions">
            <button type="button" className="secondary" onClick={toggleStopwatch}>{watch.started === null ? watch.elapsed ? "Resume stopwatch" : "Start stopwatch" : "Pause stopwatch"}</button>
            <button type="button" className="secondary" disabled={!watchMs && watch.started === null}
              onClick={() => setWatch({ started: null, elapsed: 0 })}>Reset stopwatch</button>
          </div>
        </div>
        <label>Workout notes<textarea placeholder="Add a note about this session" maxLength={1000} value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
        <div className="actions">
          <button type="button" className="secondary" disabled={!lastRest} onClick={() => setRestUntil(Date.now() + lastRest * 1000)}>Start rest</button>
          <button type="button" className="secondary" disabled={!restLeft} onClick={() => setRestUntil(0)}>Clear rest</button>
          <details className="logger-settings">
            <summary>Logger settings</summary>
            <label className="check"><input type="checkbox" checked={autoRest} onChange={(event) => setAutoRest(event.target.checked)} />Start rest when I log a set</label>
          </details>
        </div>
      </section>
      <p role="status" className="logger-notice">{notice}</p>
      {ids.map((id) => {
        const item = catalog[id];
        const unit = exerciseUnit(id, catalog);
        const previous = history.find((entry) => entry.sets.some((set) => set.exercise === id))?.sets.filter((set) => set.exercise === id) ?? [];
        const current = sets.filter((set) => set.exercise === id);
        const target = exerciseTarget(routine, id);
        const closed = collapsed.includes(id);
        const hasCompleted = current.some((set) => set.done);
        return <section className="logger-exercise" key={id}>
          <header>
            <div className="logger-exercise-heading">
              <button type="button" className="logger-exercise-name" disabled={!item}
                onClick={() => setGuide(item)} aria-label={"View guide for " + (item?.name ?? id)}>
                {item && <ExerciseThumbnail exercise={item} />}
                <span className="logger-exercise-copy">
                  <strong>{item?.name ?? id}</strong>
                  <span className="logger-muscle">{item?.muscle ?? "Exercise"} · How to do it</span>
                </span>
              </button>
              <button type="button" className="secondary" aria-expanded={!closed} onClick={() => setCollapsed(closed
                ? collapsed.filter((entry) => entry !== id) : [...collapsed, id])}>{closed ? "Show sets" : "Hide sets"}</button>
            </div>
            <details className="logger-exercise-options">
              <summary aria-label={"Options for " + (item?.name ?? id)}>Options</summary>
              <div className="actions">
                <button type="button" className="secondary" disabled={hasCompleted} onClick={() => setPicker({ replaceId: id })}>Swap exercise</button>
                <button type="button" className="secondary" disabled={hasCompleted} onClick={() => {
                  setIds(ids.filter((entry) => entry !== id));
                  setSets(sets.filter((set) => set.exercise !== id));
                }}>Remove exercise</button>
              </div>
              {hasCompleted && <small>Undo completed sets before swapping or removing this exercise.</small>}
            </details>
          </header>
          <div hidden={closed} className="logger-exercise-body">
            <div className="logger-set-grid logger-set-head" aria-hidden="true">
              <span>Set</span><span>Previous</span><span>{unit === "Minutes" ? "—" : "Weight"}</span><span>{unit}</span><span>Done</span><span />
            </div>
            {current.map((set, index) => {
              const prev = previous[index];
              const exerciseName = item?.name ?? id;
              return <div className={`logger-set-grid logger-set${set.done ? " is-done" : ""}`} key={set.id}>
                <strong>{index + 1}</strong>
                <small className="logger-previous">{prev ? (prev.weight ? prev.weight + " × " : "") + prev.amount : "—"}</small>
                {unit === "Minutes" ? <span aria-hidden="true">—</span> : <input type="number" min="0" max="9999" step="any" placeholder="lb"
                  value={set.weight} aria-label={`${exerciseName} set ${index + 1} weight in pounds`}
                  onChange={(event) => change(set.id, { weight: event.target.value })} />}
                <input type="number" min="1" max="9999" value={set.amount}
                  aria-label={`${exerciseName} set ${index + 1} ${unit.toLowerCase()}`}
                  onChange={(event) => change(set.id, { amount: event.target.value })} />
                <button type="button" className="logger-done" aria-pressed={set.done} aria-label={`Mark ${exerciseName} set ${index + 1} done`}
                  onClick={() => complete(set, target)}>{set.done ? "✓" : "○"}</button>
                <button type="button" className="secondary logger-remove" aria-label={`Remove ${exerciseName} set ${index + 1}`} onClick={() => {
                  if (!set.done || window.confirm("Remove this completed set from the workout?")) setSets(sets.filter((entry) => entry.id !== set.id));
                }}>×</button>
              </div>;
            })}
            <button type="button" className="secondary logger-add-set" onClick={() => setSets([...sets, {
              id: makeId(), exercise: id, weight: current.at(-1)?.weight ?? "", amount: current.at(-1)?.amount || target.amount, done: false,
            }])}>＋ Add set</button>
          </div>
        </section>;
      })}
      <div className="actions">
        <button type="button" onClick={() => setPicker({})}>Add exercise</button>
        <button type="button" className="secondary" onClick={() => {
          if (window.confirm("Discard this workout?")) cancel();
        }}>Discard workout</button>
      </div>
      <details className="logger-help"><summary>How to log a set</summary><p>Enter the weight and target you completed, then mark the set done. Previous values come from your last logged workout for that exercise.</p></details>
    </form>
    {guide && <MovementGuide initialExercise={guide} catalog={catalog} close={() => setGuide(null)} />}
    {picker && <ExercisePicker exercises={Object.values(catalog)} history={history} excluded={ids}
      onCreate={onCreate} onAdd={addExercise} mode={picker.replaceId ? "Swap" : "Add"} onClose={() => setPicker(null)} />}
  </main>;
}
