import { useEffect, useRef, useState } from "react";
import { addDoc, collection, deleteDoc, doc, limit, onSnapshot, orderBy, query, serverTimestamp } from "firebase/firestore";
import ArrowUpwardRounded from "@mui/icons-material/ArrowUpwardRounded";
import { db } from "../firebase";
import { useGymMembers } from "../data/social";
import ReportSheet from "./ReportSheet";

export default function CommunityChat({ gym, room, user, connections, blockedIds, openMembers }) {
  const [membership, setMembership] = useState(undefined);
  const [accessError, setAccessError] = useState(false);

  useEffect(() => onSnapshot(doc(db, "gymMembers", gym.id, "members", user.uid), { includeMetadataChanges: true },
    (snapshot) => {
      if (!snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites) setMembership(snapshot.exists());
    }, () => setAccessError(true)), [gym.id, user.uid]);

  if (accessError) return <p role="alert">Couldn’t check gym membership. Try reopening Chat.</p>;
  if (membership === undefined) return <p role="status">Checking gym membership…</p>;
  if (!membership) return <section className="panel community-empty">
    <h2>Join the gym to chat</h2>
    <p>Members of {gym.name} can read and send group messages.</p>
    <button type="button" onClick={openMembers}>Open member list</button>
  </section>;

  return <ChatRoom gymId={gym.id} roomId={room?.id ?? "general"} label={room?.item.name ?? "General"}
    uid={user.uid} connections={connections} blockedIds={blockedIds} />;
}

const timeFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

function ChatRoom({ gymId, roomId, label, uid, connections, blockedIds }) {
  const roster = useGymMembers(gymId, true);
  const names = new Map(roster.rows.map((member) => [member.id, member.name]));
  const [messages, setMessages] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [status, setStatus] = useState("");
  const [sending, setSending] = useState(false);
  const [removing, setRemoving] = useState(null);
  const [reporting, setReporting] = useState(null);
  const list = useRef(null);
  const followLatest = useRef(true);

  useEffect(() => {
    const messagesRef = collection(db, "gymChats", gymId, "rooms", roomId, "messages");
    return onSnapshot(query(messagesRef, orderBy("created", "desc"), limit(50)), { includeMetadataChanges: true },
      (snapshot) => {
        if (snapshot.metadata.fromCache) return;
        setMessages(snapshot.docs.toReversed().map((message) => ({
          ...message.data({ serverTimestamps: "estimate" }), id: message.id,
        })));
      }, () => {
        setMessages([]);
        setLoadError("Couldn’t load messages. Make sure you’re still on this gym’s member list.");
      });
  }, [gymId, roomId]);

  async function send(event) {
    event.preventDefault();
    if (sending) return;
    const form = event.currentTarget;
    const text = String(new FormData(form).get("message") ?? "").trim();
    if (!text) return;
    setSending(true);
    setStatus("");
    try {
      await addDoc(collection(db, "gymChats", gymId, "rooms", roomId, "messages"), { sender: uid, text, created: serverTimestamp() });
      followLatest.current = true;
      form.reset();
    } catch {
      setStatus("Couldn’t send the message. Try again.");
    } finally {
      setSending(false);
    }
  }

  async function remove(message) {
    try {
      await deleteDoc(doc(db, "gymChats", gymId, "rooms", roomId, "messages", message));
      setRemoving(null);
      setStatus("Message deleted.");
    } catch {
      setStatus("Couldn’t delete the message. Try again.");
    }
  }

  useEffect(() => {
    if (followLatest.current && list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [messages]);

  const visible = messages?.filter((message) => !blockedIds.has(message.sender));
  return <section className="panel community-chat" aria-labelledby="community-chat-title">
    <header><h2 id="community-chat-title">{label} chat</h2><p>Visible to members on this gym’s list.</p></header>
    {loadError ? <p role="alert">{loadError}</p> : !messages ? <p role="status">Loading chat…</p>
      : !visible.length && <p>No messages here yet.</p>}
    {visible?.length > 0 && <ol className="community-chat-list" ref={list} aria-label="Recent messages" onScroll={(event) => {
      const element = event.currentTarget;
      followLatest.current = element.scrollHeight - element.scrollTop - element.clientHeight < 32;
    }}>
      {visible.map((message) => {
        const mine = message.sender === uid;
        const date = message.created?.toDate();
        return <li key={message.id} className={mine ? "chat-mine" : undefined}>
          <div className="community-chat-message-meta"><strong>{mine ? "You" : names.get(message.sender) ?? "Gym member"}</strong>
            {date && <time dateTime={date.toISOString()}>{timeFormat.format(date)}</time>}</div>
          <p>{message.text}</p>
          {!mine && <button type="button" className="ghost community-chat-delete" onClick={() => setReporting({
            kind: "message", path: `gymChats/${gymId}/rooms/${roomId}/messages/${message.id}`,
            owner: message.sender, name: names.get(message.sender) ?? "Gym member",
          })}>Report</button>}
          {mine && (removing === message.id ? <div className="actions">
            <button type="button" className="secondary" onClick={() => remove(message.id)}>Delete message</button>
            <button type="button" className="secondary" onClick={() => setRemoving(null)}>Keep message</button>
          </div> : <button type="button" className="ghost community-chat-delete" onClick={() => setRemoving(message.id)}>Remove</button>)}
        </li>;
      })}
    </ol>}
    {!loadError && <form className="community-chat-compose" onSubmit={send}>
      <textarea name="message" rows={1} aria-label="Group message" placeholder={"Message " + label} maxLength={600} required disabled={sending} />
      <button type="submit" className="icon-button" aria-label={sending ? "Sending" : "Send"} disabled={sending}><ArrowUpwardRounded aria-hidden="true" /></button>
    </form>}
    {status && <p role="status">{status}</p>}
    {reporting && <ReportSheet uid={uid} target={reporting} onClose={() => setReporting(null)}
      isFollowing={connections.following.some(({ id }) => id === reporting.owner)} />}
  </section>;
}
