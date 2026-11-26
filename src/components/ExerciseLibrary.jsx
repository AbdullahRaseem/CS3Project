import { useRef, useState } from "react";
import { exercises, filterExercises } from "../data/exercises";
import ExerciseDetail from "./ExerciseDetail";
import "./ExerciseLibrary.css";

const emptyFilters = { query: "", muscle: "", equipment: "", difficulty: "" };
const filters = [
  { key: "muscle", label: "Primary muscle", options: [...new Set(exercises.map((item) => item.muscle))].sort() },
  { key: "equipment", label: "Equipment", options: [...new Set(exercises.flatMap((item) => item.equipment))].sort() },
  { key: "difficulty", label: "Difficulty", options: ["Beginner", "Intermediate", "Advanced"] },
];

export default function ExerciseLibrary() {
  const [criteria, setCriteria] = useState(emptyFilters);
  const [selected, setSelected] = useState(null);
  const resultButton = useRef(null);
  const searchInput = useRef(null);
  const [resultId, setResultId] = useState(null);
  const results = filterExercises(exercises, criteria);

  function updateFilter(key, value) {
    setCriteria((current) => ({ ...current, [key]: value }));
  }

  function openExercise(id) {
    setSelected(exercises.find((item) => item.id === id));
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
                placeholder="Try hamstrings, push-up, or dumbbells"
                onChange={(event) => updateFilter("query", event.target.value)}
              />
            </label>
            {filters.map(({ key, label, options }) => (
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
                searchInput.current?.focus();
              }}>Clear filters</button>
            )}
          </div>
          {results.length === 0 && <p>Try a different search or clear the filters.</p>}
          <ul className="exercise-grid">
            {results.map((item) => (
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
        </>
      )}
    </main>
  );
}
