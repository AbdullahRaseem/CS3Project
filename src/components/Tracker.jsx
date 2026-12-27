import { useState } from "react";
import ChevronLeftRounded from "@mui/icons-material/ChevronLeftRounded";
import ChevronRightRounded from "@mui/icons-material/ChevronRightRounded";
import { filterExercises } from "../data/exercises";
import { dateLabel, exerciseUnit, localDay, makeId, starterRoutines, volume } from "../data/planner";
import { weeklyTraining } from "../data/training";
import { BarChart, TrendChart } from "./Charts";

export default function Tracker({ page, data, update, today, initialDay = today, start, gym, catalog }) {
  const [selected, setSelected] = useState(initialDay);
  const [month, setMonth] = useState(() => new Date(initialDay + "T12:00:00"));
  const [exercise, setExercise] = useState("");
  const [notice, setNotice] = useState("");
  const [movement, setMovement] = useState("push-up");
  const [movementQuery, setMovementQuery] = useState("");
  const [historyCount, setHistoryCount] = useState(15);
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

  if (page === "Calendar") return <main><h1>Calendar</h1><div className="planner-grid calendar-layout">
    <section className="panel">
      <div className="calendar-heading"><button type="button" className="secondary icon-button" aria-label="Previous month" onClick={() => setMonth(new Date(year, index - 1, 1))}><ChevronLeftRounded aria-hidden="true" /></button>
        <h2>{month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</h2>
        <button type="button" className="secondary icon-button" aria-label="Next month" onClick={() => setMonth(new Date(year, index + 1, 1))}><ChevronRightRounded aria-hidden="true" /></button></div>
      <div className="calendar-grid">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <small key={day}>{day}</small>)}
        {Array.from({ length: new Date(year, index, 1).getDay() }, (_, i) => <span key={i} />)}
        {days.map((day) => {
          const marks = [["done", "workout logged", data.history], ["planned", "workout planned", data.scheduled], ["task", "task", data.tasks.filter((item) => !item.done)]]
            .filter(([, , items]) => items.some((item) => item.day === day));
          return <button type="button" key={day} aria-label={[dateLabel(day), ...marks.map(([, label]) => label)].join(", ")} aria-pressed={selected === day}
            aria-current={day === today ? "date" : undefined} onClick={() => { setSelected(day); setNotice(""); }}>
            {Number(day.slice(-2))}<span className="calendar-dots" aria-hidden="true">{marks.map(([kind]) => <i key={kind} className={"dot-" + kind} />)}</span></button>;
        })}
      </div>
      <div className="calendar-key"><span><i className="dot-done" />Logged</span><span><i className="dot-planned" />Planned</span><span><i className="dot-task" />Open task</span></div>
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
    <section className="panel"><h2>Tasks for {dateLabel(selected)}</h2><form className="actions" onSubmit={(e) => add(e, "tasks", { day: selected, done: false })}>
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
  const weeks = weeklyTraining(data.history, today);
  const totalVolume = data.history.reduce((sum, entry) => sum + volume(entry.sets), 0);
  const totalSets = data.history.reduce((sum, entry) => sum + entry.sets.length, 0);

  return <main><h1>Progress</h1>
    <div className="planner-stats">
      <article><span>Workouts this week</span><strong>{weeks.at(-1).workouts}</strong></article>
      <article><span>All-time sets</span><strong>{totalSets.toLocaleString()}</strong></article>
      <article><span>All-time volume</span><strong>{Math.round(totalVolume).toLocaleString()} <small>lb</small></strong></article>
    </div>
    <div className="planner-grid">
      <section className="panel"><h2>Strength over time</h2>
        {recorded.length ? <>
          <label>Exercise<select value={current} onChange={(e) => setExercise(e.target.value)}>{recorded.map((id) => <option value={id} key={id}>{catalog[id]?.name ?? id}</option>)}</select></label>
          <p>{points[0].unit === "lb" ? "Heaviest set" : "Best set"} each session. Personal best: {Math.max(...points.map((item) => item.amount)).toLocaleString()} {points[0].unit}.</p>
          <TrendChart key={current} rows={points.slice(-12).map((item) => ({ id: item.id, day: item.day, value: item.amount }))} unit={points[0].unit}
            label={(catalog[current]?.name ?? current) + " best set by session"} />
        </> : <p>Log a workout to see your progress on each exercise.</p>}
      </section>
      <section className="panel"><h2>Weekly volume</h2>
        {totalVolume > 0 ? <><p>Weight × reps, last 8 weeks.</p>
          <BarChart rows={weeks.map((week) => ({ id: week.day, day: week.day, value: Math.round(week.volume) }))} unit="lb" label="Training volume per week" /></>
          : <p>Weighted sets add up here week by week.</p>}
      </section>
      <HeatMap catalog={catalog} history={data.history} />
      <section className="panel"><h2>Goals</h2>
        {data.goals.length > 0 && <p>{data.goals.filter((item) => item.done).length} of {data.goals.length} complete</p>}
        <form className="stack" onSubmit={(e) => add(e, "goals", { done: false })}>
          <label>New goal<input name="name" placeholder="Squat 200 lb" maxLength={120} required /></label>
          <label>Target date (optional)<input type="date" name="deadline" /></label>
          <button className="secondary">Add goal</button>
        </form>
        {data.goals.map((item) => <div className="planner-row" key={item.id}>
          <label className="check"><input type="checkbox" checked={item.done} onChange={() => update({ goals: data.goals.map((entry) => entry.id === item.id ? { ...entry, done: !entry.done } : entry) })} />{item.name} {item.deadline && `· ${dateLabel(item.deadline)}`}</label>
          <button type="button" className="ghost" onClick={() => remove("goals", item.id)}>Remove</button>
        </div>)}
      </section>
    </div>
    <section className="panel"><h2>Workout history</h2>{!data.history.length && <p>No workouts logged yet.</p>}
      {data.history.slice(0, historyCount).map((entry) => <details className="history-entry" key={entry.id}><summary><strong>{entry.name}</strong>
        <small>{dateLabel(entry.day)}{entry.duration > 0 ? ` · ${Math.max(1, Math.round(entry.duration / 60))} min` : ""}</small></summary>
        <p>{[data.gyms.find((place) => place.id === entry.gym)?.name, `${entry.sets.length} sets`, volume(entry.sets) > 0 ? `${Math.round(volume(entry.sets)).toLocaleString()} lb volume` : ""].filter(Boolean).join(" · ")}</p>
        <ul className="history-sets">{[...new Set(entry.sets.map((set) => set.exercise))].map((id) => <li key={id}><strong>{catalog[id]?.name ?? "Exercise"}</strong>
          <span>{entry.sets.filter((set) => set.exercise === id).map((set) => (set.weight ? set.weight + " × " : "") + set.amount).join(", ")} {(entry.sets.find((set) => set.exercise === id).unit ?? exerciseUnit(id, catalog)).toLowerCase()}</span></li>)}</ul>
        {entry.notes && <p>{entry.notes}</p>}
      </details>)}
      {data.history.length > historyCount && <button type="button" className="secondary" onClick={() => setHistoryCount(historyCount + 15)}>Show older workouts</button>}
    </section>
    <details className="panel"><summary><strong>Log a past workout</strong></summary><form onSubmit={logWorkout}>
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
    </form></details>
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
    return [group, hours < 24 ? ["Trained recently", "#f58a6c"] : hours < 48 ? ["Recovering", "#f2c783"] : last ? ["48+ hours since training", "#7fe0b5"] : ["No history", "#33476a"]];
  }));
  return <section className="panel"><h2>Muscle recovery</h2>
    <p>Estimated from your last logged session for each muscle group. Use how you feel to guide training.</p>
    <svg className="recovery-map" viewBox="0 0 220 150" role="img" aria-label="Training recency for front muscle groups and back">
      <circle cx="60" cy="22" r="10" fill="#33476a" /><circle cx="163" cy="22" r="10" fill="#33476a" />
      {Object.entries(regions).map(([group, path]) => <path key={group} d={path} fill={status[group][1]}><title>{group}: {status[group][0]}</title></path>)}
      <path d="M152 82H162L160 133H148ZM164 82H174L178 133H166Z" fill={status.Legs[1]} />
    </svg>
    <div className="recovery-legend">{Object.entries(status).map(([group, [label, color]]) => <div key={group}><i style={{ background: color }} /><strong>{group}</strong><span>{label}</span></div>)}</div>
  </section>;
}
