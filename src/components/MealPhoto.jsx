import { useEffect, useRef, useState } from "react";
import CloseRounded from "@mui/icons-material/CloseRounded";
import { mealPhotoProblem, readMealPhoto } from "../data/aiCoach";
import { communityImageUrl, prepareCommunityImage, supportedImages } from "../data/communityImages";
import { diaryFood } from "../data/mealPhoto";
import { diaryFields } from "../data/mealPlans";
import { makeId } from "../data/planner";

const consentKey = (uid) => "gymfit-ai-meals-ok-" + uid;

function hasAgreed(uid) {
  try { return localStorage.getItem(consentKey(uid)) === "yes"; } catch { return false; }
}

export default function MealPhoto({ uid, onLog }) {
  const [agreed, setAgreed] = useState(() => hasAgreed(uid));

  function agree(event) {
    event.preventDefault();
    try { localStorage.setItem(consentKey(uid), "yes"); } catch { /* Ask again next time. */ }
    setAgreed(true);
  }

  if (agreed) return <Estimator onLog={onLog} />;
  return <form className="stack" onSubmit={agree}>
    <p>Take a photo of your meal and Google Gemini estimates the calories and macros. You check them before anything is saved.</p>
    <p>The photo and any note you add are sent to Google. This app uses Gemini’s free version, so Google may use them to improve its products, and people may review them. Keep faces, documents, and anything private out of the photo.</p>
    <label className="check"><input type="checkbox" required />I’m 18 or older, and I’m not in the EEA, Switzerland, or the UK.</label>
    <button>Agree and continue</button>
  </form>;
}

function Estimator({ onLog }) {
  const [photo, setPhoto] = useState(null);
  const [note, setNote] = useState("");
  const [foods, setFoods] = useState(null);
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState("");
  const open = useRef(true);

  useEffect(() => {
    open.current = true;
    return () => { open.current = false; };
  }, []);

  async function choose(event) {
    const [file] = event.target.files;
    event.target.value = "";
    if (!file) return;
    setProblem("");
    setFoods(null);
    try {
      // Makes the photo smaller and drops hidden details such as where it was taken.
      setPhoto(await prepareCommunityImage(file));
    } catch (error) {
      setProblem(error.message);
    }
  }

  async function estimate() {
    setWorking(true);
    setProblem("");
    try {
      const found = await readMealPhoto(photo, note.trim());
      if (!open.current) return;
      if (found.length) setFoods(found.map((food) => ({ ...food, id: makeId() })));
      else setProblem("No food was found in that photo. Try a closer, brighter one.");
    } catch (error) {
      if (open.current) setProblem(mealPhotoProblem(error));
    }
    if (open.current) setWorking(false);
  }

  function change(id, patch) {
    setFoods(foods.map((food) => food.id === id ? { ...food, ...patch } : food));
  }

  function add(event) {
    event.preventDefault();
    onLog(foods.map(diaryFood));
  }

  const picker = <label className="camera-photo">{photo ? "Use a different photo" : "Take or choose a photo"}
    <input type="file" accept={supportedImages.join(",")} disabled={working} onChange={choose} /></label>;
  const preview = photo && <img className="meal-photo" src={communityImageUrl(photo)} alt="Your meal" />;

  if (foods) return <form className="stack" onSubmit={add}>
    {preview}
    <p>This is a rough guess. Portions, oil, and sauces are hard to see, so fix anything that looks off.</p>
    <ul className="meal-foods">{foods.map((food) => <li key={food.id}>
      <div><label>Food<input value={food.name} required maxLength={80} onChange={(event) => change(food.id, { name: event.target.value })} /></label>
        <label>Portion<input value={food.portion} maxLength={50} onChange={(event) => change(food.id, { portion: event.target.value })} /></label>
        <button type="button" className="ghost icon-button" aria-label={"Remove " + food.name} onClick={() => setFoods(foods.filter((item) => item !== food))}><CloseRounded aria-hidden="true" /></button></div>
      <div className="meal-values">{diaryFields.map(([key, label, unit]) => <label key={key}>{unit === "kcal" ? label : `${label} (${unit})`}
        <input type="number" inputMode="decimal" min="0" max="10000" step="any" value={food[key] ?? ""} aria-label={`${food.name} ${label} (${unit})`}
          onFocus={(event) => event.target.select()} onChange={(event) => change(food.id, { [key]: event.target.value })} /></label>)}</div>
    </li>)}</ul>
    <p className="meal-total" role="status">Total: {Math.round(foods.reduce((sum, food) => sum + (Number(food.calories) || 0), 0)).toLocaleString()} kcal</p>
    <div className="actions"><button disabled={!foods.length}>Add {foods.length === 1 ? "1 food" : foods.length + " foods"} to diary</button>
      <button type="button" className="secondary" onClick={() => { setFoods(null); setPhoto(null); setNote(""); }}>Start over</button></div>
  </form>;

  return <div className="stack">
    {preview}
    {picker}
    {photo && <label>Add a note (optional)<input value={note} maxLength={200} placeholder="E.g. cooked in butter, large plate" onChange={(event) => setNote(event.target.value)} /></label>}
    {problem && <p role="alert">{problem}</p>}
    {photo && <button type="button" disabled={working} onClick={estimate}>{working ? "Estimating…" : "Estimate this meal"}</button>}
    <p className="muted">Estimates come from Google Gemini and can be wrong. Use the package label when you have one.</p>
  </div>;
}
