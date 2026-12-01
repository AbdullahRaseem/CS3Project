import { useRef, useState } from "react";
import { filterExercises, machineEquipmentFilter } from "../data/exercises";
import { exerciseCatalog } from "../data/exerciseCatalog";
import ExerciseDetail from "./ExerciseDetail";
import "./ExerciseLibrary.css";

const emptyFilters = { query: "", muscle: "", equipment: "", difficulty: "" };
function exerciseFilters(items) {
  return [
  { key: "muscle", label: "Muscle or activity", options: [...new Set(items.map((item) => item.muscle))].sort() },
  { key: "equipment", label: "Equipment", options: [machineEquipmentFilter, ...[...new Set(items.flatMap((item) => item.equipment))].sort()] },
  { key: "difficulty", label: "Difficulty", options: ["Beginner", "Intermediate", "Advanced"] },
  ];
}

export default function ExerciseLibrary({ items = exerciseCatalog }) {
  const [criteria, setCriteria] = useState(emptyFilters);
  const [visibleCount, setVisibleCount] = useState(36);
  const [selected, setSelected] = useState(null);
  const resultButton = useRef(null);
  const searchInput = useRef(null);
  const [resultId, setResultId] = useState(null);
  const results = filterExercises(items, criteria).sort((a, b) => a.name.localeCompare(b.name));

  function updateFilter(key, value) {
    setVisibleCount(36);
    setCriteria((current) => ({ ...current, [key]: value }));
  }

  function openExercise(id) {
    setSelected(items.find((item) => item.id === id));
  }

  return (
    <main className="gym-page exercise-library">
      {selected ? (
        <ExerciseDetail
          exercise={selected}
          headingRef={(node) => node?.focus()}
          onOpen={openExercise}
          onBack={() => {
            setSelected(null);
            requestAnimationFrame(() => (resultButton.current ?? searchInput.current)?.focus());
          }}
        />
      ) : (
        <>
          <h1>Exercise Library</h1>
          <p className="exercise-intro">Find exercises by movement, muscle group, or equipment.</p>
          <div className="exercise-filters">
            <label className="exercise-search">
              Search exercises
              <input
                ref={searchInput}
                type="search"
                value={criteria.query}
                placeholder="Try leg press, cable row, or hamstrings"
                onChange={(event) => updateFilter("query", event.target.value)}
              />
            </label>
            {exerciseFilters(items).map(({ key, label, options }) => (
              <label key={key}>
                {label}
                <select value={criteria[key]} onChange={(event) => updateFilter(key, event.target.value)}>
                  <option value="">Any</option>
                  {options.map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
            ))}
          </div>
          <div className="exercise-results">
            <p role="status">{results.length} {results.length === 1 ? "exercise" : "exercises"}</p>
            {Object.values(criteria).some(Boolean) && (
              <button type="button" onClick={() => {
                setCriteria(emptyFilters);
                setVisibleCount(36);
                searchInput.current?.focus();
              }}>Clear filters</button>
            )}
          </div>
          {results.length === 0 && <p>Try a different search or clear the filters.</p>}
          <ul className="exercise-grid">
            {results.slice(0, visibleCount).map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className="exercise-card"
                  ref={resultId === item.id ? resultButton : null}
                  onClick={() => {
                    setResultId(item.id);
                    openExercise(item.id);
                  }}
                >
                  <span className="exercise-category">{item.muscle} · {item.difficulty}</span>
                  <strong>{item.name}</strong>
                  <span>{item.equipment.join(" · ")}</span>
                </button>
              </li>
            ))}
          </ul>
          {visibleCount < results.length && <div className="exercise-results"><button type="button" onClick={() => setVisibleCount((count) => count + 36)}>Show more exercises</button></div>}
        </>
      )}
    </main>
  );
}
