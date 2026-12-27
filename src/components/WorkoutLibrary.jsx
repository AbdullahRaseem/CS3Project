import { useState } from "react";
import { catalog, equipmentOptions } from "../data/planner";
import { workoutLevels, workoutLibrary } from "../data/workoutPlans";
import { ExerciseStack } from "./ExerciseVisual";
import RoutineSheet from "./RoutineSheet";

const categories = [...new Set(workoutLibrary.map(({ routine }) => routine.category))];

export default function WorkoutLibrary({ gym, start, saveCopy, customize, addExercises, addToPlan, hasDraft, savedPresetIds }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [level, setLevel] = useState("");
  const [equipment, setEquipment] = useState("");
  const [compatible, setCompatible] = useState(false);
  const [sort, setSort] = useState("recommended");
  const [previewId, setPreviewId] = useState("");
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const results = workoutLibrary.filter((item) =>
    tokens.every((token) => item.search.includes(token)) &&
    (!category || category === item.routine.category) &&
    (!level || level === workoutLevels[item.level]) &&
    (!equipment || item.equipment.includes(equipment)) &&
    (!compatible || item.equipment.every((part) => gym.equipment.includes(part)))
  );
  if (sort === "name") results.sort((a, b) => a.routine.name.localeCompare(b.routine.name));
  if (sort === "time") results.sort((a, b) => a.minutes - b.minutes);
  if (sort === "level") results.sort((a, b) => a.level - b.level);
  const preview = workoutLibrary.find(({ routine }) => routine.id === previewId);
  const missing = preview?.equipment.filter((part) => !gym.equipment.includes(part)) ?? [];
  const activeFilters = [level, equipment, compatible, sort !== "recommended"].filter(Boolean).length;

  function close(action) {
    setPreviewId("");
    action(preview.routine);
  }

  return <section aria-label="Preset workouts">
    <input type="search" aria-label="Search preset workouts" value={query} onChange={(event) => setQuery(event.target.value)}
      placeholder="Search presets or exercises" className="wide-search" />
    <div className="chip-row" role="group" aria-label="Workout type">
      {["", ...categories].map((name) => <button type="button" className="chip" key={name} aria-pressed={category === name}
        onClick={() => setCategory(name)}>{name || "All"}</button>)}
    </div>
    <details className="filter-panel">
      <summary>Filters{activeFilters ? ` (${activeFilters})` : ""}</summary>
      <div className="planner-fields">
        <label>Difficulty<select value={level} onChange={(event) => setLevel(event.target.value)}>
          <option value="">Any</option>{workoutLevels.map((option) => <option key={option}>{option}</option>)}</select></label>
        <label>Equipment<select value={equipment} onChange={(event) => setEquipment(event.target.value)}>
          <option value="">Any</option>{equipmentOptions.map((option) => <option key={option}>{option}</option>)}</select></label>
        <label>Sort by<select value={sort} onChange={(event) => setSort(event.target.value)}>
          <option value="recommended">Library order</option>
          <option value="name">Name A–Z</option>
          <option value="time">Shortest first</option>
          <option value="level">Easiest first</option>
        </select></label>
      </div>
      <label className="check"><input type="checkbox" checked={compatible} onChange={(event) => setCompatible(event.target.checked)} />Only workouts I can do at {gym.name}</label>
    </details>
    <p role="status" className="muted result-count">{results.length} of {workoutLibrary.length} presets</p>
    {!results.length && <p>Try a different search or fewer filters.</p>}
    <div className="routine-card-grid">
      {results.map(({ routine, minutes, level: difficulty }) => <article className="routine-card" key={routine.id}>
        <button type="button" className="routine-card-open" onClick={() => setPreviewId(routine.id)} aria-label={"Preview " + routine.name}>
          <ExerciseStack ids={routine.exercises} catalog={catalog} />
          <strong>{routine.name}</strong>
          <span>{routine.category} · {workoutLevels[difficulty]} · ~{minutes} min</span>
        </button>
      </article>)}
    </div>

    {preview && <RoutineSheet routine={preview.routine} catalog={catalog} onClose={() => setPreviewId("")}
      detail={<>{preview.equipment.join(", ")} · ~{preview.minutes} min{missing.length > 0 && <><br />Not on your equipment list for {gym.name}: {missing.join(", ")}</>}</>}
      footer={<>
        <button type="button" onClick={() => close(start)}>Start workout</button>
        <button type="button" className="secondary" disabled={savedPresetIds.has(preview.routine.id)} onClick={() => close(saveCopy)}>{savedPresetIds.has(preview.routine.id) ? "Saved" : "Save"}</button>
        <button type="button" className="secondary" onClick={() => close(customize)}>Customize</button>
        <button type="button" className="secondary" onClick={() => close(addToPlan)}>Add to plan</button>
        {hasDraft && <button type="button" className="secondary" onClick={() => close(addExercises)}>Add to draft</button>}
      </>} />}
  </section>;
}
