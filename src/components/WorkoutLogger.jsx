import { lazy, Suspense, useEffect, useState } from "react";
import AddRounded from "@mui/icons-material/AddRounded";
import AutoAwesomeRounded from "@mui/icons-material/AutoAwesomeRounded";
import CheckRounded from "@mui/icons-material/CheckRounded";
import CloseRounded from "@mui/icons-material/CloseRounded";
import ExpandMoreRounded from "@mui/icons-material/ExpandMoreRounded";
import KeyboardArrowDownRounded from "@mui/icons-material/KeyboardArrowDownRounded";
import MoreHorizRounded from "@mui/icons-material/MoreHorizRounded";
import TimerOutlined from "@mui/icons-material/TimerOutlined";
import VideocamOutlined from "@mui/icons-material/VideocamOutlined";
import { exerciseUnit, localDay, makeId, volume } from "../data/planner";
import { readWorkoutProgress, saveWorkoutProgress } from "../data/activeWorkout";
import { easedSets, easeFor, effortOptions, nextSetAdvice, targetToday } from "../data/readiness";
import { movementFor } from "../data/repCounter";
import { bestWeight } from "../data/training";
import { exerciseTarget } from "../data/workoutPlans";
import { alertFeedback, cancelRestAlert, scheduleRestAlert, tapFeedback } from "../native";
import { Choice } from "./CheckIn";
import ExercisePicker from "./ExercisePicker";
import LiveFriends from "./LiveFriends";
import MovementGuide from "./MovementGuide";
import QuickSet, { SpokenSet } from "./QuickSet";
import Sheet from "./Sheet";
import { Elapsed, RestBar, StopwatchTime } from "./Timers";
import { ExerciseThumbnail } from "./ExerciseVisual";

const RepCounter = lazy(() => import("./RepCounter"));

const lastSets = (history, id) => history.find((entry) => entry.sets.some((set) => set.exercise === id))?.sets.filter((set) => set.exercise === id) ?? [];

// Sets start with the coach's target filled in, so a set that goes to plan takes one tap.
function makeSets(routine, id, { history, catalog, checkin, now }) {
  const planned = exerciseTarget(routine, id);
  const target = targetToday(history, id, planned.amount, { catalog, now, checkin });
  return Array.from({ length: easedSets(planned.sets, easeFor(catalog[id], checkin)) }, () => ({
    id: makeId(), exercise: id, weight: target?.weight || "", amount: target?.amount ?? planned.amount, done: false,
  }));
}

const validSet = ({ amount, weight }) => Number.isInteger(Number(amount)) && Number(amount) >= 1 && Number(amount) <= 9999
  && Number.isFinite(Number(weight)) && Number(weight) >= 0 && Number(weight) <= 9999;

export default function WorkoutLogger({ uid, shareLive, setShareLive, session, history, finish, cancel, catalog, onCreate, minimize }) {
  const { routine, started, gym } = session;
  const [saved] = useState(() => readWorkoutProgress(uid, started));
  const [rest, setRest] = useState(saved?.rest ?? { until: 0, total: 60 });
  const [autoRest, setAutoRest] = useState(saved?.autoRest ?? true);
  const [notes, setNotes] = useState(saved?.notes ?? "");
  const [ids, setIds] = useState(saved?.ids ?? routine.exercises);
  // The check-in stops applying once the member asks for their full plan.
  const [checkin, setCheckin] = useState(saved ? saved.checkin ?? null : session.checkin ?? null);
  const planning = { history, catalog, checkin, now: started };
  const [sets, setSets] = useState(() => saved?.sets ?? routine.exercises.flatMap((id) => makeSets(routine, id, planning)));
  const [effort, setEffort] = useState(saved?.effort ?? {});
  const [current, setCurrent] = useState(saved?.current ?? "");
  const [speaking, setSpeaking] = useState(false);
  const [watch, setWatch] = useState(saved?.watch ?? { started: null, elapsed: 0 });
  const [collapsed, setCollapsed] = useState([]);
  const [guide, setGuide] = useState(null);
  const [picker, setPicker] = useState(null);
  const [optionsId, setOptionsId] = useState("");
  const [toolsOpen, setToolsOpen] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [notice, setNotice] = useState("");
  const [counting, setCounting] = useState(null);
  const done = sets.filter((set) => set.done);

  useEffect(() => {
    saveWorkoutProgress(uid, { started, ids, sets, notes, rest, autoRest, watch, checkin, effort, current });
  }, [uid, started, ids, sets, notes, rest, autoRest, watch, checkin, effort, current]);

  // End the countdown once, even if the phone slept through it.
  useEffect(() => {
    if (!rest.until) return;
    const timer = setTimeout(() => {
      alertFeedback();
      setRest((current) => ({ ...current, until: 0 }));
      setNotice("Rest is over. Start your next set.");
    }, Math.max(0, rest.until - Date.now()));
    // This stays scheduled while the workout is minimized or the phone is locked.
    scheduleRestAlert(rest.until);
    return () => clearTimeout(timer);
  }, [rest.until]);

  function startRest(seconds) {
    setRest({ until: seconds > 0 ? new Date().getTime() + seconds * 1000 : 0, total: seconds });
  }

  function adjustRest(seconds) {
    const now = new Date().getTime();
    const left = Math.max(0, rest.until - now) + seconds * 1000;
    if (left > 0) setRest({ until: now + left, total: Math.max(rest.total, left / 1000) });
    else skipRest();
  }

  function skipRest() {
    cancelRestAlert();
    setRest({ ...rest, until: 0 });
  }

  function toggleStopwatch() {
    const time = new Date().getTime();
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
      setSets(sets.filter((set) => set.exercise !== old).concat(makeSets(routine, item.id, planning)));
    } else {
      setIds([...ids, item.id]);
      setSets([...sets, ...makeSets(routine, item.id, planning)]);
    }
    setNotice("");
    setPicker(null);
  }

  function complete(set, target, previous) {
    if (set.done) {
      change(set.id, { done: false });
      return;
    }
    // An empty weight takes the value shown from last time.
    const weight = set.weight === "" && previous?.weight ? previous.weight : set.weight;
    if (!validSet({ ...set, weight })) {
      setNotice("Enter a whole number of reps and a weight of 0 or more, then mark the set done.");
      return;
    }
    tapFeedback();
    change(set.id, { ...set, done: true, weight });
    setCurrent(set.exercise);
    setNotice("");
    if (autoRest) startRest(target.rest);
  }

  function applyTarget(id, { weight, amount }) {
    tapFeedback();
    setSets(sets.map((set) => set.exercise === id && !set.done ? { ...set, amount, weight: weight || set.weight } : set));
  }

  function copyLast(id, previous) {
    tapFeedback();
    const own = sets.filter((set) => set.exercise === id);
    setSets(sets.map((set) => {
      if (set.exercise !== id || set.done) return set;
      const { weight, amount } = previous[own.indexOf(set)] ?? previous.at(-1);
      return { ...set, weight: weight || "", amount };
    }));
  }

  // Undoes the lighter plan: full targets, and the sets that were taken off.
  function restoreFullPlan() {
    setCheckin(null);
    setSets(ids.flatMap((id) => {
      const own = sets.filter((set) => set.exercise === id);
      const before = makeSets(routine, id, planning);
      const full = makeSets(routine, id, { ...planning, checkin: null });
      const [{ weight, amount }] = full;
      return [...own.map((set) => set.done ? set : { ...set, weight, amount }), ...full.slice(0, Math.max(0, full.length - before.length))];
    }));
    setNotice("Your full plan is back.");
  }

  // Counted reps go into the next unfinished set, or a new one when every set is done.
  function applyCount(id, amount, nearLimit) {
    if (nearLimit) setEffort({ ...effort, [id]: "hard" });
    const next = sets.find((set) => set.exercise === id && !set.done);
    if (next) change(next.id, { amount });
    else setSets([...sets, { id: makeId(), exercise: id, weight: sets.findLast((set) => set.exercise === id)?.weight ?? "", amount, done: false }]);
    setCounting(null);
    setNotice(`${amount} reps added. Check the weight, then mark the set done.`);
  }

  function requestFinish(event) {
    event.preventDefault();
    if (!done.length) return;
    if (!done.every(validSet)) {
      setNotice("Check the reps and weights on your completed sets.");
      return;
    }
    setFinishing(true);
  }

  function save(keepRoutine) {
    const logged = done.map((set) => ({
      ...set, weight: Number(set.weight), amount: Number(set.amount), unit: exerciseUnit(set.exercise, catalog),
    }));
    const now = new Date().getTime();
    finish({
      id: makeId(), name: routine.name, gym, day: localDay(), created: now,
      duration: Math.floor((now - started) / 1000), sets: logged, notes: notes.trim(),
      ...(Object.keys(effort).length > 0 && { effort }), ...(eased.length > 0 && { eased }),
    }, keepRoutine ? {
      id: makeId(), name: keepRoutine, gym: "", sets: 3, reps: 10, rest: 60, exercises: [...new Set(logged.map((set) => set.exercise))],
      targets: Object.fromEntries([...new Set(logged.map((set) => set.exercise))].map((id) => {
        const own = logged.filter((set) => set.exercise === id);
        return [id, { sets: Math.min(10, own.length), amount: Math.min(180, own[0].amount), rest: exerciseTarget(routine, id).rest }];
      })),
    } : null);
  }

  const lighter = ids.map((id) => easeFor(catalog[id], checkin)).filter((ease) => ease.sets);
  const eased = ids.filter((id) => easeFor(catalog[id], checkin).weight < 1);
  const waiting = (id) => sets.find((set) => set.exercise === id && !set.done);
  const nextSet = waiting(current) ?? waiting(ids.find(waiting));
  const nextGroup = sets.filter((set) => set.exercise === nextSet?.exercise);
  const nextNumber = nextGroup.indexOf(nextSet) + 1;
  const nextName = catalog[nextSet?.exercise]?.name ?? "Exercise";

  function logNext(patch) {
    complete({ ...nextSet, ...patch }, exerciseTarget(routine, nextSet.exercise), lastSets(history, nextSet.exercise)[nextNumber - 1]);
  }

  const options = ids.includes(optionsId) ? optionsId : "";
  const optionsLocked = sets.some((set) => set.exercise === options && set.done);

  return <main className={"workout-logger" + (nextSet ? " has-quick-set" : "")}>
    <form id="active-workout" onSubmit={requestFinish} noValidate>
      <header className="logger-header">
        <button type="button" className="secondary icon-button" onClick={minimize} aria-label="Minimize workout"><KeyboardArrowDownRounded aria-hidden="true" /></button>
        <div className="logger-title"><h1>{routine.name}</h1><small><Elapsed since={started} /> · {done.length} of {sets.length} sets</small></div>
        <button disabled={!done.length}>Finish</button>
        <div className="logger-progress" aria-hidden="true"><span style={{ transform: `scaleX(${sets.length ? done.length / sets.length : 0})` }} /></div>
      </header>

      <p role="status" className="logger-notice">{notice}</p>
      {lighter.length > 0 && <div className="logger-coach is-plan"><AutoAwesomeRounded aria-hidden="true" />
        <p><strong>Today’s plan is lighter</strong> Because {lighter.toSorted((a, b) => b.reason.length - a.reason.length)[0].reason}.</p>
        <button type="button" className="secondary" onClick={restoreFullPlan}>Use full plan</button></div>}
      {shareLive && <LiveFriends uid={uid} done={done.length} total={sets.length} />}
      {!ids.length && <div className="panel empty-state"><h2>Add your first exercise</h2>
        <p>Search the library and log sets as you go.</p>
        <button type="button" className="with-icon" onClick={() => setPicker({})}><AddRounded aria-hidden="true" />Add exercise</button></div>}

      {ids.map((id) => {
        const item = catalog[id];
        const unit = exerciseUnit(id, catalog);
        const previous = lastSets(history, id);
        const current = sets.filter((set) => set.exercise === id);
        const target = exerciseTarget(routine, id);
        const closed = collapsed.includes(id);
        const exerciseName = item?.name ?? id;
        const planned = targetToday(history, id, target.amount, planning);
        const coach = nextSetAdvice(id, current.filter((set) => set.done), planned?.amount ?? target.amount, catalog) ?? planned;
        const open = current.filter((set) => !set.done);
        const filled = coach && open.every((set) => Number(set.weight) === coach.weight && Number(set.amount) === coach.amount);
        const movement = movementFor(item, catalog);
        const allDone = current.length > 0 && current.every((set) => set.done);
        return <section className={"logger-exercise" + (allDone ? " is-complete" : "")} key={id}>
          <header>
            <button type="button" className="logger-exercise-name" disabled={!item}
              onClick={() => setGuide(item)} aria-label={"Form guide for " + exerciseName}>
              {item && <ExerciseThumbnail exercise={item} />}
              <span className="logger-exercise-copy">
                <strong>{exerciseName}</strong>
                <span className="logger-muscle">{item?.muscle ?? "Exercise"} · View form</span>
              </span>
            </button>
            <button type="button" className="ghost icon-button" onClick={() => setOptionsId(id)} aria-label={"Options for " + exerciseName}><MoreHorizRounded aria-hidden="true" /></button>
            <button type="button" className={"ghost icon-button logger-collapse" + (closed ? " is-closed" : "")} aria-expanded={!closed}
              aria-label={(closed ? "Show sets for " : "Hide sets for ") + exerciseName}
              onClick={() => setCollapsed(closed ? collapsed.filter((entry) => entry !== id) : [...collapsed, id])}><ExpandMoreRounded aria-hidden="true" /></button>
          </header>
          <div hidden={closed} className="logger-exercise-body">
            {coach && !allDone && <div className="logger-coach">
              <AutoAwesomeRounded aria-hidden="true" />
              <p><strong>Aim for {coach.weight ? coach.weight + " lb × " : ""}{coach.amount}{unit === "Seconds" ? " s" : coach.weight ? "" : " reps"}</strong> {coach.reason}</p>
              {!filled ? <button type="button" className="secondary" aria-label={"Use the coach’s target for " + exerciseName} onClick={() => applyTarget(id, coach)}>Use</button>
                : previous.length > 0 && <button type="button" className="secondary" aria-label={"Use last time’s numbers for " + exerciseName} onClick={() => copyLast(id, previous)}>Last time</button>}
            </div>}
            <div className="logger-set-grid logger-set-head" aria-hidden="true">
              <span>Set</span><span>Last time</span><span>{unit === "Minutes" ? "" : "lb"}</span><span>{unit}</span><span /><span />
            </div>
            {current.map((set, index) => {
              const prev = previous[index];
              return <div className={`logger-set-grid logger-set${set.done ? " is-done" : ""}`} key={set.id}>
                <strong>{index + 1}</strong>
                <small className="logger-previous">{prev ? (prev.weight ? prev.weight + " × " : "") + prev.amount : "–"}</small>
                {unit === "Minutes" ? <span /> : <input type="number" inputMode="decimal" min="0" max="9999" step="any" placeholder={prev?.weight || "0"}
                  value={set.weight} aria-label={`${exerciseName} set ${index + 1} weight in pounds`}
                  onFocus={(event) => event.target.select()}
                  onChange={(event) => change(set.id, { weight: event.target.value })} />}
                <input type="number" inputMode="numeric" min="1" max="9999" value={set.amount}
                  aria-label={`${exerciseName} set ${index + 1} ${unit.toLowerCase()}`}
                  onFocus={(event) => event.target.select()}
                  onChange={(event) => change(set.id, { amount: event.target.value })} />
                <button type="button" className="logger-done" aria-pressed={set.done} aria-label={`Mark ${exerciseName} set ${index + 1} done`}
                  onClick={() => complete(set, target, prev)}><CheckRounded aria-hidden="true" /></button>
                <button type="button" className="ghost logger-remove" aria-label={`Remove ${exerciseName} set ${index + 1}`} onClick={() => {
                  if (!set.done || window.confirm("Remove this completed set from the workout?")) setSets(sets.filter((entry) => entry.id !== set.id));
                }}><CloseRounded aria-hidden="true" /></button>
              </div>;
            })}
            {allDone && <div className="logger-effort"><span>How did that feel?</span>
              <Choice label={"How " + exerciseName + " felt"} options={effortOptions} value={effort[id]} onChange={(value) => setEffort({ ...effort, [id]: value })} /></div>}
            <button type="button" className="secondary logger-add-set with-icon" onClick={() => setSets([...sets, {
              id: makeId(), exercise: id, weight: current.at(-1)?.weight ?? "", amount: current.at(-1)?.amount || target.amount, done: false,
            }])}><AddRounded aria-hidden="true" />Add set</button>
            {movement && <button type="button" className="ghost with-icon logger-count" onClick={() => setCounting({ item, movement })}
              aria-label={"Count reps and check form with the camera for " + exerciseName}><VideocamOutlined aria-hidden="true" />Count reps and check form</button>}
          </div>
        </section>;
      })}
      <div className="logger-footer">
        {ids.length > 0 && <button type="button" className="secondary with-icon" onClick={() => setPicker({})}><AddRounded aria-hidden="true" />Add exercise</button>}
        <button type="button" className="secondary with-icon" onClick={() => setToolsOpen(true)}><TimerOutlined aria-hidden="true" />Timers and notes</button>
        <button type="button" className="ghost is-danger" onClick={() => {
          if (window.confirm("Discard this workout? Logged sets will be lost.")) cancel();
        }}>Discard workout</button>
      </div>
    </form>

    {rest.until > 0 && <RestBar until={rest.until} total={rest.total} onAdjust={adjustRest} onSkip={skipRest} />}
    {nextSet && !(rest.until > 0) && <QuickSet name={nextName} number={nextNumber} total={nextGroup.length} unit={exerciseUnit(nextSet.exercise, catalog)}
      weight={nextSet.weight} amount={nextSet.amount} onChange={(patch) => change(nextSet.id, patch)} onDone={() => logNext()} onSpeak={() => setSpeaking(true)} />}
    {speaking && nextSet && <SpokenSet name={nextName} unit={exerciseUnit(nextSet.exercise, catalog)} onClose={() => setSpeaking(false)} onUse={({ effort: felt, ...patch }) => {
      if (felt) setEffort({ ...effort, [nextSet.exercise]: felt });
      setSpeaking(false);
      logNext(patch);
    }} />}

    {counting && <Suspense fallback={null}><RepCounter exercise={counting.item} movement={counting.movement}
      onUse={(amount, nearLimit) => applyCount(counting.item.id, amount, nearLimit)} onClose={() => setCounting(null)} /></Suspense>}
    {guide && <MovementGuide initialExercise={guide} catalog={catalog} close={() => setGuide(null)} />}
    {picker && <ExercisePicker exercises={Object.values(catalog)} history={history} excluded={ids}
      onCreate={onCreate} onAdd={addExercise} mode={picker.replaceId ? "Swap" : "Add"} onClose={() => setPicker(null)} />}

    {options && <Sheet title={catalog[options]?.name ?? "Exercise"} onClose={() => setOptionsId("")}>
      <div className="menu-list">
        <button type="button" onClick={() => { setOptionsId(""); setGuide(catalog[options]); }} disabled={!catalog[options]}>View form guide</button>
        <button type="button" onClick={() => { setOptionsId(""); startRest(exerciseTarget(routine, options).rest); }}>Start a {exerciseTarget(routine, options).rest}s rest</button>
        <button type="button" disabled={optionsLocked} onClick={() => { setOptionsId(""); setPicker({ replaceId: options }); }}>Swap exercise</button>
        <button type="button" className="is-danger" disabled={optionsLocked} onClick={() => {
          setOptionsId("");
          setIds(ids.filter((entry) => entry !== options));
          setSets(sets.filter((set) => set.exercise !== options));
        }}>Remove exercise</button>
        {optionsLocked && <p>Undo its completed sets first to swap or remove this exercise.</p>}
      </div>
    </Sheet>}

    {toolsOpen && <Sheet title="Timers and notes" onClose={() => setToolsOpen(false)}>
      <section className="stopwatch-panel">
        <div><span>Stopwatch</span><StopwatchTime watch={watch} /></div>
        <div className="actions">
          <button type="button" onClick={toggleStopwatch}>{watch.started === null ? watch.elapsed ? "Resume" : "Start" : "Pause"}</button>
          <button type="button" className="secondary" disabled={!watch.elapsed && watch.started === null}
            onClick={() => setWatch({ started: null, elapsed: 0 })}>Reset</button>
        </div>
      </section>
      <h3>Rest timer</h3>
      <div className="actions">{[30, 60, 90, 120, 180].map((seconds) => <button type="button" className="secondary" key={seconds}
        onClick={() => { startRest(seconds); setToolsOpen(false); }}>{seconds}s</button>)}</div>
      <label className="check"><input type="checkbox" checked={autoRest} onChange={(event) => setAutoRest(event.target.checked)} />Start resting when I complete a set</label>
      <label className="check"><input type="checkbox" checked={shareLive} onChange={(event) => setShareLive(event.target.checked)} />Train with friends</label>
      <p className="muted">Friends who follow you back see that you’re training and how many sets you’ve done, while this workout is open. You see theirs.</p>
      <label className="sheet-field">Workout notes<textarea placeholder="How did it feel?" maxLength={1000} value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
    </Sheet>}

    {finishing && <FinishSheet routine={routine} started={started} done={done} remaining={sets.length - done.length} history={history} catalog={catalog}
      notes={notes} setNotes={setNotes} onSave={save} onClose={() => setFinishing(false)} />}
  </main>;
}

function FinishSheet({ routine, started, done, remaining, history, catalog, notes, setNotes, onSave, onClose }) {
  const [now] = useState(Date.now);
  const [keep, setKeep] = useState(false);
  const [name, setName] = useState("");
  const logged = done.map((set) => ({ ...set, weight: Number(set.weight), amount: Number(set.amount), unit: exerciseUnit(set.exercise, catalog) }));
  const bests = [...new Set(logged.map((set) => set.exercise))].flatMap((id) => {
    const weight = Math.max(...logged.filter((set) => set.exercise === id).map((set) => set.weight));
    const before = bestWeight(history, id);
    return before > 0 && weight > before ? [{ id, weight, before }] : [];
  });
  const quick = routine.exercises.length === 0;
  return <Sheet title="Finish workout" onClose={onClose} className="finish-sheet" footer={<>
    <button type="button" disabled={keep && !name.trim()} onClick={() => onSave(keep ? name.trim() : "")}>Save workout</button>
    <button type="button" className="secondary" onClick={onClose}>Keep training</button></>}>
    <dl className="finish-figures">
      <div><dt>Time</dt><dd>{Math.max(1, Math.round((now - started) / 60000))} <small>min</small></dd></div>
      <div><dt>Sets</dt><dd>{done.length}</dd></div>
      <div><dt>Volume</dt><dd>{Math.round(volume(logged)).toLocaleString()} <small>lb</small></dd></div>
    </dl>
    {bests.length > 0 && <section className="finish-bests"><h3>New best {bests.length === 1 ? "weight" : "weights"}</h3>
      {bests.map(({ id, weight, before }) => <p key={id}><strong>{catalog[id]?.name ?? id}</strong><span>{before} → {weight} lb</span></p>)}</section>}
    {remaining > 0 && <p className="muted">{remaining} unfinished {remaining === 1 ? "set" : "sets"} won’t be saved.</p>}
    <label className="sheet-field">Notes<textarea placeholder="How did it feel?" maxLength={1000} value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
    {quick && <>
      <label className="check"><input type="checkbox" checked={keep} onChange={(event) => setKeep(event.target.checked)} />Also save these exercises as a routine</label>
      {keep && <label className="sheet-field">Routine name<input value={name} maxLength={80} onChange={(event) => setName(event.target.value)} /></label>}
    </>}
  </Sheet>;
}
