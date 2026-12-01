import { useState } from "react";
import { macroFields, starterFoods, sumMacros } from "../data/foods";
import { localDay, makeId } from "../data/planner";

const labels = { calories: "Calories", protein: "Protein (g)", carbs: "Carbs (g)", fat: "Fat (g)" };

export default function Nutrition({ data, update, today, gym, share }) {
  const [day, setDay] = useState(today);
  const [query, setQuery] = useState("");
  const [ingredients, setIngredients] = useState([]);
  const [shareStatus, setShareStatus] = useState("");
  const [goalStatus, setGoalStatus] = useState("");
  const foods = [...data.foods, ...starterFoods];
  const matching = foods.filter((food) => (food.brand + " " + food.name).toLowerCase().includes(query.trim().toLowerCase()));
  const meals = data.meals.filter((item) => item.day === day);
  const totals = sumMacros(meals);
  const target = data.preferences.calories;
  const number = (value) => value.toLocaleString(undefined, { maximumFractionDigits: 1 });

  function addFood(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    if (!fields.name.trim() || !fields.brand.trim() || !fields.serving.trim()) return;
    const food = { ...fields, id: makeId(), ...Object.fromEntries(macroFields.map((key) => [key, Number(fields[key])])) };
    if (!update({ foods: [food, ...data.foods] })) return;
    form.reset();
    setQuery(food.name);
  }

  function choose(event) {
    event.preventDefault();
    const { food, servings, action } = Object.fromEntries(new FormData(event.currentTarget, event.nativeEvent.submitter));
    const match = foods.find((item) => item.id === food);
    if (!match) return;
    const entry = { ...match, id: makeId(), servings: Number(servings) };
    if (action === "recipe") setIngredients([...ingredients, entry]);
    else update({ meals: [{ ...entry, day }, ...data.meals] });
  }

  function saveRecipe(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const { name, directions } = Object.fromEntries(new FormData(form));
    if (!name.trim() || !ingredients.length) return;
    if (!update({ recipes: [{ id: makeId(), name: name.trim(), directions: directions.trim(), ingredients }, ...data.recipes] })) return;
    setIngredients([]);
    form.reset();
  }

  return <main><h1>Nutrition</h1>
    <section className="panel"><div className="planner-fields">
      <label>Food log date<input type="date" value={day} onChange={(e) => setDay(e.target.value || localDay())} /></label>
      <form className="nutrition-goal" onSubmit={(event) => {
        event.preventDefault();
        const calories = Number(new FormData(event.currentTarget).get("calories"));
        if (calories < 1 || calories > 15000) return;
        if (!update({ preferences: { ...data.preferences, calories } })) return;
        setGoalStatus("Calorie goal saved.");
      }}>
        <label>Daily calorie goal<input key={target} name="calories" type="number" min="1" max="15000" required defaultValue={target} onChange={() => setGoalStatus("")} /></label>
        <button className="secondary">Save goal</button>
        <span role="status">{goalStatus}</span>
      </form>
    </div>
    <div className="planner-stats macro-stats">{macroFields.map((key) => <article key={key}><span>{labels[key]}</span><strong>{number(totals[key])}{key === "calories" && <small> / {target}</small>}</strong></article>)}</div>
    <div className="nutrition-budget">
      <meter min={0} max={target} value={Math.min(totals.calories, target)} aria-label="Calories logged toward daily goal" />
      <span>{totals.calories <= target ? `${number(target - totals.calories)} kcal remaining` : `${number(totals.calories - target)} kcal above goal`}</span>
    </div>
    {meals.length ? meals.map((item) => <div className="planner-row" key={item.id}>
      <div><strong>{item.name}</strong><br /><small>{item.servings} × {item.serving} · {number(item.calories * item.servings)} kcal</small><br />
      <small>{number(item.protein * item.servings)} g protein · {number(item.carbs * item.servings)} g carbs · {number(item.fat * item.servings)} g fat</small></div>
      <button className="secondary" onClick={() => update({ meals: data.meals.filter((entry) => entry.id !== item.id) })}>Remove</button>
    </div>) : <p>No foods logged for this date.</p>}
    </section>
    <div className="planner-grid">
      <section className="panel"><h2>Food database</h2><p>Starter entries are sample values. Use your package label when adding your own foods.</p>
        <label>Search by brand or food<input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Try oats or yogurt" /></label>
        {matching.length ? <form className="stack" onSubmit={choose}>
          <label>Food<select key={query} name="food">{matching.map((item) => <option value={item.id} key={item.id}>{item.brand} · {item.name} · {item.serving} · {item.calories} kcal</option>)}</select></label>
          <label>Servings<input name="servings" type="number" min="0.01" max="100" step="any" defaultValue="1" required /></label>
          <div className="actions"><button name="action" value="log">Log food</button><button className="secondary" name="action" value="recipe">Add to recipe</button></div>
        </form> : <p>No matching foods. Add a label below.</p>}
      </section>
      <form className="panel" onSubmit={addFood}><h2>Add a food label</h2>
        <div className="planner-fields">{[["brand", "Brand"], ["name", "Food name"], ["serving", "Serving size"]].map(([field, label]) => <label key={field}>{label}<input name={field} required maxLength={80} /></label>)}
          {macroFields.map((field) => <label key={field}>{labels[field]}<input name={field} type="number" required min="0" max="10000" step="any" /></label>)}</div>
        <button>Save food</button>
      </form>
    </div>
    <section className="panel"><h2>Recipes</h2><p role="status">{shareStatus}</p><p>Add ingredients from the food database, then save the recipe here.</p>
      <form className="stack" onSubmit={saveRecipe}>
        {ingredients.map((item) => <div className="planner-row" key={item.id}>{item.servings} × {item.name}<button type="button" className="secondary" onClick={() => setIngredients(ingredients.filter((entry) => entry.id !== item.id))}>Remove</button></div>)}
        {ingredients.length > 0 && <><label>Recipe name<input name="name" required maxLength={100} /></label><label>Directions<textarea name="directions" maxLength={1500} /></label><button>Save recipe</button></>}
      </form>
      {data.recipes.map((item) => {
        const macros = sumMacros(item.ingredients);
        return <article className="routine" key={item.id}><h3>{item.name}</h3>
          <p>{item.ingredients.map((ingredient) => `${ingredient.servings} × ${ingredient.name}`).join(" · ")}</p>
          <p>{number(macros.calories)} kcal · {number(macros.protein)} g protein · {number(macros.carbs)} g carbs · {number(macros.fat)} g fat</p>
          {item.directions && <p>{item.directions}</p>}
          <div className="actions">
            <button onClick={() => update({ meals: [{ ...macros, name: item.name, day, servings: 1, serving: "full recipe", id: makeId() }, ...data.meals] })}>Log recipe</button>
            {gym.visibility === "Public" && <button className="secondary" onClick={() => share("recipe", item)
              .then(() => setShareStatus("Recipe shared to the gym feed.")).catch((error) => setShareStatus(error.message))}>Share to {gym.name}</button>}
            <button className="secondary" onClick={() => update({ recipes: data.recipes.filter((recipe) => recipe.id !== item.id) })}>Remove</button>
          </div>
        </article>;
      })}
    </section>
  </main>;
}
