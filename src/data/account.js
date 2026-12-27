import { deleteUser, EmailAuthProvider, reauthenticateWithCredential } from "firebase/auth";
import {
  collection, deleteDoc, doc, getDocsFromServer, limit, query, runTransaction, where, writeBatch,
} from "firebase/firestore";
import { db } from "../firebase";
import { removeAllChallenges } from "./challenges";
import { changeFriendInvite } from "./friendInvites";

// Deletes every match, one page at a time. The rules limit how many can be listed at once.
async function deleteMatches(path, filters, pageSize) {
  for (;;) {
    const page = await getDocsFromServer(query(collection(db, path), ...filters, limit(pageSize)));
    if (page.empty) return;
    const batch = writeBatch(db);
    page.docs.forEach((entry) => batch.delete(entry.ref));
    await batch.commit();
  }
}

// Chat messages and member listings are stored per gym, so every public gym has to be checked.
async function leaveGyms(uid) {
  const directory = await getDocsFromServer(collection(db, "gymDirectory"));
  const communities = await getDocsFromServer(query(collection(db, "gymPosts"), where("kind", "==", "community")));
  const gyms = ["lakeway", ...directory.docs.map((entry) => entry.id)];
  for (let start = 0; start < gyms.length; start += 10) {
    await Promise.all(gyms.slice(start, start + 10).map(async (gymId) => {
      const rooms = ["general", ...communities.docs.filter((entry) => entry.data().gymId === gymId).map((entry) => entry.id)];
      await Promise.all(rooms.map((room) =>
        deleteMatches(`gymChats/${gymId}/rooms/${room}/messages`, [where("sender", "==", uid)], 50)));
      await deleteDoc(doc(db, "gymMembers", gymId, "members", uid));
    }));
  }
}

// The scores a member shared sit inside their friends' challenges, so their settings keep a list of them.
async function leaveChallenges(uid) {
  try {
    await removeAllChallenges(uid);
  } catch (error) {
    // Nothing can be stored there on a project that hasn't published the challenge rules.
    if (error.code !== "permission-denied") throw error;
  }
}

// The rules only free a username when the account stops using it in the same write.
function releaseUsername(uid) {
  return runTransaction(db, async (transaction) => {
    const account = doc(db, "users", uid);
    const handle = (await transaction.get(account)).data()?.handle;
    if (!handle) return;
    transaction.delete(doc(db, "usernames", handle));
    transaction.set(account, { handle: "" }, { merge: true });
  });
}

function clearDevice(uid) {
  try {
    Object.keys(localStorage).filter((key) => key.includes(uid)).forEach((key) => localStorage.removeItem(key));
  } catch {
    // Nothing is stored when browser storage is blocked.
  }
}

// Every step can run again, so a deletion that stops partway can be retried. Signing in is removed last.
export async function deleteAccount(user, password) {
  const { uid } = user;
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
  await changeFriendInvite(uid, false);
  await leaveGyms(uid);
  await leaveChallenges(uid);
  await Promise.all([
    deleteMatches("gymPosts", [where("owner", "==", uid)], 100),
    deleteMatches(`friendActivity/${uid}/posts`, [], 12),
    deleteMatches("gymMessages", [where("sender", "==", uid)], 100),
    deleteMatches("gymFollows", [where("owner", "==", uid)], 100),
    deleteMatches("gymFollows", [where("target", "==", uid)], 100),
    deleteMatches(`users/${uid}/following`, [], 100),
    deleteMatches(`users/${uid}/blocks`, [], 100),
    deleteDoc(doc(db, "memberProfiles", uid)),
    releaseUsername(uid),
  ]);
  await deleteMatches(`users/${uid}/plannerRecords`, [], 200);
  await deleteDoc(doc(db, "users", uid));
  await deleteUser(user);
  clearDevice(uid);
}
