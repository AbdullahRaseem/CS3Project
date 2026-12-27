import { useEffect, useState } from "react";
import IosShareRounded from "@mui/icons-material/IosShareRounded";
import LinkRounded from "@mui/icons-material/LinkRounded";
import { onSnapshot } from "firebase/firestore";
import { changeFriendInvite, currentInviteRef, inviteRef, inviteUrl, isInviteToken, lookupFriendInvite } from "../data/friendInvites";
import { toggleFollow } from "../data/social";
import { shareLink } from "../native";
import "./FriendInvite.css";

export default function FriendInvite({ user, profile, profileLoading, connection, selectContact, incoming, dismiss }) {
  const [token, setToken] = useState(undefined);
  const [details, setDetails] = useState(null);
  const [remote, setRemote] = useState(null);
  const [status, setStatus] = useState("");
  const [linkError, setLinkError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!profile) return;
    return onSnapshot(currentInviteRef(user.uid), { includeMetadataChanges: true }, (snapshot) => {
      if (!snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites) setToken(snapshot.data()?.token ?? null);
    }, () => {
      setToken(null);
      setLinkError("Couldn’t load your invite link. Check your connection and try again.");
    });
  }, [user.uid, profile]);

  useEffect(() => {
    if (!isInviteToken(token)) return;
    let timer;
    const stop = onSnapshot(inviteRef(token), (snapshot) => {
      clearTimeout(timer);
      const remaining = (snapshot.data()?.expires?.toMillis() ?? 0) - Date.now();
      setDetails({ token, expired: remaining <= 0 });
      if (remaining > 0) timer = setTimeout(() => setDetails({ token, expired: true }), remaining);
    }, () => setLinkError("Couldn’t check your invite link. Try again."));
    return () => { stop(); clearTimeout(timer); };
  }, [token]);

  useEffect(() => {
    if (!incoming) return;
    let active = true;
    lookupFriendInvite(incoming).then((contact) => {
      if (active) setRemote({ token: incoming, contact });
    }, (error) => {
      if (active) setRemote({ token: incoming, error: error.code === "permission-denied"
        ? "This invite is invalid, expired, or turned off." : error.message || "Couldn’t open this invite." });
    });
    return () => { active = false; };
  }, [incoming]);

  const preview = remote?.token === incoming ? remote : null;
  const isOwnInvite = preview?.contact?.id === user.uid;
  const friend = connection.friends.find(({ id }) => id === preview?.contact?.id);
  const follows = connection.following.some(({ id }) => id === preview?.contact?.id);
  const hasLink = isInviteToken(token);
  const linkChecked = hasLink && details?.token === token;
  const isExpired = linkChecked && details.expired;
  const link = hasLink && linkChecked && !isExpired ? inviteUrl(token) : "";

  async function perform(action, success) {
    if (busy) return;
    setBusy(true);
    setStatus("");
    try {
      await action();
      setStatus(success);
    } catch (error) {
      setStatus(error.code === "permission-denied" ? "This action isn’t available. Refresh and try again." : error.message || "Couldn’t finish that action.");
    } finally {
      setBusy(false);
    }
  }

  function updateLink(generate) {
    setLinkError("");
    perform(async () => {
      const next = await changeFriendInvite(user.uid, generate);
      if (next) setDetails({ token: next, expired: false });
      setToken(next);
    }, generate ? "Friend link ready to share." : "Friend link turned off.");
  }

  async function shareInvite() {
    try {
      const result = await shareLink({ title: "Join me on GymFit", text: profile.name + " invited you to connect on GymFit. If the link doesn’t open the app, paste it in Social > People.", url: link });
      setStatus(result === "copied" ? "Link copied." : "");
    } catch {
      setStatus("Couldn’t open sharing. Select the link above and copy it.");
    }
  }

  function followInvite() {
    perform(async () => {
      const contact = await lookupFriendInvite(incoming);
      if (contact.id !== user.uid) await toggleFollow(user.uid, contact.id, false);
    }, "Followed. You can message when they follow you back.");
  }

  return <section className="panel friend-invites" aria-labelledby="friend-invite-title">
    <header><span className="friend-invite-icon"><LinkRounded aria-hidden="true" /></span>
      <div><h2 id="friend-invite-title">Invite a friend</h2><p>Send a private link. It works for 7 days.</p></div>
    </header>

    {incoming && <section className="friend-invite-preview" aria-label="Received invite">
      {!preview ? <p role="status">Opening invite…</p> : preview.error ? <p>{preview.error}</p>
        : isOwnInvite ? <p>This is your own link. Send it to a friend.</p> : <>
          <h3>Connect with {preview.contact.name}</h3>
          {!profile && !profileLoading ? <p>Save your nickname in People, then follow from this invite.</p>
            : !friend && follows && <p>You’re following {preview.contact.name}. You can message when they follow you back.</p>}
          {friend ? <button type="button" onClick={() => { dismiss(); selectContact(friend); }}>Message {friend.name}</button>
            : !follows && <button type="button" onClick={followInvite}
              disabled={busy || !profile || connection.loading || Boolean(connection.error)}>Follow {preview.contact.name}</button>}
        </>}
      <button type="button" className="secondary" disabled={busy} onClick={dismiss}>Dismiss invite</button>
    </section>}

    {profile ? <div className="friend-invite-actions">
      {link && <label>Your friend link<input type="text" readOnly value={link} onFocus={(event) => event.target.select()} /></label>}
      {isExpired && <p>Your last link expired. Generate a new one to share.</p>}
      <div className="actions">
        {link && <button type="button" className="with-icon" disabled={busy} onClick={shareInvite}>
          <IosShareRounded aria-hidden="true" />Share link
        </button>}
        <button type="button" className={link ? "secondary" : undefined} disabled={busy || (token === undefined && !linkError)} onClick={() => updateLink(true)}>{link ? "Replace" : "Create invite link"}</button>
        {link && <button type="button" className="secondary" disabled={busy} onClick={() => updateLink(false)}>Turn off</button>}
      </div>
    </div> : !profileLoading && !incoming && <p>Set a nickname in People to create your link.</p>}
    {(status || linkError) && <p role="status">{status || linkError}</p>}
  </section>;
}
