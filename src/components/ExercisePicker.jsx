import { useEffect, useRef, useState } from "react";
import CloseRounded from "@mui/icons-material/CloseRounded";
import { filterExercises, machineEquipmentFilter } from "../data/exercises";
import { makeId } from "../data/planner";
import ExerciseDetail from "./ExerciseDetail";
import { ExerciseThumbnail } from "./ExerciseVisual";

const initialFilters = { query: "", equipment: "", muscle: "" };

export default function ExercisePicker({ exercises, history, excluded, onAdd, onCreate, onClose, mode = "Add" }) {
  const dialog = useRef(null);
  const search = useRef(null);
  const [filters, setFilters] = useState(initialFilters);
  const [limit, setLimit] = useState(30);
  const [sort, setSort] = useState("name");
  const [detail, setDetail] = useState(null);
  const [creating, setCreating] = useState(false);
  const [status, setStatus] = useState("");
  const equipment = [...new Set(exercises.flatMap((item) => item.equipment))].sort();
  const muscles = [...new Set(exercises.map((item) => item.muscle))].sort();
  const recentIds = [...new Set(history.flatMap((entry) => entry.sets.map((set) => set.exercise)))];
  const matching = filterExercises(exercises, filters)
    .filter((item) => !excluded.includes(item.id))
    .sort((a, b) => sort === "muscle" ? a.muscle.localeCompare(b.muscle) || a.name.localeCompare(b.name) : a.name.localeCompare(b.name));
  const recent = recentIds.slice(0, 5).flatMap((id) => matching.find((item) => item.id === id) ?? []);
  const custom = matching.filter((item) => item.custom);
  const builtIn = matching.filter((item) => !item.custom && !recent.some(({ id }) => id === item.id));
  const groups = [
    ["Recently logged", recent],
    ["Custom exercises", custom.filter((item) => !recent.some(({ id }) => id === item.id))],
    ["Exercise catalog", builtIn.slice(0, limit)],
  ];

  useEffect(() => {
    const instance = dialog.current;
    instance.showModal();
    // On phones, focusing search would cover the list with the keyboard.
    if (window.matchMedia("(pointer: fine)").matches) search.current?.focus();
    return () => instance.close();
  }, []);

  function create(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const name = fields.name.trim();
    if (!name) return;
    if (exercises.some((item) => item.name.toLowerCase() === name.toLowerCase())) {
      setStatus("An exercise with this name already exists.");
      return;
    }
    const item = {
      id: "custom-" + makeId(), name, muscle: fields.muscle, equipment: [fields.equipment], unit: fields.unit,
      description: fields.description.trim(), difficulty: fields.difficulty, custom: true,
      aliases: [], secondary: [], steps: [], variations: [],
    };
    if (onCreate(item)) onAdd(item);
    else setStatus("Could not save the exercise. Check your browser storage and try again.");
  }

  function showList() {
    setDetail(null);
    setCreating(false);
    setStatus("");

  }

  return <dialog className="planner exercise-picker-dialog" ref={dialog} aria-labelledby="exercise-picker-title"
    onCancel={(event) => { event.preventDefault(); onClose(); }}>
    <header className="gymfit-dialog-header">
      <h2 id="exercise-picker-title">{creating ? "Create exercise" : mode + " exercise"}</h2>
      <button type="button" className="secondary icon-button" aria-label="Close" onClick={onClose}><CloseRounded aria-hidden="true" /></button>
    </header>
    <div className="gymfit-dialog-body">
      {detail ? <ExerciseDetail exercise={detail} onBack={showList}
        headingRef={(node) => node?.focus()}
        onOpen={(id) => setDetail(exercises.find((item) => item.id === id) ?? detail)} />
      : creating ? <form className="stack" onSubmit={create}>
        <label>Name<input name="name" required maxLength={80} /></label>
        <div className="planner-fields">
          <label>Muscle or activity<select name="muscle">{muscles.map((item) => <option key={item}>{item}</option>)}</select></label>
          <label>Equipment<select name="equipment" defaultValue="Bodyweight">{equipment.map((item) => <option key={item}>{item}</option>)}</select></label>
          <label>Track by<select name="unit"><option>Reps</option><option>Seconds</option><option>Minutes</option></select></label>
          <label>Difficulty<select name="difficulty"><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></label>
        </div>
        <label>Description or form notes<textarea name="description" maxLength={400} /></label>
        <p role="status">{status}</p>
        <div className="actions"><button>Save and {mode.toLowerCase()}</button>
          <button type="button" className="secondary" onClick={showList}>Back to results</button></div>
      </form> : <>
        <input type="search" ref={search} value={filters.query} aria-label="Search exercises" placeholder="Search by name, muscle, or gear" className="wide-search"
          onChange={(event) => { setLimit(30); setFilters({ ...filters, query: event.target.value }); }} />
        <div className="chip-row" role="group" aria-label="Muscle or activity">
          {["", ...muscles].map((name) => <button type="button" className="chip" key={name} aria-pressed={filters.muscle === name}
            onClick={() => { setLimit(30); setFilters({ ...filters, muscle: name }); }}>{name || "All"}</button>)}
        </div>
        <details className="filter-panel"><summary>Equipment and sorting{filters.equipment ? ` (${filters.equipment})` : ""}</summary>
          <div className="planner-fields">
            <label>Equipment<select value={filters.equipment} onChange={(event) => { setLimit(30); setFilters({ ...filters, equipment: event.target.value }); }}>
              <option value="">Any</option>{[machineEquipmentFilter, ...equipment].map((item) => <option key={item}>{item}</option>)}
            </select></label>
            <label>Sort by<select value={sort} onChange={(event) => { setLimit(30); setSort(event.target.value); }}>
              <option value="name">Name A–Z</option><option value="muscle">Muscle or activity</option>
            </select></label>
          </div>
        </details>
        <div className="actions"><button type="button" className="secondary" onClick={() => setCreating(true)}>Create custom exercise</button>
          {Object.values(filters).some(Boolean) && <button type="button" className="ghost" onClick={() => { setFilters(initialFilters); setLimit(30); }}>Clear filters</button>}</div>
        <p role="status" className="muted result-count">{matching.length} matching exercises</p>
        {groups.filter(([, items]) => items.length > 0).map(([label, items]) => <section key={label}>
          <h3>{label}</h3>
          <ul className="exercise-picker-results">{items.map((item) => <li key={item.id}>
            <button type="button" className="exercise-picker-info" aria-label={"Details for " + item.name} onClick={() => setDetail(item)}>
              <ExerciseThumbnail exercise={item} />
              <span><strong>{item.name}</strong><small>{item.muscle} · {item.equipment.join(", ")}</small></span>
            </button>
            <button type="button" aria-label={mode + " " + item.name} onClick={() => onAdd(item)}>{mode}</button>
          </li>)}</ul>
        </section>)}
        {limit < builtIn.length && <button type="button" className="secondary" onClick={() => setLimit((count) => count + 30)}>Show more exercises</button>}
      </>}
    </div>
  </dialog>;
}
