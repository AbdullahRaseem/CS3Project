import { useEffect, useState } from "react";
import {
  addDoc, collection, deleteDoc, doc, getDoc, onSnapshot, query, runTransaction, serverTimestamp, setDoc, where, writeBatch,
} from "firebase/firestore";
import { db } from "../firebase";
import { inviteTokenFrom, lookupFriendInvite } from "./friendInvites";

const unavailable = "Social data is unavailable. Check your connection and try again.";
const emptyRows = [];
const fallbackName = "Gym member";
const validContactId = (id) => typeof id === "string" && id.length > 0 && id.length <= 128 && !/[/\s]/.test(id);

function useCollectionRows(path, field, value, enabled) {
  const key = enabled && path ? JSON.stringify([path, field, value]) : "";
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!key) return;
    const ref = collection(db, path);
    const source = field ? query(ref, where(field, "==", value)) : ref;
    return onSnapshot(source, (snapshot) => {
      setResult({ key, rows: snapshot.docs.map((entry) => ({ ...entry.data(), id: entry.id })), error: "" });
    }, () => {
      setResult({ key, rows: emptyRows, error: unavailable });
    });
  }, [key, path, field, value]);

  return {
    rows: result?.key === key ? result.rows : emptyRows,
    error: result?.key === key ? result.error : "",
    loading: Boolean(key && result?.key !== key),
  };
}

export function useMemberProfile(uid) {
  const [state, setState] = useState(null);
  useEffect(() => {
    if (!uid) return;
    return onSnapshot(doc(db, "memberProfiles", uid), (snapshot) => {
      setState({ uid, profile: snapshot.exists() ? snapshot.data() : null, error: "" });
    }, () => {
      setState({ uid, profile: null, error: unavailable });
    });
  }, [uid]);
  return state && state.uid === uid ? { ...state, loading: false } : { profile: null, error: "", loading: Boolean(uid) };
}

export function useConnections(user) {
  const uid = user?.uid;
  const outgoing = useCollectionRows("gymFollows", "owner", uid, Boolean(uid));
  const incoming = useCollectionRows("gymFollows", "target", uid, Boolean(uid));
  const blocks = useCollectionRows(uid ? `users/${uid}/blocks` : "", null, null, Boolean(uid));
  const ids = [...new Set([
    ...outgoing.rows.map((edge) => edge.target),
    ...incoming.rows.map((edge) => edge.owner),
    ...blocks.rows.map((edge) => edge.id),
  ])].filter((id) => validContactId(id) && id !== uid).sort();
  const idsKey = JSON.stringify(ids);
  const [details, setDetails] = useState({ key: "", names: {} });

  useEffect(() => {
    let live = true;
    const keys = JSON.parse(idsKey);
    if (keys.length) {
      Promise.allSettled(keys.map((id) => getDoc(doc(db, "memberProfiles", id)))).then((results) => {
        if (!live) return;
        const names = Object.fromEntries(results.flatMap((result, index) => {
          const profile = result.status === "fulfilled" ? result.value.data() : undefined;
          return profile?.name ? [[keys[index], profile.name]] : [];
        }));
        setDetails({ key: idsKey, names });
      });
    }
    return () => { live = false; };
  }, [idsKey]);

  const blockedIds = new Set(blocks.rows.map((record) => record.id));
  const profile = (id) => ({ id, name: details.key === idsKey ? details.names[id] ?? fallbackName : fallbackName });
  const following = outgoing.rows.filter((edge) => !blockedIds.has(edge.target)).map((edge) => profile(edge.target));
  const followers = incoming.rows.filter((edge) => !blockedIds.has(edge.owner)).map((edge) => profile(edge.owner));
  const followerIds = new Set(followers.map((contact) => contact.id));
  return {
    following, followers,
    friends: following.filter((contact) => followerIds.has(contact.id)),
    blocked: [...blockedIds].map(profile),
    error: outgoing.error || incoming.error || blocks.error,
    loading: outgoing.loading || incoming.loading || blocks.loading,
  };
}

export function useGymMembers(gymId, enabled) {
  return useCollectionRows(gymId ? `gymMembers/${gymId}/members` : "", null, null, enabled);
}

export function useMessages(uid) {
  const sent = useCollectionRows("gymMessages", "sender", uid, Boolean(uid));
  const received = useCollectionRows("gymMessages", "recipient", uid, Boolean(uid));
  return {
    rows: [...sent.rows, ...received.rows].sort((a, b) => a.created - b.created || a.id.localeCompare(b.id)),
    error: sent.error || received.error,
    loading: sent.loading || received.loading,
  };
}

function cleanName(name) {
  return name?.trim().slice(0, 80) || fallbackName;
}

export function writeMemberProfile(uid, name) {
  return setDoc(doc(db, "memberProfiles", uid), { name: cleanName(name) });
}

export function setGymMembership(gymId, uid, name, joined) {
  const ref = doc(db, "gymMembers", gymId, "members", uid);
  return joined ? deleteDoc(ref) : setDoc(ref, { name: cleanName(name) });
}

export function toggleFollow(uid, contactId, isFollowing) {
  const edge = doc(db, "gymFollows", uid + "_" + contactId);
  const mirror = doc(db, "users", uid, "following", contactId);
  const batch = writeBatch(db);
  if (isFollowing) {
    batch.delete(edge);
    batch.delete(mirror);
  } else {
    batch.set(edge, { owner: uid, target: contactId });
    batch.set(mirror, { target: contactId });
  }
  return batch.commit();
}

export async function setMemberBlock(uid, contactId, blocked, isFollowing) {
  const block = doc(db, "users", uid, "blocks", contactId);
  if (blocked) return deleteDoc(block);
  const batch = writeBatch(db);
  batch.set(block, { target: contactId });
  if (isFollowing) {
    batch.delete(doc(db, "gymFollows", uid + "_" + contactId));
    batch.delete(doc(db, "users", uid, "following", contactId));
  }
  return batch.commit();
}

export const reportReasons = ["Harassment or bullying", "Hate or threats", "Sexual content", "Self-harm or dangerous advice", "Spam or scam", "Something else"];

// Members can send reports but not read them. Review them in the Firebase console.
export function sendReport(reporter, { kind, path, owner }, reason, details) {
  return addDoc(collection(db, "reports"), {
    reporter, kind, path, owner, reason, details: details.trim(), created: serverTimestamp(),
  });
}

export function sendPrivateMessage({ sender, recipient, senderName, recipientName, text, routine }) {
  return addDoc(collection(db, "gymMessages"), {
    sender,
    recipient,
    senderName: cleanName(senderName),
    recipientName: cleanName(recipientName),
    text,
    created: Date.now(),
    ...(routine && { routine }),
  });
}

export const usernamePattern = /^[a-z0-9_]{3,20}$/;
const usernameRef = (handle) => doc(db, "usernames", handle);

export function useUsername(uid) {
  const [handle, setHandle] = useState("");
  useEffect(() => onSnapshot(doc(db, "users", uid), (snapshot) => setHandle(snapshot.data()?.handle ?? ""),
    () => setHandle("")), [uid]);
  return handle;
}

// Usernames can be looked up one at a time. Members can't be listed or browsed.
export async function claimUsername(uid, value) {
  const handle = value.trim().replace(/^@/, "").toLowerCase();
  if (!usernamePattern.test(handle)) throw new Error("Use 3 to 20 letters, numbers, or underscores.");
  await runTransaction(db, async (transaction) => {
    const account = doc(db, "users", uid);
    const previous = (await transaction.get(account)).data()?.handle;
    if (previous === handle) return;
    if ((await transaction.get(usernameRef(handle))).exists()) throw new Error("That username is taken.");
    if (previous) transaction.delete(usernameRef(previous));
    transaction.set(usernameRef(handle), { owner: uid });
    transaction.set(account, { handle }, { merge: true });
  });
  return handle;
}

async function findMemberByCode(key) {
  if (!validContactId(key)) throw new Error("Enter a username, contact code, or invite link.");
  const snapshot = await getDoc(doc(db, "memberProfiles", key));
  if (!snapshot.exists()) throw new Error("No one matches that yet. Check the spelling, or ask for their invite link.");
  return { id: snapshot.id, name: cleanName(snapshot.data().name) };
}

// Accepts an @username, a contact code, or a pasted invite link.
export async function findMember(text) {
  const value = text.trim();
  const token = inviteTokenFrom(value);
  if (token) return lookupFriendInvite(token);
  const handle = value.replace(/^@/, "").toLowerCase();
  if (usernamePattern.test(handle)) {
    let owner;
    try {
      owner = (await getDoc(usernameRef(handle))).data()?.owner;
    } catch (error) {
      if (error.code !== "permission-denied") throw error;
      throw new Error("Username search isn’t switched on for this project yet. Use an invite link or contact code.", { cause: error });
    }
    if (owner) return findMemberByCode(owner);
  }
  return findMemberByCode(value);
}
