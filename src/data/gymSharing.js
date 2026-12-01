import { collection, doc, runTransaction, setDoc } from "firebase/firestore";
import { validLocation } from "./gymLocations";
import { db } from "../firebase";

export async function publishGymItem(user, gym, kind, item) {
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

  const post = {
    kind,
    gymId: gym.id,
    owner: user.uid,
    author: (user.displayName || "Gym member").slice(0, 200),
    created: Date.now(),
    item,
  };
  // A member has one current score per gym.
  const posts = collection(db, "gymPosts");
  const ref = kind === "score" ? doc(posts, gym.id + "_" + user.uid) : doc(posts);
  await setDoc(ref, post);
}
