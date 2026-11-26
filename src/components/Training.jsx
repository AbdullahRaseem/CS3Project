import { useEffect, useState } from "react";
import { catalog, clock, exerciseUnit, generateRoutine, equipmentOptions, localDay, makeId, muscleGroups, starterRoutines } from "../data/planner";

const newRoutine = () => ({ id: makeId(), name: "", exercises: [], sets: 3, reps: 10, rest: 60, gym: "" });

export default function Training({ data, update, gym, session, start, finish, cancel, focus }) {
  const [draft, setDraft] = useState(null);
  const [message, setMessage] = useState("");
  const [excluded, setExcluded] = useState({});
  const excludedHere = excluded[gym.id] ?? [];
  const routines = [...data.routines, ...starterRoutines];
  if (session) return <Logger key={session.started} session={session} history={data.history} finish={finish} cancel={cancel} />;

  function generate(event) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget));
    const routine = generateRoutine(gym, { ...form, duration: Number(form.duration), excluded: excludedHere });
    setDraft(routine);
    setMessage(routine ? "Review and save your generated routine." : "No exercises match. Check your gym inventory and training filters.");
  }

  function save(event) {
    event.preventDefault();
    if (!draft.exercises.length || !draft.name.trim()) {
      setMessage("Enter a name and select at least one exercise.");
      return;
    }
    const existing = data.routines.some((item) => item.id === draft.id);
    const routine = { ...draft, name: draft.name.trim() };
    if (!update({ routines: existing ? data.routines.map((item) => item.id === routine.id ? routine : item) : [routine, ...data.routines] })) return;
    setDraft(null);
    setMessage("Routine saved.");
  }

  return <main><h1>Workouts</h1><p className="muted">Generate a workout for {gym.name}, build your own, or start from a preset.</p>
    <section className="panel"><h2>Equipment at {gym.name}</h2>
      <p>Check the equipment available to you at this gym.</p>
      <div className="checks">{equipmentOptions.map((item) => <label key={item}>
        <input type="checkbox" checked={gym.equipment.includes(item)} onChange={(event) => {
          const equipment = event.target.checked ? [...gym.equipment, item] : gym.equipment.filter((entry) => entry !== item);
          update({ gyms: data.gyms.map((entry) => entry.id === gym.id ? { ...entry, equipment } : entry) });
        }} />{item}
      </label>)}</div>
    </section>
    <form className="panel" onSubmit={generate}>
      <h2>Workout generator</h2>
      <div className="planner-fields">
        {[["muscle", "Target muscle", ["Full Body", ...muscleGroups.filter((group) => !["Cardio", "Full Body"].includes(group))], focus?.muscle ?? "Full Body"],
          ["goal", "Goal", ["General fitness", "Strength", "Muscle growth", "Muscular endurance"], data.preferences.goal],
          ["experience", "Experience", ["Beginner", "Intermediate", "Advanced"], data.preferences.experience],
          ["duration", "Time budget (min)", [30, 45, 60, 90], data.preferences.duration]].map(([field, label, options, initial]) =>
            <label key={field}>{label}<select key={field === "muscle" ? focus?.revision : field} name={field} defaultValue={initial}>{options.map((option) => <option key={option}>{option}</option>)}</select></label>)}
      </div>
      <fieldset><legend>Exclude equipment for this session</legend><div className="checks">{gym.equipment.map((item) =>
        <label key={item}><input type="checkbox" checked={excludedHere.includes(item)} onChange={(e) => setExcluded({ ...excluded, [gym.id]: e.target.checked ? [...excludedHere, item] : excludedHere.filter((entry) => entry !== item) })} />{item}</label>)}</div></fieldset>
      <button>Generate workout</button> <button type="button" className="secondary" onClick={() => setDraft({ ...newRoutine(), gym: gym.id })}>Build manually</button>
    </form>
    <p role="status">{message}</p>
    {draft && <form className="panel" onSubmit={save}>
      <h2>Edit routine</h2>
      {draft.minutes && <p>Generated estimate: {draft.minutes} min (before edits)</p>}
      <div className="planner-fields">
        <label>Routine name<input required maxLength={80} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></label>
        <label>Location<select value={draft.gym} onChange={(e) => setDraft({ ...draft, gym: e.target.value })}><option value="">Any gym</option>{data.gyms.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}</select></label>
        {[["sets", "Sets", 10], ["reps", "Reps / seconds / minutes", 180], ["rest", "Rest (sec)", 600]].map(([field, label, max]) => <label key={field}>{label}
          <input required type="number" min={field === "rest" ? 0 : 1} max={max} value={draft[field]} onChange={(e) => setDraft({ ...draft, [field]: Number(e.target.value) })} /></label>)}
      </div>
      <fieldset><legend>Exercises</legend><div className="checks">{Object.values(catalog).map((item) =>
        <label key={item.id}><input type="checkbox" checked={draft.exercises.includes(item.id)} onChange={(e) => setDraft({
          ...draft, exercises: e.target.checked ? [...draft.exercises, item.id] : draft.exercises.filter((id) => id !== item.id),
        })} />{item.name}</label>)}</div></fieldset>
      <button>Save routine</button> <button className="secondary" type="button" onClick={() => setDraft(null)}>Cancel</button>
    </form>}
    <section className="panel"><h2>Saved and premade routines</h2>
      {routines.map((routine) => {
        const preset = routine.id.startsWith("starter-");
        return <article className="routine" key={routine.id}>
          <h3>{routine.name}</h3>
          <p>{preset ? "Premade" : "Saved"} · {data.gyms.find((place) => place.id === routine.gym)?.name ?? "Any gym"} · {routine.exercises.map((id) => catalog[id]?.name).filter(Boolean).join(", ")}</p>
          <div className="actions">
            <button onClick={() => start(routine)}>Start workout</button>
            <button className="secondary" onClick={() => setDraft(preset ? { ...routine, id: makeId(), gym: gym.id } : routine)}>{preset ? "Customize" : "Edit"}</button>
            {!preset && <>
              <button className="secondary" onClick={() => { if (window.confirm("Remove this saved routine and its calendar entries?")) update({ routines: data.routines.filter((item) => item.id !== routine.id), scheduled: data.scheduled.filter((item) => item.routine !== routine.id) }); }}>Remove</button>
            </>}
          </div>
        </article>;
      })}
    </section>
  </main>;
}

function Logger({ session, history, finish, cancel }) {
  const { routine, started, gym } = session;
  const [now, setNow] = useState(Date.now);
  const [rest, setRest] = useState(0);
  const [notes, setNotes] = useState("");
  const [sets, setSets] = useState(() => routine.exercises.flatMap((id) =>
    Array.from({ length: routine.sets }, () => ({ id: makeId(), exercise: id, weight: 0, amount: routine.reps, done: false }))));
  const [ids, setIds] = useState(routine.exercises);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);
  const completed = sets.filter((set) => set.done);
  function change(id, patch) {
    setSets((previous) => previous.map((set) => set.id === id ? { ...set, ...patch } : set));
  }
  function replace(previous, next) {
    if (!next || ids.includes(next)) return;
    setIds(ids.map((id) => id === previous ? next : id));
    setSets(sets.map((set) => set.exercise === previous ? { ...set, exercise: next, weight: 0, amount: routine.reps, done: false } : set));
  }

  return <main><h1>{routine.name}</h1>
    <div className="planner-stats">
      <article><span>Elapsed</span><strong>{clock(Math.max(0, Math.floor((now - started) / 1000)))}</strong></article>
      <article><span>Rest timer</span><strong>{clock(Math.max(0, Math.ceil((rest - now) / 1000)))}</strong><button className="secondary" onClick={() => setRest(0)}>Reset rest</button></article>
      <article><span>Sets completed</span><strong>{completed.length} / {sets.length}</strong></article>
    </div>
    <form onSubmit={(e) => {
      e.preventDefault();
      if (completed.length) finish({ id: makeId(), name: routine.name, gym, day: localDay(), created: Date.now(), duration: Math.floor((Date.now() - started) / 1000), sets: completed, notes: notes.trim() });
    }}>
      {ids.map((id) => {
        const last = history.find((entry) => entry.sets.some((set) => set.exercise === id))?.sets.filter((set) => set.exercise === id);
        const exerciseSets = sets.filter((set) => set.exercise === id);
        return <section className="panel" key={id}>
          <h2>{catalog[id]?.name ?? id}</h2>
          {last?.length > 0 && <p>Last session: {last.map((set) => `${set.weight} lb × ${set.amount} ${exerciseUnit(id).toLowerCase()}`).join(" · ")}</p>}
          {exerciseSets.map((set, index) => <div className="set-row" key={set.id}>
            <strong>Set {index + 1}</strong>
            <label>Weight (lb)<input type="number" min="0" max="9999" step="any" required value={set.weight} onChange={(e) => change(set.id, { weight: Number(e.target.value) })} /></label>
            <label>{exerciseUnit(id)}<input type="number" min="1" max="9999" required value={set.amount} onChange={(e) => change(set.id, { amount: Number(e.target.value) })} /></label>
            <label className="check"><input type="checkbox" checked={set.done} onChange={(event) => {
              change(set.id, { done: event.target.checked });
              if (event.target.checked) setRest(Date.now() + routine.rest * 1000);
            }} /> Done</label>
            <button type="button" className="secondary" aria-label={`Remove set ${index + 1}`} onClick={() => setSets(sets.filter((entry) => entry.id !== set.id))}>Remove</button>
          </div>)}
          <div className="actions">
            <button type="button" className="secondary" onClick={() => setSets([...sets, { id: makeId(), exercise: id, weight: exerciseSets.at(-1)?.weight ?? 0, amount: routine.reps, done: false }])}>Add set</button>
            <button type="button" className="secondary" onClick={() => { setIds(ids.filter((entry) => entry !== id)); setSets(sets.filter((set) => set.exercise !== id)); }}>Skip exercise</button>
            <select aria-label={`Replace ${catalog[id]?.name}`} value="" onChange={(e) => replace(id, e.target.value)}><option value="">Replace with…</option>
              {Object.values(catalog).filter((item) => !ids.includes(item.id)).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </div>
        </section>;
      })}
      <section className="panel"><label>Workout notes<textarea maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
        <div className="actions"><button disabled={!completed.length}>Finish and save workout</button>
          <button className="secondary" type="button" onClick={() => { if (window.confirm("Discard this workout?")) cancel(); }}>Discard</button></div>
      </section>
    </form>
  </main>;
}
