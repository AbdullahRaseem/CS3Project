// Understands a set typed or spoken as "135 for 8", "8 reps at 135", "60 kg by 5", or "one thirty five for eight, easy".
const units = Object.fromEntries("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen"
  .split(" ").map((word, value) => [word, value]));
const tens = Object.fromEntries("twenty thirty forty fifty sixty seventy eighty ninety".split(" ").map((word, index) => [word, (index + 2) * 10]));

function wordsToDigits(text) {
  const result = [];
  let value = null;
  const flush = () => { if (value !== null) result.push(String(value)); value = null; };
  for (const word of text.replace(/-/g, " ").split(/\s+/)) {
    const unit = units[word];
    const ten = tens[word];
    if (word === "hundred" && value !== null && value < 10) value *= 100;
    else if (ten !== undefined || unit >= 10) {
      const next = ten ?? unit;
      // "One thirty five" means 135.
      if (value > 0 && value < 10) value = value * 100 + next;
      else if (value >= 100 && value % 100 === 0) value += next;
      else { flush(); value = next; }
    } else if (unit !== undefined) {
      if (value >= 20 && value % 10 === 0) value += unit;
      else { flush(); value = unit; }
    } else {
      flush();
      result.push(word);
    }
  }
  flush();
  return result.join(" ");
}

const effortWords = [[/\b(easy|light)\b/, "easy"], [/\b(hard|tough|heavy|brutal)\b/, "hard"]];

export function readSpokenSet(input) {
  const spoken = input.toLowerCase().replace(/\bate\b/g, "eight").replace(/[×*]/g, " x ").replace(/(\d)\s*x\s*(\d)/g, "$1 x $2")
    .replace(/,(?=\d{3}\b)/g, "").replace(/[,!?;]|\.(?!\d)/g, " ").trim();
  const text = wordsToDigits(spoken);
  const effort = effortWords.find(([pattern]) => pattern.test(text))?.[1];
  let weight;
  let amount;
  const load = text.match(/(\d+(?:\.\d+)?)\s*(lbs?|pounds?|kgs?|kilos?|kilograms?)\b/);
  if (load) weight = /^k/.test(load[2]) ? Math.round(Number(load[1]) * 2.20462 * 2) / 2 : Number(load[1]);
  const count = text.match(/(\d+)\s*(reps?|repetitions?|seconds?|secs?|minutes?)\b/);
  if (count) amount = Number(count[1]);
  const rest = text.replace(load?.[0] ?? /$^/, " # ").replace(count?.[0] ?? /$^/, " # ");
  let numbers = [...rest.matchAll(/\d+(?:\.\d+)?/g)].map(([value]) => Number(value));
  // Dictation often writes "for" as 4: "135 4 8".
  if (weight === undefined && amount === undefined && numbers.length === 3 && numbers[1] === 4) numbers = [numbers[0], numbers[2]];
  if (weight === undefined && amount === undefined && numbers.length === 2) {
    [weight, amount] = /\d\s+at\s+\d/.test(rest) ? [numbers[1], numbers[0]] : numbers;
  } else if (numbers.length === 1 && weight === undefined && amount !== undefined) [weight] = numbers;
  else if (numbers.length === 1 && amount === undefined && (weight !== undefined || numbers[0] <= 60)) [amount] = numbers;
  else if (numbers.length === 1 && weight === undefined) [weight] = numbers;
  else if (numbers.length) return null;
  if (/\bbody\s?weight\b/.test(text)) weight = 0;
  if (weight === undefined && amount === undefined) return null;
  if (amount !== undefined && (!Number.isInteger(amount) || amount < 1 || amount > 9999)) return null;
  if (weight !== undefined && weight > 9999) return null;
  return { ...(weight !== undefined && { weight }), ...(amount !== undefined && { amount }), ...(effort && { effort }) };
}
