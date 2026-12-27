import { doc, getDocFromServer, runTransaction, serverTimestamp, Timestamp } from "firebase/firestore";
import { db, publicAppUrl } from "../firebase";
import { makeId } from "./id";

const inviteKey = "invite";
const weekMs = 7 * 24 * 60 * 60 * 1000;
export const isInviteToken = (value) => typeof value === "string" && /^[0-9a-f]{32}$/.test(value);
export const inviteRef = (token) => doc(db, "friendInvites", token);
export const currentInviteRef = (uid) => doc(db, "users", uid, "friendInvite", "current");

export function incomingInviteToken() {
  const params = new URLSearchParams(window.location.hash.slice(1));
  return params.get(inviteKey) ?? "";
}

// Accepts a pasted invite link or the bare token from it.
export function inviteTokenFrom(text) {
  const value = text.trim();
  if (isInviteToken(value)) return value;
  const token = value.match(/[#&?]invite=([0-9a-f]{32})(?![0-9a-f])/)?.[1];
  return token ?? "";
}

export function inviteUrl(token) {
  const url = new URL(publicAppUrl || window.location.href);
  url.search = "";
  url.hash = new URLSearchParams({ [inviteKey]: token }).toString();
  return url.href;
}

export function clearInviteUrl() {
  const url = new URL(window.location.href);
  const params = new URLSearchParams(url.hash.slice(1));
  params.delete(inviteKey);
  url.hash = params.toString();
  window.history.replaceState(window.history.state, "", url);
}

export async function changeFriendInvite(uid, generate) {
  const pointer = currentInviteRef(uid);
  // Two concurrent edits meet at the same Firestore document.
  return runTransaction(db, async (transaction) => {
    const old = (await transaction.get(pointer)).data()?.token;
    if (isInviteToken(old)) {
      const previous = await transaction.get(inviteRef(old));
      if (previous.exists()) transaction.delete(inviteRef(old));
    }
    if (!generate) {
      transaction.delete(pointer);
      return null;
    }
    const token = makeId().replaceAll("-", "");
    transaction.set(inviteRef(token), {
      owner: uid,
      created: serverTimestamp(),
      expires: Timestamp.fromMillis(Date.now() + weekMs),
    });
    transaction.set(pointer, { token });
    return token;
  });
}

export async function lookupFriendInvite(token) {
  if (!isInviteToken(token)) throw new Error("This invite link is incomplete.");
  const invite = (await getDocFromServer(inviteRef(token))).data();
  if (!invite || invite.expires.toMillis() <= Date.now()) throw new Error("This invite link has expired or been turned off.");
  const profile = (await getDocFromServer(doc(db, "memberProfiles", invite.owner))).data();
  return { id: invite.owner, name: profile?.name || "Gym member" };
}
