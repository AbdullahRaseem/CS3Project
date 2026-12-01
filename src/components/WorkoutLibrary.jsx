import { useState } from "react";
import { catalog, exerciseUnit, equipmentOptions } from "../data/planner";
import { exerciseTarget, workoutLevels, workoutLibrary } from "../data/workoutPlans";

const categories = [...new Set(workoutLibrary.map(({ routine }) => routine.category))];

export default function WorkoutLibrary({ gym, start, saveCopy, customize, addExercises, addToPlan, hasDraft, savedPresetIds }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [level, setLevel] = useState("");
  const [equipment, setEquipment] = useState("");
  const [compatible, setCompatible] = useState(false);
  const [sort, setSort] = useState("recommended");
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

  return <section className="panel">
    <h2>Workout library</h2>
    <label>Search workouts<input type="search" value={query} onChange={(event) => setQuery(event.target.value)}
      placeholder="Try dumbbell push, core, or walking" /></label>
    <div className="planner-fields">
      {[
        ["Workout type", category, setCategory, categories],
        ["Difficulty", level, setLevel, workoutLevels],
        ["Equipment", equipment, setEquipment, equipmentOptions],
      ].map(([label, value, change, options]) => <label key={label}>{label}
        <select value={value} onChange={(event) => change(event.target.value)}>
          <option value="">Any</option>{options.map((option) => <option key={option}>{option}</option>)}
        </select>
      </label>)}
      <label>Sort by<select value={sort} onChange={(event) => setSort(event.target.value)}>
        <option value="recommended">Library order</option>
        <option value="name">Name A–Z</option>
        <option value="time">Shortest first</option>
        <option value="level">Easiest first</option>
      </select></label>
    </div>
    <label className="check"><input type="checkbox" checked={compatible} onChange={(event) => setCompatible(event.target.checked)} />Only workouts I can do at {gym.name}</label>
    <p role="status">Showing {results.length} of {workoutLibrary.length} workouts</p>
    {!results.length && <p>Try changing the search or filters.</p>}
    <div className="workout-library-grid">
      {results.map(({ routine, minutes, equipment, level }) => {
        const missing = equipment.filter((part) => !gym.equipment.includes(part));
        return <article className="workout-library-card" key={routine.id}>
          <h3>{routine.name}</h3>
          <p>{routine.category} · {workoutLevels[level]} · ~{minutes} min</p>
          <p>{equipment.join(" · ")}</p>
          {missing.length > 0 && <p>Check availability at {gym.name}: {missing.join(", ")}</p>}
          <details>
            <summary>Exercise list and set targets</summary>
            <ul>{routine.exercises.map((id) => {
              const target = exerciseTarget(routine, id);
              return <li key={id}>{catalog[id].name} · {target.sets} × {target.amount} {exerciseUnit(id).toLowerCase()}</li>;
            })}</ul>
          </details>
          <div className="actions">
            <button onClick={() => start(routine)}>Start</button>
            <button className="secondary" disabled={savedPresetIds.has(routine.id)} onClick={() => saveCopy(routine)}>
              {savedPresetIds.has(routine.id) ? "Saved" : "Save workout"}
            </button>
            <button className="secondary" onClick={() => customize(routine)}>Customize</button>
            {hasDraft && <button className="secondary" onClick={() => addExercises(routine)}>Add to workout draft</button>}
            <button className="secondary" onClick={() => addToPlan(routine)}>Add to plan</button>
          </div>
        </article>;
      })}
    </div>
  </section>;
}
