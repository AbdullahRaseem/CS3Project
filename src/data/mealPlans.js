export const mealPlanMeals = [
  ["breakfast", "Breakfast"],
  ["lunch", "Lunch"],
  ["dinner", "Dinner"],
  ["snacks", "Snacks"],
];

export const mealPlanLimits = { name: 80, description: 240, meal: 160, macroGrams: 1000 };
export const macroLabels = [["protein", "Protein"], ["carbs", "Carbohydrate"], ["fat", "Fat"]];

const hasGrams = (value) => Number.isFinite(value) && value >= 0;

function sumKnownMacros(parts) {
  if (!parts.length) return {};
  return Object.fromEntries(macroLabels.flatMap(([key]) => {
    if (!parts.every((part) => hasGrams(part?.[key]))) return [];
    const sum = parts.reduce((total, part) => total + part[key], 0);
    return Number.isFinite(sum) ? [[key, sum]] : [];
  }));
}

export function mealPlanMacros(plan) {
  const meals = mealPlanMeals.filter(([key]) => typeof plan?.[key] === "string" && plan[key].trim());
  return sumKnownMacros(meals.map(([key]) => plan.macros?.[key]));
}

export function recipeMacros(recipe) {
  const ingredients = Array.isArray(recipe?.ingredients) ? recipe.ingredients : [];
  const portions = ingredients.map((item) => {
    const servings = item?.servings ?? 1;
    if (!Number.isFinite(servings) || servings <= 0) return {};
    return Object.fromEntries(macroLabels.flatMap(([key]) => hasGrams(item?.[key]) ? [[key, item[key] * servings]] : []));
  });
  return sumKnownMacros(portions);
}

export function mealPlanPayload(plan) {
  const fields = [["name", "Plan name", mealPlanLimits.name], ["description", "Description", mealPlanLimits.description],
    ...mealPlanMeals.map(([key, label]) => [key, label, mealPlanLimits.meal])];
  const payload = Object.fromEntries(fields.map(([key, label, limit]) => {
    const value = plan?.[key];
    if (typeof value !== "string") throw new Error(label + " must be text.");
    const trimmed = value.trim();
    if (trimmed.length > limit) throw new Error(`${label} must be ${limit} characters or fewer.`);
    return [key, trimmed];
  }));
  if (!payload.name) throw new Error("Enter a name for your meal plan.");
  if (!mealPlanMeals.some(([key]) => payload[key])) throw new Error("Add at least one meal idea.");
  const macros = Object.fromEntries(mealPlanMeals.flatMap(([meal, mealLabel]) => {
    if (!payload[meal]) return [];
    const quantities = Object.fromEntries(macroLabels.flatMap(([key, label]) => {
      const value = plan.macros?.[meal]?.[key];
      if (value === undefined) return [];
      if (!hasGrams(value) || value > mealPlanLimits.macroGrams) {
        throw new Error(`${mealLabel} ${label.toLocaleLowerCase()} must be between 0 and ${mealPlanLimits.macroGrams} g.`);
      }
      return [[key, value]];
    }));
    return Object.keys(quantities).length ? [[meal, quantities]] : [];
  }));
  return Object.keys(macros).length ? { ...payload, macros } : payload;
}

export const diaryFields = [["calories", "Calories", "kcal"], ["protein", "Protein", "g"], ["carbs", "Carbs", "g"], ["fat", "Fat", "g"]];

// Adds the amounts people entered. Entries without label values are counted so totals aren't mistaken for complete.
export function diaryTotals(entries) {
  const totals = { calories: 0, protein: 0, carbs: 0, fat: 0 };
  let unlabeled = 0;
  for (const entry of entries) {
    const servings = hasGrams(entry.servings) ? entry.servings : 1;
    if (!diaryFields.every(([key]) => hasGrams(entry[key]))) unlabeled += 1;
    for (const [key] of diaryFields) if (hasGrams(entry[key])) totals[key] += entry[key] * servings;
  }
  return { ...totals, unlabeled };
}
