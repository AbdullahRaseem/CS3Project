import { useState } from "react";
import AddRounded from "@mui/icons-material/AddRounded";
import AutoAwesomeRounded from "@mui/icons-material/AutoAwesomeRounded";
import BoltRounded from "@mui/icons-material/BoltRounded";
import KeyboardArrowDownRounded from "@mui/icons-material/KeyboardArrowDownRounded";
import KeyboardArrowUpRounded from "@mui/icons-material/KeyboardArrowUpRounded";
import { exerciseUnit, generateRoutine, equipmentOptions, makeId, muscleGroups, newRoutine, starterRoutines } from "../data/planner";

import { exerciseTarget, planSession, workoutMetadata } from "../data/workoutPlans";
import ExercisePicker from "./ExercisePicker";
import { ExerciseThumbnail } from "./ExerciseVisual";
import RoutineShelf from "./RoutineShelf";
import WorkoutLogger from "./WorkoutLogger";
import TrainingPlans from "./TrainingPlans";
import WorkoutLibrary from "./WorkoutLibrary";
import "./WorkoutFlow.css";

const views = [["builder", "My routines"], ["library", "Presets"], ["plans", "Plans"]];

export default function Training({ uid, data, update, gym, session, start, finish, cancel, focus, openPeople, postToActivity, postToGym, catalog, minimize }) {
  const [selection, setSelection] = useState({ page: "builder", revision: focus?.revision });
  const view = selection.revision === focus?.revision ? selection.page : "builder";
  const [planDraft, setPlanDraft] = useState(null);
  const [exercisePicker, setExercisePicker] = useState(false);
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [draft, setDraft] = useState(null);
  const [message, setMessage] = useState("");
  const [excluded, setExcluded] = useState({});
  const excludedHere = excluded[gym.id] ?? [];
  const showGenerator = generatorOpen || (focus?.revision != null && focus.revision !== selection.revision);
  if (session) return <WorkoutLogger key={session.started} uid={uid} shareLive={data.preferences.shareLive === true}
    setShareLive={(shareLive) => update({ preferences: { ...data.preferences, shareLive } })} session={session} history={data.history} catalog={catalog}
    onCreate={createExercise} finish={finish} cancel={cancel} minimize={minimize} />;

  function createExercise(item) {
    return update({ customExercises: [...data.customExercises, item] });
  }

  function openGenerator() {
    setGeneratorOpen(true);
    requestAnimationFrame(() => document.getElementById("routine-generator")?.scrollIntoView({ block: "start" }));
  }

  function quickWorkout(mode) {
    const home = data.gyms.find((item) => item.id === "home");
    const templateIds = {
      Home: "starter-mat-foundations",
      Travel: "starter-upright-warmup",
      Bodyweight: "starter-no-gear-circuit",
      Dumbbells: "starter-compact-strength",
      Cardio: gym.equipment.includes("Stationary bike") ? "starter-bike-break" : "starter-walking-break",
    };
    if (mode === "Gym") {
      const built = generateRoutine(gym, {
        ...data.preferences, muscle: "Full Body", excluded: excludedHere,
      });
      if (built) {
        edit(built);
        setMessage("Review your gym routine before saving.");
      } else {
        setMessage("No workout matches your confirmed equipment. Update your inventory or choose another quick routine.");
      }
      return;
    }
    const template = starterRoutines.find((item) => item.id === templateIds[mode]);
    const compatible = workoutMetadata(template).equipment.every((item) => gym.equipment.includes(item));
    const gymId = mode === "Home" && home ? home.id : mode !== "Travel" && compatible ? gym.id : "";
    edit({ ...fromPreset(template), gym: gymId });
    setMessage("Review the exercises and equipment, then save your routine.");
  }

  function addDraftExercise(item) {
    setDraft({ ...draft, exercises: [...draft.exercises, item.id] });
    setExercisePicker(false);
  }

  function show(page) {
    setSelection({ page, revision: focus?.revision });
    setMessage("");
    window.scrollTo(0, 0);
  }

  function fromPreset(routine) {
    const needed = workoutMetadata(routine).equipment;
    return { ...routine, id: makeId(), presetId: routine.id, gym: needed.every((part) => gym.equipment.includes(part)) ? gym.id : "" };
  }

  function saveCopy(routine) {
    if (update({ routines: [fromPreset(routine), ...data.routines] })) setMessage(routine.name + " saved to My workouts.");
  }

  function edit(routine) {
    setDraft(routine);
    show("builder");
    requestAnimationFrame(() => document.getElementById("workout-draft")?.scrollIntoView({ block: "start" }));
  }

  function addExercises(routine) {
    const added = routine.exercises.filter((id) => !draft.exercises.includes(id));
    const targets = { ...draft.targets };
    for (const id of added) targets[id] = exerciseTarget(routine, id);
    edit({ ...draft, exercises: [...draft.exercises, ...added], targets });
    setMessage(added.length ? "Exercises added to your workout draft." : "This draft already has those exercises.");
  }

  function addToPlan(routine) {
    const plan = planDraft ?? { id: makeId(), name: "", sessions: [] };
    if (plan.sessions.length >= 7) {
      show("plans");
      setMessage("This plan already has seven sessions.");
      return;
    }
    setPlanDraft({ ...plan, sessions: [...plan.sessions, planSession(routine.id.startsWith("starter-") ? fromPreset(routine) : routine)] });
    show("plans");
    setMessage(routine.name + " added to your plan draft.");
  }

  function generate(event) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget));
    const routine = generateRoutine(gym, { ...form, duration: Number(form.duration), excluded: excludedHere });
    if (routine) edit(routine);
    setMessage(routine ? "Review and save your generated routine." : "No exercises match. Check your gym inventory and training filters.");
  }

  function save(event) {
    event.preventDefault();
    if (!draft.exercises.length || !draft.name.trim()) {
      setMessage("Enter a name and select at least one exercise.");
      return;
    }
    const existing = data.routines.some((item) => item.id === draft.id);
    const targets = Object.fromEntries(Object.entries(draft.targets ?? {}).filter(([id]) => draft.exercises.includes(id)));
    const folderId = data.routineFolders.some((item) => item.id === draft.folderId) ? draft.folderId : "";
    const routine = { ...draft, name: draft.name.trim(), folderId, targets };
    if (!update({ routines: existing ? data.routines.map((item) => item.id === routine.id ? routine : item) : [routine, ...data.routines] })) return;
    setDraft(null);
    setMessage("Routine saved.");
  }

  function moveExercise(index, shift) {
    const exercises = [...draft.exercises];
    [exercises[index], exercises[index + shift]] = [exercises[index + shift], exercises[index]];
    setDraft({ ...draft, exercises });
  }

  return <main className="workouts-page">
    <h1>Workouts</h1>
    <div className="workout-launch">
      <button type="button" className="workout-launch-primary" onClick={() => start({ ...newRoutine(), name: "Quick workout" })}>
        <BoltRounded aria-hidden="true" /><span><strong>Start empty</strong><small>Add exercises as you go</small></span></button>
      <button type="button" className="secondary" onClick={() => { show("builder"); openGenerator(); }}><AutoAwesomeRounded aria-hidden="true" /><span><strong>Generate</strong><small>By muscle and gear</small></span></button>
      <button type="button" className="secondary" onClick={() => edit({ ...newRoutine(), gym: gym.id, folderId: "" })}><AddRounded aria-hidden="true" /><span><strong>New routine</strong><small>Build your own</small></span></button>
    </div>
    <nav className="tab-row" aria-label="Workout sections">
      {views.map(([page, label]) => <button type="button" key={page} aria-current={page === view ? "page" : undefined} onClick={() => show(page)}>{label}</button>)}
    </nav>
    <p role="status">{message}</p>
    <div hidden={view !== "library"}>
      <WorkoutLibrary gym={gym} start={start} saveCopy={saveCopy} customize={(routine) => edit(fromPreset(routine))}
        savedPresetIds={new Set(data.routines.map((routine) => routine.presetId))} hasDraft={Boolean(draft)} addExercises={addExercises} addToPlan={addToPlan} />
    </div>
    {view === "plans" && <TrainingPlans data={data} update={update} gym={gym} draft={planDraft} setDraft={setPlanDraft} start={start} catalog={catalog} />}
    <div hidden={view !== "builder"}>
    {draft && <form id="workout-draft" className="panel" onSubmit={save}>
      <h2>{data.routines.some((item) => item.id === draft.id) ? "Edit routine" : "New routine"}</h2>
      {draft.minutes && <p>Generated estimate: {draft.minutes} min (before edits)</p>}
      <div className="planner-fields">
        <label>Routine name<input required maxLength={80} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></label>
        <label>Folder<select value={draft.folderId ?? ""} onChange={(event) => setDraft({ ...draft, folderId: event.target.value })}>
          <option value="">No folder</option>{data.routineFolders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}
        </select></label>
        <label>Location<select value={draft.gym} onChange={(e) => setDraft({ ...draft, gym: e.target.value })}><option value="">Any gym</option>{data.gyms.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}</select></label>
        {[["sets", "Sets", 10], ["reps", "Reps / seconds / minutes", 180], ["rest", "Rest (sec)", 600]].map(([field, label, max]) => <label key={field}>{label}
          <input required type="number" min={field === "rest" ? 0 : 1} max={max} value={draft[field]} onChange={(e) => setDraft({ ...draft, [field]: Number(e.target.value) })} /></label>)}
      </div>
      <fieldset><legend>Exercises</legend>
        {draft.exercises.length > 0 ? <ul className="draft-exercise-list">{draft.exercises.map((id, index) => <li key={id}>
          {catalog[id] && <ExerciseThumbnail exercise={catalog[id]} />}
          <strong>{catalog[id]?.name ?? id}</strong>
          <button type="button" className="ghost icon-button" disabled={index === 0} aria-label={"Move up " + (catalog[id]?.name ?? id)} onClick={() => moveExercise(index, -1)}><KeyboardArrowUpRounded aria-hidden="true" /></button>
          <button type="button" className="ghost icon-button" disabled={index === draft.exercises.length - 1} aria-label={"Move down " + (catalog[id]?.name ?? id)} onClick={() => moveExercise(index, 1)}><KeyboardArrowDownRounded aria-hidden="true" /></button>
          <button type="button" className="ghost" aria-label={"Remove " + (catalog[id]?.name ?? id)}
            onClick={() => setDraft({ ...draft, exercises: draft.exercises.filter((entry) => entry !== id) })}>Remove</button>
        </li>)}</ul> : <p>Choose the exercises you want to log when you start this routine.</p>}
        <button type="button" className="secondary" onClick={() => setExercisePicker(true)}>Add exercise</button>
      </fieldset>
      {draft.exercises.length > 0 && <details className="workout-targets">
        <summary>Customize individual exercise targets</summary>
        <p>Exercises without an individual target use the routine defaults above.</p>
        {draft.exercises.map((id) => {
          const target = exerciseTarget(draft, id);
          return <fieldset key={id}><legend>{catalog[id]?.name ?? id}</legend>
            <div className="planner-fields">
              {[["sets", "Sets", 1, 10], ["amount", exerciseUnit(id, catalog) + " per set", 1, 180], ["rest", "Rest (sec)", 0, 600]].map(([key, label, min, max]) =>
                <label key={key}>{label}<input type="number" min={min} max={max} value={draft.targets?.[id]?.[key] ?? target[key]} required onChange={(event) => setDraft({
                  ...draft, targets: { ...draft.targets, [id]: { ...target, [key]: event.target.value === "" ? "" : Number(event.target.value) } },
                })} /></label>)}
            </div>
            {draft.targets?.[id] && <button type="button" className="secondary" onClick={() => {
              const targets = { ...draft.targets };
              delete targets[id];
              setDraft({ ...draft, targets });
            }}>Use routine defaults</button>}
          </fieldset>;
        })}
      </details>}
      <div className="actions"><button>Save routine</button><button className="secondary" type="button" onClick={() => setDraft(null)}>Cancel</button></div>
    </form>}
    <section id="routine-generator" className="panel" hidden={!showGenerator}>
      <div className="routine-shelf-heading"><h2>Generate a workout</h2>
        <button type="button" className="secondary" onClick={() => {
          setGeneratorOpen(false);
          setSelection({ page: "builder", revision: focus?.revision });
        }}>Close</button>
      </div>
      <div className="quick-routines" aria-label="Quick routine options">
        {[["Home", "At home", "A session with no extra gear"],
          ["Gym", "At your gym", "Uses your equipment list"],
          ["Cardio", "Cardio", "Walking or stationary cycling"],
          ["Travel", "Travel", "Simple moves in a small space"],
          ["Bodyweight", "Bodyweight", "A no-equipment circuit"],
          ["Dumbbells", "Dumbbells only", "No bench or machines"]].map(([mode, label, detail]) => (
          <button type="button" className="secondary" key={mode} onClick={() => quickWorkout(mode)}>
            <strong>{label}</strong><small>{detail}</small>
          </button>
        ))}
      </div>
    <details className="equipment-inventory"><summary>Equipment at {gym.name}</summary>
      <p>Check the equipment available to you at this gym.</p>
      <div className="checks">{equipmentOptions.map((item) => <label key={item}>
        <input type="checkbox" checked={gym.equipment.includes(item)} onChange={(event) => {
          const equipment = event.target.checked ? [...gym.equipment, item] : gym.equipment.filter((entry) => entry !== item);
          update({ gyms: data.gyms.map((entry) => entry.id === gym.id ? { ...entry, equipment } : entry) });
        }} />{item}
      </label>)}</div>
    </details>
    <form className="target-routine-form" onSubmit={generate}>
      <h3>Generate by muscle group</h3>
      <div className="planner-fields">
        {[["muscle", "Target muscle", ["Full Body", ...muscleGroups.filter((group) => !["Cardio", "Mobility", "Full Body"].includes(group))], focus?.muscle ?? "Full Body"],
          ["goal", "Goal", ["General fitness", "Strength", "Muscle growth", "Muscular endurance"], data.preferences.goal],
          ["experience", "Experience", ["Beginner", "Intermediate", "Advanced"], data.preferences.experience],
          ["duration", "Time budget (min)", [30, 45, 60, 90], data.preferences.duration]].map(([field, label, options, initial]) =>
            <label key={field}>{label}<select key={field === "muscle" ? focus?.revision : field} name={field} defaultValue={initial}>{options.map((option) => <option key={option}>{option}</option>)}</select></label>)}
      </div>
      <fieldset><legend>Exclude equipment for this session</legend><div className="checks">{gym.equipment.map((item) =>
        <label key={item}><input type="checkbox" checked={excludedHere.includes(item)} onChange={(e) => setExcluded({ ...excluded, [gym.id]: e.target.checked ? [...excludedHere, item] : excludedHere.filter((entry) => entry !== item) })} />{item}</label>)}</div></fieldset>
      <button>Generate workout</button>
    </form>
    </section>
    <RoutineShelf data={data} update={update} catalog={catalog} gym={gym} start={start} edit={edit}
      addToPlan={addToPlan} openPeople={openPeople} postToActivity={postToActivity} postToGym={postToGym} notify={setMessage} browse={() => show("library")} />
    </div>
    {exercisePicker && draft && <ExercisePicker exercises={Object.values(catalog)} history={data.history} excluded={draft.exercises}
      onCreate={createExercise} onAdd={addDraftExercise} onClose={() => setExercisePicker(false)} />}
  </main>;
}
