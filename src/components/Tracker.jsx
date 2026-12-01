import { useState } from "react";
import { filterExercises } from "../data/exercises";
import { dateLabel, exerciseUnit, localDay, makeId, starterRoutines, volume } from "../data/planner";

export default function Tracker({ page, data, update, today, initialDay = today, start, gym, catalog }) {
  const [selected, setSelected] = useState(initialDay);
  const [month, setMonth] = useState(() => new Date(initialDay + "T12:00:00"));
  const [exercise, setExercise] = useState("");
  const [notice, setNotice] = useState("");
  const [movement, setMovement] = useState("push-up");
  const [movementQuery, setMovementQuery] = useState("");
  const [year, index] = [month.getFullYear(), month.getMonth()];
  const date = (day) => localDay(new Date(year, index, day));
  const days = Array.from({ length: new Date(year, index + 1, 0).getDate() }, (_, i) => date(i + 1));
  const routines = [...data.routines, ...starterRoutines];

  function add(event, key, fields) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    if (values.name !== undefined) {
      values.name = values.name.trim();
      if (!values.name) return;
    }
    if (key === "scheduled" && data.scheduled.some((item) => item.day === fields.day && item.routine === values.routine)) {
      setNotice("That routine is already scheduled for this date.");
      return;
    }
    if (!update({ [key]: [...data[key], { ...values, ...fields, id: makeId() }] })) return;
    setNotice(key === "scheduled" ? "Workout scheduled." : "");
    form.reset();
  }
  const movementResults = page === "Progress" ? filterExercises(Object.values(catalog), { query: movementQuery })
    .sort((a, b) => a.name.localeCompare(b.name)) : [];
  const logMovement = movementResults.some(({ id }) => id === movement) ? movement : movementResults[0]?.id ?? "";

  function logWorkout(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const { day, movement, amount, weight, sets, notes } = Object.fromEntries(new FormData(form));
    if (!catalog[movement]) return;
    const entry = {
      id: makeId(), name: catalog[movement].name, day, gym: gym.id,
      created: day === today ? Date.now() : new Date(day + "T00:00:00").getTime(),
      duration: 0, notes: notes.trim(),
      sets: Array.from({ length: Number(sets) }, () => ({
        id: makeId(), exercise: movement, unit: exerciseUnit(movement, catalog), weight: Number(weight), amount: Number(amount),
      })),
    };
    if (!update({ history: [entry, ...data.history].sort((a, b) => b.created - a.created) })) return;
    form.reset();
    setNotice("Workout saved.");
  }

  function remove(key, id) {
    update({ [key]: data[key].filter((item) => item.id !== id) });
  }

  if (page === "Calendar") return <main><h1>Training calendar</h1><div className="planner-grid calendar-layout">
    <section className="panel">
      <div className="calendar-heading"><button className="secondary" aria-label="Previous month" onClick={() => setMonth(new Date(year, index - 1, 1))}>←</button>
        <h2>{month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</h2>
        <button className="secondary" aria-label="Next month" onClick={() => setMonth(new Date(year, index + 1, 1))}>→</button></div>
      <div className="calendar-grid">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <small key={day}>{day}</small>)}
        {Array.from({ length: new Date(year, index, 1).getDay() }, (_, i) => <span key={i} />)}
        {days.map((day) => {
          const count = [...data.scheduled, ...data.tasks, ...data.history].filter((item) => item.day === day).length;
          return <button className="secondary" key={day} aria-label={`${day}, ${count} entries`} aria-pressed={selected === day} onClick={() => { setSelected(day); setNotice(""); }}>{Number(day.slice(-2))}{count > 0 && <b>•</b>}</button>;
        })}
      </div>
    </section>
    <section className="panel"><h2>{dateLabel(selected)}</h2>
      <label>Jump to date<input type="date" value={selected} onChange={(event) => {
        const next = event.target.value;
        if (!next) return;
        setSelected(next);
        setMonth(new Date(next + "T12:00:00"));
        setNotice("");
      }} /></label>
      <form className="stack" onSubmit={(e) => add(e, "scheduled", { day: selected })}><label>Plan a workout<select name="routine" required>{routines.map((routine) => <option value={routine.id} key={routine.id}>{routine.name}{routine.id.startsWith("starter-") ? " (preset)" : ""}</option>)}</select></label><button>Schedule routine</button></form>
      <p role="status">{notice}</p>
      {data.scheduled.filter((item) => item.day === selected).map((item) => {
        const routine = item.routineSnapshot ?? routines.find((entry) => entry.id === item.routine);
        return <div className="planner-row" key={item.id}><div>{routine?.name ?? "Removed routine"}{item.planName && <p><small>{item.planName}</small></p>}</div><div className="actions">{routine && <button onClick={() => start(routine, item.id)}>Start workout</button>}<button className="secondary" onClick={() => remove("scheduled", item.id)}>Remove</button></div></div>;
      })}
      {data.history.filter((item) => item.day === selected).map((item) => <p key={item.id}>✓ {item.name}</p>)}
    </section></div>
    <section className="panel"><h2>To-do list · {dateLabel(selected)}</h2><form className="actions" onSubmit={(e) => add(e, "tasks", { day: selected, done: false })}>
      <input name="name" placeholder="New task" aria-label="New task" required maxLength={120} /><button>Add task</button></form>
      {data.tasks.filter((item) => item.day === selected).map((item) => <div className="planner-row" key={item.id}>
        <label className="check"><input type="checkbox" checked={item.done} onChange={() => update({ tasks: data.tasks.map((entry) => entry.id === item.id ? { ...entry, done: !entry.done } : entry) })} />{item.name}</label>
        <button className="secondary" onClick={() => remove("tasks", item.id)}>Remove</button>
      </div>)}
    </section>
  </main>;

  const recorded = [...new Set(data.history.flatMap((entry) => entry.sets.map((set) => set.exercise)))];
  const current = recorded.includes(exercise) ? exercise : recorded[0];
  const points = data.history.toReversed().flatMap((entry) => {
    const sets = entry.sets.filter((item) => item.exercise === current);
    if (!sets.length) return [];
    const weighted = exerciseUnit(current, catalog) === "Reps" && data.history.some((workout) => workout.sets.some((set) => set.exercise === current && set.weight > 0));
    return [{ id: entry.id, day: entry.day, amount: Math.max(...sets.map((set) => weighted ? set.weight : set.amount)), unit: weighted ? "lb" : exerciseUnit(current, catalog).toLowerCase() }];
  });
  const recent = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(today + "T12:00:00");
    day.setDate(day.getDate() - 6 + i);
    const key = localDay(day);
    return [key, data.history.filter((entry) => entry.day === key).length];
  });
  const best = Math.max(1, ...points.map((item) => item.amount));

  const weeklyTotal = recent.reduce((sum, [, count]) => sum + count, 0);
  const totalVolume = data.history.reduce((sum, entry) => sum + volume(entry.sets), 0);
  const totalSets = data.history.reduce((sum, entry) => sum + entry.sets.length, 0);

  return <main><h1>Progress</h1>
    <div className="planner-stats">
      <article><span>Workouts in last 7 days</span><strong>{weeklyTotal}</strong></article>
      <article><span>Completed sets</span><strong>{totalSets}</strong></article>
      <article><span>Total training volume</span><strong>{Math.round(totalVolume).toLocaleString()} <small>lb</small></strong></article>
    </div>
    <div className="planner-grid">
      <section className="panel"><h2>Progressive overload</h2>
        {recorded.length ? <>
          <label>Exercise<select value={current} onChange={(e) => setExercise(e.target.value)}>{recorded.map((id) => <option value={id} key={id}>{catalog[id]?.name ?? id}</option>)}</select></label>
          <p>Personal best: {Math.max(...points.map((item) => item.amount))} {points[0].unit}
            {points.length > 1 && <> · Last session: {points.at(-1).amount} {points[0].unit}</>}</p>
          {points.slice(-8).map((item) => <div className="chart-row" key={item.id}><span>{dateLabel(item.day)}</span><meter min={0} max={best} value={item.amount} aria-label={dateLabel(item.day)} /><strong>{item.amount} {item.unit}</strong></div>)}
        </> : <p>Log a workout to see exercise history and personal bests.</p>}
        <h3>Last 7 days</h3>
        {recent.map(([day, count]) => <div className="chart-row" key={day}><span>{dateLabel(day)}</span><meter min={0} max={Math.max(1, ...recent.map(([, value]) => value))} value={count} aria-label={dateLabel(day)} /><strong>{count}</strong></div>)}
      </section>
      <HeatMap catalog={catalog} history={data.history} />
    </div>
    <form className="panel" onSubmit={logWorkout}><h2>Log completed sets</h2>
      <div className="planner-fields">
        <label>Date<input type="date" name="day" defaultValue={today} max={today} required /></label>
        <label>Find an exercise<input type="search" value={movementQuery} placeholder="Exercise, muscle, or equipment"
          onChange={(event) => setMovementQuery(event.target.value)} /></label>
        <label>Exercise<select name="movement" value={logMovement} onChange={(event) => setMovement(event.target.value)} required disabled={!logMovement}>
          {logMovement ? movementResults.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)
            : <option value="">No matching exercises</option>}
        </select></label>
        <label>Sets<input type="number" name="sets" min="1" max="30" defaultValue="1" required /></label>
        <label>Weight (lb)<input type="number" name="weight" min="0" max="9999" step="any" defaultValue="0" required /></label>
        <label>{exerciseUnit(logMovement, catalog)} per set<input type="number" name="amount" min="1" max="9999" required /></label>
      </div>
      <label>Notes<textarea name="notes" maxLength={1000} /></label>
      <div className="actions"><button disabled={!logMovement}>Save workout</button><span role="status">{notice}</span></div>
    </form>
    <section className="panel"><h2>Goals</h2><p>{data.goals.filter((item) => item.done).length} of {data.goals.length} complete</p><form className="actions" onSubmit={(e) => add(e, "goals", { done: false })}>
      <input name="name" placeholder="Training goal" aria-label="Training goal" maxLength={120} required /><input type="date" name="deadline" aria-label="Target date" /><button>Add goal</button>
    </form>
      {data.goals.map((item) => <div className="planner-row" key={item.id}>
        <label className="check"><input type="checkbox" checked={item.done} onChange={() => update({ goals: data.goals.map((entry) => entry.id === item.id ? { ...entry, done: !entry.done } : entry) })} />{item.name} {item.deadline && `· ${dateLabel(item.deadline)}`}</label>
        <button className="secondary" onClick={() => remove("goals", item.id)}>Remove</button>
      </div>)}
    </section>
    <section className="panel"><h2>Workout history</h2>{!data.history.length && <p>No workouts logged yet.</p>}
      {data.history.map((entry) => <details key={entry.id}><summary>{entry.name} · {dateLabel(entry.day)} · {volume(entry.sets).toLocaleString()} lb volume</summary>
        {entry.duration > 0 && <p>{data.gyms.find((gym) => gym.id === entry.gym)?.name} · {Math.floor(entry.duration / 60)} min</p>}
        {entry.sets.map((set) => <p key={set.id}>{catalog[set.exercise]?.name}: {set.weight} lb × {set.amount} {exerciseUnit(set.exercise, catalog).toLowerCase()}</p>)}
        {entry.notes && <p>{entry.notes}</p>}
      </details>)}
    </section>
  </main>;
}

const regions = {
  Chest: "M47 36H73L76 52H44Z", Abs: "M44 55H76L70 79H50Z", Shoulders: "M45 35L34 37L30 48L42 51ZM75 35L86 37L90 48L78 51Z",
  Biceps: "M29 50L41 53L37 65L26 62ZM91 50L79 53L83 65L94 62Z", Triceps: "M26 64L37 67L32 78L22 75ZM94 64L83 67L88 78L98 75Z",
  Legs: "M49 82H59L57 133H45ZM61 82H71L75 133H63Z", Back: "M150 36H176L181 52L172 79H154L145 52Z",
};

function HeatMap({ history, catalog }) {
  const [now] = useState(Date.now);
  const status = Object.fromEntries(Object.keys(regions).map((group) => {
    const last = history.find((item) => item.sets.some(({ exercise }) => {
      const entry = catalog[exercise];
      return entry && (entry.muscle === group || entry.secondary.includes(group));
    }));
    const hours = last ? (now - last.created) / 3600000 : Infinity;
    return [group, hours < 24 ? ["Trained recently", "#ff9474"] : hours < 48 ? ["Recovering", "#b8a0ff"] : last ? ["48+ hours since training", "#72e6c3"] : ["No history", "#51516c"]];
  }));
  return <section className="panel"><h2>Muscle recovery heat map</h2>
    <p>Estimated from your last logged session for each muscle group. Use how you feel to guide training.</p>
    <svg className="recovery-map" viewBox="0 0 220 150" role="img" aria-label="Training recency for front muscle groups and back">
      <circle cx="60" cy="22" r="10" fill="#51516c" /><circle cx="163" cy="22" r="10" fill="#51516c" />
      {Object.entries(regions).map(([group, path]) => <path key={group} d={path} fill={status[group][1]}><title>{group}: {status[group][0]}</title></path>)}
      <path d="M152 82H162L160 133H148ZM164 82H174L178 133H166Z" fill={status.Legs[1]} />
    </svg>
    <div className="recovery-legend">{Object.entries(status).map(([group, [label, color]]) => <div key={group}><i style={{ background: color }} /><strong>{group}</strong><span>{label}</span></div>)}</div>
  </section>;
}
