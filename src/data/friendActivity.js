import { useEffect, useState } from "react";
import { addDoc, collection, deleteDoc, doc, limit, onSnapshot, orderBy, query, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";
import { sharedRoutine } from "./sharedRoutines";

const postLimit = 12;
const authorPosts = (uid) => collection(db, "friendActivity", uid, "posts");

export function useFriendActivity(uid, friends) {
  const authors = [...new Set([uid, ...friends.map((member) => member.id)].filter(Boolean))].sort();
  const authorsKey = JSON.stringify(authors);
  const [snapshots, setSnapshots] = useState({});

  useEffect(() => {
    const ids = JSON.parse(authorsKey);
    const subscriptions = ids.map((author) => {
      const feed = query(authorPosts(author), orderBy("created", "desc"), limit(postLimit));
      return onSnapshot(feed, { includeMetadataChanges: true }, (snapshot) => {
        // Wait for the server to confirm that this viewer still has access.
        if (snapshot.metadata.fromCache) return;
        const rows = snapshot.docs.map((entry) => ({
          ...entry.data({ serverTimestamps: "estimate" }), id: entry.id, author,
        }));
        setSnapshots((current) => ({
          ...current, [author]: { key: authorsKey, rows, error: "" },
        }));
      }, (error) => {
        setSnapshots((current) => ({
          ...current, [author]: {
            key: authorsKey,
            rows: [],
            error: error.code === "permission-denied" && author !== uid ? "" : "Some posts are temporarily unavailable.",
          },
        }));
      });
    });
    return () => subscriptions.forEach((unsubscribe) => unsubscribe());
  }, [authorsKey, uid]);

  const ready = authors.map((author) => snapshots[author]).filter((entry) => entry?.key === authorsKey);
  return {
    posts: ready.flatMap((entry) => entry.rows).sort((a, b) =>
      (b.created?.toMillis() ?? 0) - (a.created?.toMillis() ?? 0)),
    loading: ready.length < authors.length,
    error: ready.find((entry) => entry.error)?.error,
  };
}

export function postActivity(uid, text, routine) {
  const caption = text.trim();
  if (caption.length > 500 || (!caption && !routine)) throw new Error("Write a post of up to 500 characters or attach a workout.");
  return addDoc(authorPosts(uid), {
    kind: routine ? "workout" : "update",
    text: caption,
    created: serverTimestamp(),
    ...(routine ? { routine: sharedRoutine(routine) } : {}),
  });
}

export function removeActivity(uid, id) {
  return deleteDoc(doc(authorPosts(uid), id));
}
