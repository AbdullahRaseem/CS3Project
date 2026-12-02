import { collection, doc, runTransaction, setDoc } from "firebase/firestore";
import { validLocation } from "./gymLocations";
import { db } from "../firebase";
import { sharedRoutine } from "./sharedRoutines";
import { mealPlanPayload } from "./mealPlans";
import { communityImageUrl } from "./communityImages";

export async function ensurePublicGym(user, gym) {
  if (gym?.visibility !== "Public") {
    throw new Error("Choose a public gym before sharing.");
  }

  if (gym.source === "osm" && validLocation(gym.location)) {
    const directoryEntry = doc(db, "gymDirectory", gym.id);
    await runTransaction(db, async (transaction) => {
      const existing = await transaction.get(directoryEntry);
      if (existing.exists()) return;
      transaction.set(directoryEntry, {
        owner: user.uid, name: gym.name, description: gym.description,
        location: gym.location, address: gym.address ?? "", source: "osm",
      });
    });
  }

}

export async function publishGymItem(user, gym, kind, item, name = user.displayName, community = "") {
  const payload = kind === "routine" ? sharedRoutine(item)
    : kind === "mealPlan" ? mealPlanPayload(item)
      : kind === "recipe" ? {
        name: item.name, directions: item.directions, ingredients: item.ingredients,
        ...(item.description?.trim() && { description: item.description.trim().slice(0, 240) }),
      }
        : item;
  const groupPost = ["post", "routine", "mealPlan", "recipe"].includes(kind);
  const attachment = communityImageUrl(item.attachment) ? item.attachment : null;
  const scopedItem = groupPost ? { ...payload, community, ...(attachment && { attachment }) } : payload;
  await ensurePublicGym(user, gym);
  const post = {
    kind,
    gymId: gym.id,
    owner: user.uid,
    author: (name?.trim() || "Gym member").slice(0, 40),
    created: Date.now(),
    item: scopedItem,
  };
  // A member has one current score per gym.
  const posts = collection(db, "gymPosts");
  const ref = kind === "score" ? doc(posts, gym.id + "_" + user.uid) : doc(posts);
  await setDoc(ref, post);
  return ref.id;
}
