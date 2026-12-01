import raw from "./repdb.json" with { type: "json" };
import photos from "./freeExerciseDb.json" with { type: "json" };
import machineExercises from "./machineExercises.js";
import { exercises } from "./exercises.js";

export const demonstrationBase = "https://cdn.jsdelivr.net/gh/RepDB/exercise-dataset@240f80216db18050f19d9cd8402ca126476d2b96/images/flat/";
export const demonstrationCredit = "https://repdb.co/";
export const photoBase = "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5/exercises/";
export const photoCredit = "https://github.com/yuhonas/free-exercise-db";

const variations = new Map();
for (const item of raw.exercises) {
  if (!item.variationGroup) continue;
  const group = variations.get(item.variationGroup) ?? [];
  group.push({ id: item.id, name: item.name });
  variations.set(item.variationGroup, group);
}

const originalCatalog = [
  ...exercises.map((item) => ({ ...item, images: raw.legacy[item.id] ?? [] })),
  ...raw.exercises.map((item) => ({
    ...item,
    variations: (variations.get(item.variationGroup) ?? []).filter((entry) => entry.id !== item.id).slice(0, 5),
  })),
];

const baseCatalog = [
  ...originalCatalog,
  ...photos.map((item) => ({ ...item, imageSource: "free-exercise-db", variations: [] })),
];
const exerciseById = new Map(baseCatalog.map((item) => [item.id, item]));
export const exerciseCatalog = [
  ...baseCatalog,
  ...machineExercises.map(({ related, ...item }) => {
    const alternative = exerciseById.get(related);
    return { ...item, variations: alternative ? [{ id: alternative.id, name: alternative.name }] : [] };
  }),
];
