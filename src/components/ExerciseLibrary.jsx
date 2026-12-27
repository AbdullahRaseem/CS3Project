import { useRef, useState } from "react";
import ChevronRightRounded from "@mui/icons-material/ChevronRightRounded";
import { filterExercises, machineEquipmentFilter } from "../data/exercises";
import { exerciseCatalog } from "../data/exerciseCatalog";
import ExerciseDetail from "./ExerciseDetail";
import { ExerciseThumbnail } from "./ExerciseVisual";

const emptyFilters = { query: "", muscle: "", equipment: "", difficulty: "" };
function exerciseFilters(items) {
  return [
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
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  return (
    <main className="planner tracking-pages exercise-library">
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
          <h1>Exercises</h1>
          <input ref={searchInput} type="search" className="wide-search" aria-label="Search exercises" value={criteria.query}
            placeholder="Try leg press, cable row, or hamstrings" onChange={(event) => updateFilter("query", event.target.value)} />
          <div className="chip-row" role="group" aria-label="Muscle or activity">
            {["", ...new Set(items.map((item) => item.muscle).sort())].map((name) => <button type="button" className="chip" key={name}
              aria-pressed={criteria.muscle === name} onClick={() => updateFilter("muscle", name)}>{name || "All"}</button>)}
          </div>
          <div className="exercise-filters">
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
              <button type="button" className="ghost" onClick={() => {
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
                  <ExerciseThumbnail exercise={item} />
                  <span><strong>{item.name}</strong>
                    <small>{item.muscle} · {item.equipment.join(", ")}</small></span>
                  <ChevronRightRounded aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
          {visibleCount < results.length && <div className="actions"><button type="button" className="secondary" onClick={() => setVisibleCount((count) => count + 36)}>Show more exercises</button></div>}
        </>
      )}
    </main>
  );
}
