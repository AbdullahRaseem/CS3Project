const limit = { calories: 5000, protein: 500, carbs: 800, fat: 500 };
const text = (value, size) => typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, size) : "";

// The model's answer isn't trusted: keep only sensible foods and numbers.
export function mealFoods(answer) {
  const foods = Array.isArray(answer?.foods) ? answer.foods : [];
  return foods.slice(0, 10).flatMap((food) => {
    const name = text(food?.name, 80);
    if (!name) return [];
    const values = Object.entries(limit).flatMap(([key, max]) => {
      const value = food[key];
      return typeof value === "number" && value >= 0 && value <= max ? [[key, Math.round(value)]] : [];
    });
    return [{ name, portion: text(food.portion, 50), ...Object.fromEntries(values) }];
  });
}

// Marked as an estimate, so it isn't mistaken for a label later.
export const diaryFood = ({ name, portion, ...values }) => ({
  name: text(name, 80), serving: [text(portion, 50), "photo estimate"].filter(Boolean).join(", "),
  ...Object.fromEntries(Object.keys(limit).filter((key) => values[key] !== "" && Number.isFinite(Number(values[key])) && Number(values[key]) >= 0)
    .map((key) => [key, Number(values[key])])),
});
