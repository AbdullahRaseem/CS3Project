import { useState } from "react";
import CreateNewFolderOutlined from "@mui/icons-material/CreateNewFolderOutlined";
import MoreHorizRounded from "@mui/icons-material/MoreHorizRounded";
import PlayArrowRounded from "@mui/icons-material/PlayArrowRounded";
import { makeId } from "../data/planner";
import { exerciseTarget, workoutMetadata } from "../data/workoutPlans";
import { ExerciseStack } from "./ExerciseVisual";
import RoutineSheet from "./RoutineSheet";
import Sheet from "./Sheet";

export default function RoutineShelf({ data, update, catalog, gym, start, edit, addToPlan, openPeople, postToActivity, postToGym, notify, browse }) {
  const [folderId, setFolderId] = useState("");
  const [editingFolder, setEditingFolder] = useState(null);
  const [query, setQuery] = useState("");
  const [previewId, setPreviewId] = useState("");
  const [optionsId, setOptionsId] = useState("");
  const folders = data.routineFolders;
  const folder = folders.find((item) => item.id === folderId);
  const preview = data.routines.find((item) => item.id === previewId);
  const options = data.routines.find((item) => item.id === optionsId);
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

  function act(action) {
    setOptionsId("");
    action();
  }

  return <section className="routine-shelf">
    <div className="routine-shelf-heading"><h2>My routines</h2></div>
    {data.routines.length > 0 && <>
      <div className="chip-row" role="group" aria-label="Routine folders">
        {[{ id: "", name: "All" }, ...folders].map((item) =>
          <button type="button" className="chip" key={item.id} aria-pressed={(folder?.id ?? "") === item.id} onClick={() => setFolderId(item.id)}>
            {item.name} <small>{item.id ? data.routines.filter((routine) => routine.folderId === item.id).length : data.routines.length}</small>
          </button>)}
        <button type="button" className="chip" onClick={() => setEditingFolder({ id: "", name: "" })}><CreateNewFolderOutlined aria-hidden="true" />New folder</button>
      </div>
      {folder && <div className="actions">
        <button type="button" className="secondary" onClick={() => setEditingFolder(folder)}>Rename folder</button>
        <button type="button" className="secondary" onClick={() => {
          if (window.confirm("Remove this folder and keep its routines?") && update({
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
      {data.routines.length > 5 && <label className="routine-search">Search routines<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></label>}
      {!routines.length && <p className="muted">{query ? "No routine matches that search." : "This folder is empty. Move a routine here from its options."}</p>}
    </>}
    {!data.routines.length && <div className="panel empty-state">
      <h3>No routines yet</h3>
      <p>Save a preset to get going, or build your own.</p>
      <button type="button" onClick={browse}>Browse presets</button>
    </div>}
    <div className="routine-card-grid">
      {routines.map((routine) => {
        const total = routine.exercises.reduce((sum, id) => sum + exerciseTarget(routine, id).sets, 0);
        const place = data.gyms.find((item) => item.id === routine.gym);
        return <article className="routine-card" key={routine.id}>
          <button type="button" className="routine-card-open" onClick={() => setPreviewId(routine.id)} aria-label={"Preview " + routine.name}>
            <ExerciseStack ids={routine.exercises} catalog={catalog} />
            <strong>{routine.name}</strong>
            <span>{routine.exercises.length} {routine.exercises.length === 1 ? "exercise" : "exercises"} · {total} sets · ~{workoutMetadata(routine).minutes} min</span>
            {place && <span>{place.name}</span>}
          </button>
          <div className="routine-card-actions">
            <button type="button" className="with-icon" onClick={() => start(routine)} aria-label={"Start " + routine.name}><PlayArrowRounded aria-hidden="true" />Start</button>
            <button type="button" className="secondary icon-button" onClick={() => setOptionsId(routine.id)} aria-label={"Options for " + routine.name}><MoreHorizRounded aria-hidden="true" /></button>
          </div>
        </article>;
      })}
    </div>

    {preview && <RoutineSheet routine={preview} catalog={catalog} onClose={() => setPreviewId("")}
      detail={"At " + (data.gyms.find((item) => item.id === (preview.gym || gym.id))?.name ?? "any gym")}
      footer={<><button type="button" onClick={() => { setPreviewId(""); start(preview); }}>Start workout</button>
        <button type="button" className="secondary" onClick={() => { setPreviewId(""); edit(preview); }}>Edit</button></>} />}

    {options && <Sheet title={options.name} onClose={() => setOptionsId("")}>
      <div className="menu-list">
        <button type="button" onClick={() => act(() => edit(options))}>Edit routine</button>
        <button type="button" onClick={() => act(() => addToPlan(options))}>Add to a training plan</button>
        <button type="button" onClick={() => act(() => openPeople(null, options.id))}>Send to a friend</button>
        <button type="button" onClick={() => act(() => postToActivity(options))}>Post to friends</button>
        <button type="button" onClick={() => act(() => postToGym(options))}>Post to a gym community</button>
        {folders.length > 0 && <label>Folder<select value={options.folderId ?? ""} onChange={(event) =>
          update({ routines: data.routines.map((item) => item.id === options.id ? { ...item, folderId: event.target.value } : item) })}>
          <option value="">No folder</option>{folders.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
        </select></label>}
        <button type="button" className="is-danger" onClick={() => {
          if (window.confirm("Delete this routine and its calendar entries?")) act(() =>
            update({ routines: data.routines.filter((item) => item.id !== options.id), scheduled: data.scheduled.filter((item) => item.routine !== options.id) }));
        }}>Delete routine</button>
      </div>
    </Sheet>}
  </section>;
}
