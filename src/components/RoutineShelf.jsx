import { useState } from "react";
import { makeId } from "../data/planner";
import { exerciseTarget } from "../data/workoutPlans";

export default function RoutineShelf({ data, update, catalog, gym, start, edit, addToPlan, share, notify, create, generate }) {
  const [folderId, setFolderId] = useState("");
  const [editingFolder, setEditingFolder] = useState(null);
  const [query, setQuery] = useState("");
  const folders = data.routineFolders;
  const folder = folders.find((item) => item.id === folderId);
  const routines = data.routines.filter((routine) =>
    (!folder || routine.folderId === folder.id) &&
    [routine.name, ...routine.exercises.map((id) => catalog[id]?.name)].join(" ").toLowerCase().includes(query.trim().toLowerCase())
  );

  function saveFolder(event) {
    event.preventDefault();
    const name = new FormData(event.currentTarget).get("name").trim();
    if (!name) return;
    if (folders.some((item) => item.id !== editingFolder.id && item.name.toLowerCase() === name.toLowerCase())) {
      notify("A folder with that name already exists.");
      return;
    }
    const item = { id: editingFolder.id || makeId(), name };
    const next = editingFolder.id ? folders.map((entry) => entry.id === item.id ? item : entry) : [...folders, item];
    if (update({ routineFolders: next })) {
      setFolderId(item.id);
      setEditingFolder(null);
      notify("Folder saved.");
    }
  }

  return <section className="routine-shelf">
    <div className="routine-shelf-heading">
      <h2>Saved routines</h2>
      <div className="actions">
        <button type="button" onClick={generate}>Generate routine</button>
        <button type="button" className="secondary" onClick={() => create(folder?.id ?? "")}>New routine</button>
      </div>
    </div>
    <div className="routine-folders" role="group" aria-label="Routine folders">
      {[{ id: "", name: "All routines" }, ...folders].map((item) =>
        <button type="button" className="secondary" key={item.id} aria-pressed={(folder?.id ?? "") === item.id} onClick={() => setFolderId(item.id)}>
          {item.name} <small>{item.id ? data.routines.filter((routine) => routine.folderId === item.id).length : data.routines.length}</small>
        </button>)}
      <button type="button" className="secondary" onClick={() => setEditingFolder({ id: "", name: "" })}>＋ New folder</button>
    </div>
    {folder && <div className="actions">
      <button type="button" className="secondary" onClick={() => setEditingFolder(folder)}>Rename folder</button>
      <button type="button" className="secondary" onClick={() => {
        if (window.confirm("Remove this folder and keep its routines in All routines?") && update({
          routineFolders: folders.filter((item) => item.id !== folder.id),
          routines: data.routines.map((item) => item.folderId === folder.id ? { ...item, folderId: "" } : item),
        })) setFolderId("");
      }}>Remove folder</button>
    </div>}
    {editingFolder && <form className="actions" key={editingFolder.id} onSubmit={saveFolder}>
      <label>Folder name<input name="name" defaultValue={editingFolder.name} maxLength={50} required /></label>
      <button>{editingFolder.id ? "Save name" : "Create folder"}</button>
      <button type="button" className="secondary" onClick={() => setEditingFolder(null)}>Cancel</button>
    </form>}
    <label className="routine-search">Search routines<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
    {!routines.length && <p>{folder ? "No matching routines in this folder." : "No matching routines. Create one or save a workout from the library."}</p>}
    <div className="routine-card-grid">
      {routines.map((routine) => {
        const total = routine.exercises.reduce((sum, id) => sum + exerciseTarget(routine, id).sets, 0);
        const names = routine.exercises.map((id) => catalog[id]?.name ?? id);
        const place = data.gyms.find((item) => item.id === (routine.gym || gym.id));
        return <article className="routine-card" key={routine.id}>
          <h3>{routine.name}</h3>
          <p>{names.length} {names.length === 1 ? "exercise" : "exercises"} · {total} {total === 1 ? "set" : "sets"}{routine.gym && place ? " · " + place.name : ""}</p>
          <ul className="routine-preview" aria-label="Exercise preview">
            {names.slice(0, 3).map((name, index) => <li key={routine.exercises[index]}>{name}</li>)}
            {names.length > 3 && <li>+{names.length - 3} more</li>}
          </ul>
          <div className="routine-card-actions">
            <button type="button" onClick={() => start(routine)} aria-label={"Start " + routine.name}>Start workout <span aria-hidden="true">↗</span></button>
            <details>
              <summary aria-label={"Options for " + routine.name}>Options</summary>
              <div className="actions">
                <button type="button" className="secondary" onClick={() => edit(routine)}>Edit</button>
                <button type="button" className="secondary" onClick={() => addToPlan(routine)}>Add to plan</button>
                {place?.visibility === "Public" && <button type="button" className="secondary" onClick={() => {
                  if (routine.exercises.some((id) => catalog[id]?.custom)) {
                    notify("Custom exercises are private to your account. Share a routine that uses the built-in catalog.");
                    return;
                  }
                  share("routine", routine, place.id).then(() => notify("Routine shared to the gym feed.")).catch((error) => notify(error.message));
                }}>Share to gym</button>}
                <button type="button" className="secondary" onClick={() => {
                  if (window.confirm("Remove this saved routine and its standalone calendar entries?")) {
                    update({ routines: data.routines.filter((item) => item.id !== routine.id), scheduled: data.scheduled.filter((item) => item.routine !== routine.id) });
                  }
                }}>Remove</button>
              </div>
              {folders.length > 0 && <label>Folder<select value={routine.folderId ?? ""} onChange={(event) =>
                update({ routines: data.routines.map((item) => item.id === routine.id ? { ...item, folderId: event.target.value } : item) })
              }>
                <option value="">No folder</option>{folders.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
              </select></label>}
            </details>
          </div>
        </article>;
      })}
    </div>
  </section>;
}
