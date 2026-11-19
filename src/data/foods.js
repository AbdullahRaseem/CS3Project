// Starter reference values. Users can enter the exact amounts from their package label.
export const starterFoods = [
  { id: "oats", brand: "Quaker", name: "Old Fashioned Oats", serving: "½ cup dry (40 g)", calories: 150, protein: 5, carbs: 27, fat: 3 },
  { id: "yogurt", brand: "Chobani", name: "Plain Nonfat Greek Yogurt", serving: "¾ cup (170 g)", calories: 90, protein: 16, carbs: 6, fat: 0 },
  { id: "milk", brand: "fairlife", name: "2% Ultra-Filtered Milk", serving: "1 cup (240 mL)", calories: 120, protein: 13, carbs: 6, fat: 4.5 },
  { id: "banana", brand: "Generic", name: "Banana", serving: "1 medium", calories: 105, protein: 1.3, carbs: 27, fat: 0.4 },
  { id: "eggs", brand: "Generic", name: "Large egg", serving: "1 egg", calories: 72, protein: 6.3, carbs: 0.4, fat: 4.8 },
];
export const macroFields = ["calories", "protein", "carbs", "fat"];
export const sumMacros = (foods) => Object.fromEntries(macroFields.map((key) => [
  key, foods.reduce((sum, item) => sum + item[key] * item.servings, 0),
]));
