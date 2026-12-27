import { lazy, Suspense, useEffect, useRef, useState } from "react";
import AddRounded from "@mui/icons-material/AddRounded";
import CalendarTodayOutlined from "@mui/icons-material/CalendarTodayOutlined";
import CloseRounded from "@mui/icons-material/CloseRounded";
import ChevronLeftRounded from "@mui/icons-material/ChevronLeftRounded";
import ChevronRightRounded from "@mui/icons-material/ChevronRightRounded";
import EventNoteOutlined from "@mui/icons-material/EventNoteOutlined";
import CoffeeOutlined from "@mui/icons-material/CoffeeOutlined";
import LunchDiningOutlined from "@mui/icons-material/LunchDiningOutlined";
import RamenDiningOutlined from "@mui/icons-material/RamenDiningOutlined";
import SpaOutlined from "@mui/icons-material/SpaOutlined";
import { starterFoods } from "../data/foods";
import { diaryFields, diaryTotals, macroLabels, mealPlanLimits, mealPlanMeals, mealPlanPayload, recipeMacros } from "../data/mealPlans";
import { localDay, makeId } from "../data/planner";
import "./Nutrition.css";

const BarcodeScanner = lazy(() => import("./BarcodeScanner"));
const MealPhoto = lazy(() => import("./MealPhoto"));
const photoReady = Boolean(import.meta.env.VITE_RECAPTCHA_SITE_KEY);

const mealGroups = [
  ["Breakfast", CoffeeOutlined],
  ["Lunch", LunchDiningOutlined],
  ["Dinner", RamenDiningOutlined],
  ["Snacks", SpaOutlined],
];
const mealNames = new Set(mealGroups.map(([name]) => name));
const formatAmount = (value) => value.toLocaleString(undefined, { maximumFractionDigits: 2 });
const hasValue = (value) => Number.isFinite(value) && value >= 0;
const displayDate = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });

function entriesForDay(meals, day) {
  return meals.filter((entry) => entry.day === day);
}

function findFoods(foods, query) {
  const tokens = query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return foods.filter(({ name, brand }) => {
    const label = [name, brand].join(" ").toLocaleLowerCase();
    return tokens.every((word) => label.includes(word));
  });
}

function shiftDate(day, amount) {
  const date = new Date(day + "T12:00:00");
  date.setDate(date.getDate() + amount);
  return localDay(date);
}

function recipeFood(recipe) {
  const calories = recipe.ingredients.every((item) => hasValue(item.calories))
    ? { calories: recipe.ingredients.reduce((sum, item) => sum + item.calories * (item.servings ?? 1), 0) } : {};
  return { ...calories, ...recipeMacros(recipe), name: recipe.name, serving: "1 prepared batch" };
}

function foodSubtitle(food) {
  return [food.brand === "Generic" ? "" : food.brand, food.serving].filter(Boolean).join(" · ");
}

function entrySubtitle(food) {
  const serving = food.serving;
  const quantity = hasValue(food.servings) ? food.servings : 1;
  return [food.brand === "Generic" ? "" : food.brand, serving && (quantity === 1 ? serving : `${formatAmount(quantity)} × ${serving}`)].filter(Boolean).join(" · ");
}

function DayTotals({ entries }) {
  const totals = diaryTotals(entries);
  return <section className="panel nutrition-totals" aria-label="Totals for this day">
    <dl>{diaryFields.map(([key, label, unit]) => <div key={key}><dt>{label}</dt><dd>{formatAmount(Math.round(totals[key]))} <small>{unit}</small></dd></div>)}</dl>
    {totals.unlabeled > 0 && <p>{totals.unlabeled} {totals.unlabeled === 1 ? "entry is" : "entries are"} missing some label values, so the real total is higher.</p>}
  </section>;
}

function LabelDetails({ food, title = "Nutrition label per listed serving" }) {
  const values = diaryFields.filter(([key]) => hasValue(food[key]));
  if (!values.length) return null;
  return <details className="nutrition-label-details">
    <summary>{title}</summary>
    <dl>{values.map(([key, name, unit]) => <div key={key}><dt>{name}</dt><dd>{formatAmount(food[key])} {unit}</dd></div>)}</dl>
  </details>;
}

function MealMacroFields({ plan, meal, label }) {
  return <details className="nutrition-label-details nutrition-meal-macro-fields">
    <summary>Nutrition details (optional)</summary>
    <div className="nutrition-macro-inputs">{macroLabels.map(([key, name]) => <label key={key}>
      {name} (g)
      <input name={meal + "-" + key} aria-label={label + " " + name.toLocaleLowerCase() + " (g)"}
        type="number" min="0" max={mealPlanLimits.macroGrams} step="any" defaultValue={plan.macros?.[meal]?.[key]} />
    </label>)}</div>
  </details>;
}

function EntryRow({ entry, remove }) {
  const subtitle = entrySubtitle(entry);
  return <li className="nutrition-entry">
    <div><strong>{entry.name}</strong>{subtitle && <small>{subtitle}</small>}<LabelDetails food={entry} /></div>
    <button type="button" className="ghost" aria-label={`Remove ${entry.name} from food diary`} onClick={() => remove(entry.id)}>Remove</button>
  </li>;
}

function FoodLabelForm({ onAdd, quick = false }) {
  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const name = fields.get("name").trim();
    if (!name) return;
    const brand = fields.get("brand").trim();
    const serving = fields.get("serving").trim();
    const food = { name, ...(brand ? { brand } : {}), ...(serving ? { serving } : {}) };
    for (const [key] of diaryFields) {
      const value = fields.get(key);
      if (typeof value === "string" && value !== "" && hasValue(Number(value))) food[key] = Number(value);
    }
    if (onAdd(food, fields.has("keep"))) form.reset();
  }

  return <form className="stack nutrition-food-form" onSubmit={submit}>
    <div className="planner-fields">
      <label>Food name<input name="name" required maxLength={80} placeholder="E.g. yogurt with berries" /></label>
      <label>Brand (optional)<input name="brand" maxLength={80} /></label>
      <label>Serving description (optional)<input name="serving" maxLength={80} placeholder="E.g. one bowl" /></label>
    </div>
    <details className="nutrition-label-details">
      <summary>Add calories and macros per serving</summary>
      <div className="planner-fields">{diaryFields.map(([key, label, unit]) => <label key={key}>
        {label} ({unit})<input name={key} type="number" inputMode="decimal" min="0" max="10000" step="any" />
      </label>)}</div>
    </details>
    {quick && <label className="check"><input name="keep" type="checkbox" />Save to My foods for next time</label>}
    <button>{quick ? "Add to diary" : "Save food"}</button>
  </form>;
}

function DiaryPicker({ uid, meal, foods, recipes, onLog, onLogMany, onClose }) {
  const dialog = useRef(null);
  const [source, setSource] = useState("Foods");
  const [query, setQuery] = useState("");

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  const matches = findFoods(source === "Recipes" ? recipes : foods, query);
  const choices = matches.slice(0, 50);

  function logChoice(event) {
    event.preventDefault();
    const { choice, servings } = Object.fromEntries(new FormData(event.currentTarget));
    const chosen = choices.find(({ id }) => id === choice);
    const portion = Number(servings);
    if (!chosen || !Number.isFinite(portion) || portion <= 0 || portion > 100) return;
    onLog(source === "Recipes" ? recipeFood(chosen) : chosen, portion, false);
  }

  return <dialog ref={dialog} className="planner exercise-picker-dialog nutrition-dialog" aria-labelledby="nutrition-dialog-title"
    onCancel={(event) => { event.preventDefault(); onClose(); }}>
    <header className="gymfit-dialog-header">
      <h2 id="nutrition-dialog-title">Add to {meal.toLowerCase()}</h2>
      <button type="button" className="secondary icon-button" aria-label="Close" onClick={onClose}><CloseRounded aria-hidden="true" /></button>
    </header>
    <div className="gymfit-dialog-body">
      <div className="nutrition-tabs is-four" role="group" aria-label="Food sources">
        {["Foods", "Recipes", "Quick entry", "Scan", ...(photoReady ? ["Photo"] : [])].map((option) => <button key={option} type="button"
          className="secondary" aria-pressed={source === option} onClick={() => { setQuery(""); setSource(option); }}>{option}</button>)}
      </div>
      {source === "Photo" ? <Suspense fallback={<p role="status">Opening…</p>}><MealPhoto uid={uid} onLog={onLogMany} /></Suspense>
        : source === "Scan" ? <Suspense fallback={<p role="status">Opening the scanner…</p>}>
        <BarcodeScanner foods={foods} onLog={onLog} onManual={() => setSource("Quick entry")} /></Suspense>
        : source === "Quick entry" ? <FoodLabelForm quick onAdd={(food, keep) => onLog(food, 1, keep)} /> : <>
        <label>Search {source.toLowerCase()}<input type="search" value={query} onChange={(event) => setQuery(event.target.value)}
          placeholder={source === "Foods" ? "Food name or brand" : "Recipe name"} /></label>
        {choices.length ? <form className="stack nutrition-food-form" onSubmit={logChoice}>
          <label>{source === "Foods" ? "Food" : "Recipe"}<select key={source + query} name="choice" required>
            {choices.map((food) => <option key={food.id} value={food.id}>{[food.name, foodSubtitle(food)].filter(Boolean).join(" · ")}</option>)}
          </select></label>
          {choices.length < matches.length && <small>Showing {choices.length} results. Refine your search to find more.</small>}
          <label>Number of servings<input name="servings" type="number" min="0.01" max="100" step="any" defaultValue="1" required /></label>
          <button>Add to diary</button>
        </form> : <p role="status">{source === "Recipes" && !recipes.length ? "Save a recipe first, or use Quick entry." : "No matching entries. Try another name or use Quick entry."}</p>}
      </>}
    </div>
  </dialog>;
}

function MealPlans({ plans, update, setStatus, shareToCommunity }) {
  const [draft, setDraft] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [query, setQuery] = useState("");
  const editor = useRef(null);
  const matches = plans.filter((plan) => [plan.name, plan.description, ...mealPlanMeals.map(([key]) => plan[key])]
    .join(" ").toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));

  function edit(plan) {
    setDraft(plan);
    setStatus("");
    requestAnimationFrame(() => editor.current?.focus());
  }

  function save(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const macros = Object.fromEntries(mealPlanMeals.map(([meal]) => [meal,
      Object.fromEntries(macroLabels.flatMap(([key]) => {
        const value = fields[meal + "-" + key];
        return value === "" ? [] : [[key, Number(value)]];
      })),
    ]));
    let payload;
    try {
      payload = mealPlanPayload({ ...fields, macros });
    } catch (error) {
      setStatus(error.message);
      return;
    }
    const item = { ...draft, ...payload, id: draft.id ?? makeId() };
    if (!payload.macros) delete item.macros;
    const next = draft.id ? plans.map((plan) => plan.id === draft.id ? item : plan) : [item, ...plans];
    if (!update({ mealPlans: next })) {
      setStatus("Couldn’t save the meal plan. Try again.");
      return;
    }
    setQuery("");
    setDraft(null);
    setStatus(item.name + " saved to Meal plans.");
  }

  function remove(plan) {
    if (!update({ mealPlans: plans.filter((item) => item.id !== plan.id) })) {
      setStatus("Couldn’t remove the meal plan. Try again.");
      return;
    }
    if (draft?.id === plan.id) setDraft(null);
    setRemoving(null);
    setStatus(plan.name + " removed.");
  }

  return <div className="nutrition-plans">
    <section className="panel">
      <header className="nutrition-plans-header">
        <div>
          <h2>Saved meal plans</h2>
          <p>Keep a day of meal ideas together and share a copy with a gym community.</p>
        </div>
        <button type="button" onClick={() => edit({})}><AddRounded aria-hidden="true" />New meal plan</button>
      </header>
      {plans.length > 0 && <label>Search meal plans<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></label>}
      {!plans.length && <div className="nutrition-plans-empty">
        <EventNoteOutlined aria-hidden="true" /><p>Create a meal plan or save one from Communities.</p>
      </div>}
      {plans.length > 0 && !matches.length && <p>No matching meal plans.</p>}
      {matches.map((plan) => <article className="nutrition-plan-preview" key={plan.id}>
        <h3>{plan.name}</h3>
        {plan.description && <p>{plan.description}</p>}
        <dl className="nutrition-plan-meals">
          {mealPlanMeals.filter(([key]) => plan[key]).map(([key, label]) => <div key={key}>
            <dt>{label}</dt><dd>{plan[key]}</dd>
            {plan.macros?.[key] && <dd><LabelDetails food={plan.macros[key]} title="Meal nutrition details" /></dd>}
          </div>)}
        </dl>
        <div className="actions">
          <button type="button" onClick={() => shareToCommunity("mealPlan", plan.id)}>Share to a community</button>
          <button type="button" className="secondary" onClick={() => edit(plan)}
            aria-label={"Edit " + plan.name}>Edit</button>
          <button type="button" className="secondary" onClick={() => setRemoving(plan.id)}
            aria-label={"Remove " + plan.name}>Remove</button>
        </div>
        {removing === plan.id && <div className="actions nutrition-plan-confirm">
          <span>Remove this saved meal plan?</span>
          <button type="button" onClick={() => remove(plan)}>Remove meal plan</button>
          <button type="button" className="secondary" onClick={() => setRemoving(null)}>Keep meal plan</button>
        </div>}
      </article>)}
    </section>

    {draft && <section className="panel nutrition-plan-editor">
      <h2>{draft.id ? "Edit meal plan" : "New meal plan"}</h2>
      <form key={draft.id ?? "new"} className="stack" onSubmit={save}>
        <label>Plan name<input ref={editor} name="name" required maxLength={mealPlanLimits.name} defaultValue={draft.name}
          placeholder="E.g. Easy weekday meals" /></label>
        <label>Description (optional)<textarea name="description" rows={2} maxLength={mealPlanLimits.description}
          defaultValue={draft.description} /></label>
        <div className="nutrition-plan-fields">
          {mealPlanMeals.map(([key, label]) => <div className="nutrition-plan-meal-editor" key={key}>
            <label>{label}<textarea name={key} rows={2} maxLength={mealPlanLimits.meal}
              defaultValue={draft[key]} placeholder="Add a meal idea" /></label>
            <MealMacroFields plan={draft} meal={key} label={label} />
          </div>)}
        </div>
        <p>Add at least one meal idea. Add label amounts you want to include with that meal.</p>
        <div className="actions">
          <button>Save meal plan</button>
          <button type="button" className="secondary" onClick={() => { setStatus(""); setDraft(null); }}>Cancel</button>
        </div>
      </form>
    </section>}
  </div>;
}

export default function Nutrition({ uid, data, update, today, shareToCommunity }) {
  const [day, setDay] = useState(today);
  const [view, setView] = useState("Diary");
  const [meal, setMeal] = useState(null);
  const [foodQuery, setFoodQuery] = useState("");
  const [ingredients, setIngredients] = useState([]);
  const [status, setStatus] = useState("");
  const foods = [...data.foods, ...starterFoods];
  const dayEntries = entriesForDay(data.meals, day);
  const matchingFoods = view === "My foods" ? findFoods(foods, foodQuery) : [];
  const other = dayEntries.filter((entry) => !mealNames.has(entry.meal));

  function saveFood(food) {
    const next = { ...food, id: makeId() };
    if (!update({ foods: [next, ...data.foods] })) return false;
    setFoodQuery(next.name);
    setStatus(next.name + " saved to My foods.");
    return true;
  }

  function log(food, servings, keep) {
    const entry = { ...food, id: makeId(), day, meal, servings };
    const patch = { meals: [entry, ...data.meals] };
    if (keep) patch.foods = [{ ...food, id: makeId() }, ...data.foods];
    if (!update(patch)) return false;
    setStatus(`${entry.name} added to ${meal.toLowerCase()}.`);
    setMeal(null);
    return true;
  }

  function logMany(items) {
    if (!update({ meals: [...items.map((food) => ({ ...food, id: makeId(), day, meal, servings: 1 })), ...data.meals] })) return;
    setStatus(`${items.length === 1 ? items[0].name : items.length + " foods"} added to ${meal.toLowerCase()}.`);
    setMeal(null);
  }

  function removeEntry(id) {
    if (update({ meals: data.meals.filter((entry) => entry.id !== id) })) setStatus("Entry removed.");
  }

  function addIngredient(event) {
    event.preventDefault();
    const { food, servings } = Object.fromEntries(new FormData(event.currentTarget));
    const chosen = foods.find(({ id }) => id === food);
    const portion = Number(servings);
    if (!chosen || !Number.isFinite(portion) || portion <= 0 || portion > 100 || ingredients.length >= 50) return;
    setIngredients((current) => [...current, { ...chosen, id: makeId(), servings: portion }]);
  }

  function saveRecipe(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const name = fields.get("name").trim();
    if (!name || !ingredients.length) return;
    const recipe = { id: makeId(), name, directions: fields.get("directions").trim(), ingredients };
    if (!update({ recipes: [recipe, ...data.recipes] })) return;
    setIngredients([]);
    form.reset();
    setStatus(name + " saved to Recipes.");
  }

  return <main className="nutrition-page">
    <h1>Food diary</h1>
    <nav className="tab-row" aria-label="Food diary sections">
      {["Diary", "My foods", "Recipes", "Meal plans"].map((option) => <button type="button" aria-pressed={option === view}
        key={option} onClick={() => { setView(option); setStatus(""); }}>{option}</button>)}
    </nav>
    <p role="status" className="nutrition-status">{status}</p>

    {view === "Diary" && <>
      <section className="panel nutrition-datebar" aria-label="Diary date">
        <button type="button" className="ghost icon-button" aria-label="Previous day" onClick={() => setDay(shiftDate(day, -1))}><ChevronLeftRounded aria-hidden="true" /></button>
        <label className="nutrition-date"><CalendarTodayOutlined aria-hidden="true" /><strong>{day === today ? "Today" : displayDate.format(new Date(day + "T12:00:00"))}</strong>
          <input type="date" value={day} aria-label="Choose date" onClick={(event) => event.currentTarget.showPicker?.()} onChange={(event) => { if (event.target.value) setDay(event.target.value); }} /></label>
        <button type="button" className="ghost icon-button" aria-label="Next day" onClick={() => setDay(shiftDate(day, 1))}><ChevronRightRounded aria-hidden="true" /></button>
        {day !== today && <button type="button" className="secondary nutrition-today" onClick={() => setDay(today)}>Back to today</button>}
      </section>
      <DayTotals entries={dayEntries} />

      <div className="nutrition-meal-grid">
        {mealGroups.map(([name, Icon]) => {
          const entries = dayEntries.filter(({ meal }) => meal === name);
          return <section className="panel nutrition-meal" key={name} aria-label={name}>
            <div className="nutrition-meal-heading"><Icon aria-hidden="true" /><h2>{name}</h2></div>
            {entries.length ? <ul>{entries.map((entry) => <EntryRow key={entry.id} entry={entry} remove={removeEntry} />)}</ul> : <p>No foods logged.</p>}
            <button type="button" className="secondary nutrition-add-meal" onClick={() => { setStatus(""); setMeal(name); }}
              aria-label={`Add food to ${name.toLowerCase()}`}><AddRounded aria-hidden="true" />Add food</button>
          </section>;
        })}
        {other.length > 0 && <section className="panel nutrition-meal" aria-labelledby="nutrition-other-heading">
          <h2 id="nutrition-other-heading">Other entries</h2>
          <ul>{other.map((entry) => <EntryRow key={entry.id} entry={entry} remove={removeEntry} />)}</ul>
        </section>}
      </div>
    </>}

    {view === "My foods" && <div className="planner-grid">
      <section className="panel"><h2>Saved and starter foods</h2>
        <label>Search by name or brand<input type="search" value={foodQuery} onChange={(event) => setFoodQuery(event.target.value)} /></label>
        <ul className="nutrition-food-list">{matchingFoods.map((food) => <li key={food.id}>
          <strong>{food.name}</strong><small>{foodSubtitle(food)}</small><LabelDetails food={food} />
        </li>)}</ul>
        {!matchingFoods.length && <p>No matching foods.</p>}
        <p>Starter values are examples. Check the package when adding a food label.</p>
      </section>
      <section className="panel"><h2>Add a food label</h2><FoodLabelForm onAdd={saveFood} /></section>
    </div>}

    {view === "Recipes" && <div className="planner-grid">
      <section className="panel"><h2>Saved recipes</h2>
        {!data.recipes.length && <p>Save a recipe to add it to any meal.</p>}
        {data.recipes.map((recipe) => <article className="routine" key={recipe.id}>
          <h3>{recipe.name}</h3><p>{recipe.ingredients.map((item) => `${item.servings ?? 1} × ${item.name}`).join(" · ")}</p>
          {recipe.directions && <p>{recipe.directions}</p>}
          <LabelDetails food={recipeMacros(recipe)} title="Known nutrition for the whole recipe" />
          <div className="actions">
            <button type="button" className="secondary" onClick={() => shareToCommunity("recipe", recipe.id)}>Share to a community</button>
            <button type="button" className="secondary" onClick={() => {
              if (update({ recipes: data.recipes.filter((item) => item.id !== recipe.id) })) setStatus("Recipe removed.");
            }}>Remove recipe</button>
          </div>
        </article>)}
      </section>
      <section className="panel"><h2>Build a recipe</h2>
        <form className="stack" onSubmit={addIngredient}>
          <label>Ingredient<select name="food" required>{foods.map((food) => <option key={food.id} value={food.id}>
            {[food.name, foodSubtitle(food)].filter(Boolean).join(" · ")}
          </option>)}</select></label>
          <label>Number of servings<input name="servings" type="number" min="0.01" max="100" step="any" defaultValue="1" required /></label>
          <button className="secondary" disabled={ingredients.length >= 50}>Add ingredient</button>
        </form>
        <form className="stack nutrition-recipe-form" onSubmit={saveRecipe}>
          {ingredients.map((item) => <div className="planner-row" key={item.id}>
            {item.servings} × {item.name}<button type="button" className="secondary" aria-label={`Remove ${item.name} ingredient`}
              onClick={() => setIngredients(ingredients.filter((entry) => entry.id !== item.id))}>Remove</button>
          </div>)}
          <label>Recipe name<input name="name" required maxLength={100} /></label>
          <label>Directions (optional)<textarea name="directions" maxLength={1500} /></label>
          <button disabled={!ingredients.length}>Save recipe</button>
        </form>
      </section>
    </div>}

    {view === "Meal plans" && <MealPlans plans={data.mealPlans ?? []} update={update} setStatus={setStatus} shareToCommunity={shareToCommunity} />}

    {meal && <DiaryPicker uid={uid} onLogMany={logMany} meal={meal} foods={foods} recipes={data.recipes} onLog={log} onClose={() => setMeal(null)} />}
  </main>;
}
