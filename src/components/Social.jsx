import { useEffect, useRef, useState } from "react";
import ArrowBackRounded from "@mui/icons-material/ArrowBackRounded";
import ArrowForwardRounded from "@mui/icons-material/ArrowForwardRounded";
import ForumOutlined from "@mui/icons-material/ForumOutlined";
import GroupsRounded from "@mui/icons-material/GroupsRounded";
import PersonAddAlt1Rounded from "@mui/icons-material/PersonAddAlt1Rounded";
import PersonOutlineRounded from "@mui/icons-material/PersonOutlineRounded";
import SearchRounded from "@mui/icons-material/SearchRounded";
import SendRounded from "@mui/icons-material/SendRounded";
import { sharedRoutine } from "../data/sharedRoutines";
import {
  findMemberByCode, sendPrivateMessage, setMemberBlock, toggleFollow, useConnections, useMemberProfile, useMessages,
  writeMemberProfile,
} from "../data/social";
import "./Social.css";

const groups = [
  ["friends", "Friends"],
  ["followers", "Followers"],
  ["following", "Following"],
];
const fallbackName = "Gym member";
const messageDate = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });

function formatMessageDate(created) {
  const date = new Date(created);
  return Number.isNaN(date.getTime()) ? "" : messageDate.format(date);
}

function lastMessagePreview(message, uid) {
  const caption = message.routine ? "Shared " + message.routine.name : message.text;
  return (message.sender === uid ? "You: " : "") + caption;
}

function InboxList({ heading, contacts, selectedId, uid, names, onSelect }) {
  if (!contacts.length) return null;
  return <section className="social-inbox-list" aria-label={heading}>
    <h3>{heading}</h3>
    <ul className="social-roster">
      {contacts.map((contact) => {
        const label = contactName(names, contact);
        return <li key={contact.id}>
          <button type="button" className="social-contact" aria-pressed={selectedId === contact.id}
            onClick={() => onSelect(contact)}>
            <Avatar name={label} />
            <span className="social-inbox-contact">
              <strong>{label}</strong>
              <small>{contact.message ? lastMessagePreview(contact.message, uid) : "Start a conversation"}</small>
            </span>
            {contact.message && <span className="social-inbox-date">{formatMessageDate(contact.message.created)}</span>}
          </button>
        </li>;
      })}
    </ul>
  </section>;
}

function contactName(names, contact) {
  return names.get(contact?.id) ?? contact?.name ?? fallbackName;
}

function Avatar({ name, large = false }) {
  const initials = name?.trim().split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join("").toLocaleUpperCase();
  return <span className={large ? "social-avatar social-avatar-large" : "social-avatar"} aria-hidden="true">
    {initials || <PersonOutlineRounded />}
  </span>;
}

export default function Social({
  user, routines, initialContact, initialRoutine, initialView, importRoutine, openActivity, inviteTools,
}) {
  const uid = user.uid;
  const connection = useConnections(user);
  const { profile, loading: profileLoading, error: profileError } = useMemberProfile(uid);
  const messages = useMessages(uid);
  const [group, setGroup] = useState("friends");
  const [search, setSearch] = useState("");
  const [inboxSearch, setInboxSearch] = useState("");
  const [view, setView] = useState(initialView === "messages" ? "messages" : "people");
  const [managing, setManaging] = useState(false);
  const listHeading = useRef(null);
  const chatHeading = useRef(null);
  const inboxHeading = useRef(null);
  const chatHistory = useRef(null);
  const nearLatest = useRef(true);
  const [selection, setSelection] = useState(initialContact ?? null);
  const [routineId, setRoutineId] = useState(initialRoutine ?? "");
  const [status, setStatus] = useState("");
  const [workoutFeedback, setWorkoutFeedback] = useState(null);
  const [working, setWorking] = useState(false);
  const names = new Map();
  const conversations = new Map();
  for (const message of messages.rows) {
    const outgoing = message.sender === uid;
    const contact = { id: outgoing ? message.recipient : message.sender, name: outgoing ? message.recipientName : message.senderName };
    names.set(contact.id, contact.name);
    conversations.set(contact.id, { ...contact, message });
  }
  for (const contact of [selection, ...connection.following, ...connection.followers, ...connection.blocked]) {
    if (contact?.name && (contact.name !== fallbackName || !names.has(contact.id))) names.set(contact.id, contact.name);
  }

  const roster = connection[group];
  const listName = group === "blocked" ? "Blocked members" : groups.find(([key]) => key === group)[1];
  const matches = roster.filter((contact) => contactName(names, contact).toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const blockedIds = new Set(connection.blocked.map((contact) => contact.id));
  const inboxMatches = (contact) => contactName(names, contact).toLocaleLowerCase().includes(inboxSearch.trim().toLocaleLowerCase());
  const threads = [...conversations.values()].sort((a, b) => b.message.created - a.message.created)
    .filter((contact) => !blockedIds.has(contact.id) && inboxMatches(contact));
  const availableFriends = connection.friends.filter((contact) => !conversations.has(contact.id) && inboxMatches(contact))
    .sort((a, b) => contactName(names, a).localeCompare(contactName(names, b)));
  const selectedId = selection?.id ?? "";
  const followsSelected = connection.following.some((contact) => contact.id === selectedId);
  const selectedBlocked = blockedIds.has(selectedId);
  const ready = Boolean(profile?.name && !connection.loading && !connection.error && connection.friends.some((contact) => contact.id === selectedId));
  const thread = messages.rows.filter((item) => item.sender === selectedId || item.recipient === selectedId);
  const memberName = contactName(names, selection);
  const canManage = !connection.loading && !connection.error && !working;
  const friendIds = new Set(connection.friends.map(({ id }) => id));

  const lastMessageId = thread.at(-1)?.id;

  useEffect(() => {
    if (nearLatest.current && chatHistory.current) chatHistory.current.scrollTop = chatHistory.current.scrollHeight;
  }, [lastMessageId, view]);

  useEffect(() => {
    if (view === "messages" && selectedId) {
      nearLatest.current = true;
      if (chatHistory.current) chatHistory.current.scrollTop = chatHistory.current.scrollHeight;
      chatHeading.current?.focus();
    }
  }, [selectedId, view]);

  function selectContact(contact) {
    setSelection(contact);
    setView("messages");
  }

  function backToInbox() {
    setSelection(null);
    requestAnimationFrame(() => inboxHeading.current?.focus());
  }

  function openGroup(next) {
    setGroup(next);
    setSearch("");
    if (window.matchMedia("(max-width: 730px)").matches) listHeading.current?.focus();
  }

  async function perform(action, message = "") {
    if (working) return;
    setWorking(true);
    setStatus("");
    try {
      await action();
      setStatus(message);
    } catch (error) {
      const denied = error.code === "permission-denied";
      setStatus(denied ? "This action is unavailable for that connection." : error.message || "Something went wrong. Try again.");
    } finally {
      setWorking(false);
    }
  }

  function saveProfile(event) {
    event.preventDefault();
    const nickname = new FormData(event.currentTarget).get("name").trim();
    if (!nickname) return;
    perform(() => writeMemberProfile(uid, nickname), "Nickname saved.");
  }

  function lookup(event) {
    event.preventDefault();
    const code = new FormData(event.currentTarget).get("code").trim();
    if (code === uid) { setStatus("That is your own contact code."); return; }
    perform(async () => {
      const result = await findMemberByCode(code);
      selectContact(result);
    });
  }

  function changeFollow(contact) {
    if (!profile?.name) { setStatus("Save a nickname before following someone."); return; }
    const current = connection.following.some(({ id }) => id === contact.id);
    perform(() => toggleFollow(uid, contact.id, current), current ? "Unfollowed." : "Following. You can chat after they follow you back.");
  }

  function changeBlock(contact) {
    const isBlocked = blockedIds.has(contact.id);
    const isFollowing = connection.following.some(({ id }) => id === contact.id);
    perform(() => setMemberBlock(uid, contact.id, isBlocked, isFollowing), isBlocked ? "Member unblocked." : "Member blocked.");
  }

  function send(event) {
    event.preventDefault();
    if (!ready || selectedBlocked) return;
    const form = event.currentTarget;
    const text = new FormData(form).get("message").trim();
    if (!text) return;
    perform(async () => {
      nearLatest.current = true;
      await sendPrivateMessage({ sender: uid, recipient: selectedId, senderName: profile.name, recipientName: memberName, text });
      form.reset();
    }, "Message sent.");
  }

  function share(event) {
    event.preventDefault();
    if (!ready || selectedBlocked) return;
    const routine = routines.find((item) => item.id === routineId);
    if (!routine) return;
    const form = event.currentTarget;
    const description = new FormData(form).get("description").trim();
    perform(async () => {
      nearLatest.current = true;
      await sendPrivateMessage({
        sender: uid, recipient: selectedId, senderName: profile.name, recipientName: memberName,
        text: "Shared a workout.", routine: sharedRoutine(routine, description || routine.description || ""),
      });
      form.reset();
      setRoutineId("");
    }, "Workout sent.");
  }

  function addWorkout(item) {
    try {
      setWorkoutFeedback({ id: item.id, text: importRoutine(item.routine, { source: "message:" + item.id }) });
    } catch (error) {
      setWorkoutFeedback({ id: item.id, text: error.message || "This workout could not be added." });
    }
  }

  return <main className="social-page">
    <div className="social-page-heading">
      <h1>{view === "messages" ? "Messages" : "People"}</h1>
      {openActivity && <button type="button" className="secondary social-icon-button" onClick={openActivity}>Friends activity <ArrowForwardRounded aria-hidden="true" /></button>}
    </div>
    <div className="social-view-tabs" role="group" aria-label="Social views">
      <button type="button" className="secondary social-icon-button" aria-pressed={view === "people"} onClick={() => setView("people")}>
        <GroupsRounded aria-hidden="true" />People
      </button>
      <button type="button" className="secondary social-icon-button" aria-pressed={view === "messages"} onClick={() => setView("messages")}>
        <ForumOutlined aria-hidden="true" />Messages
      </button>
    </div>
    <p className="social-status" role="status">{status}</p>
    {view === "people" ? <>
      {inviteTools && <div className="social-invite-tools">
        {typeof inviteTools === "function" ? inviteTools({ profile, profileLoading, connection, selectContact }) : inviteTools}
      </div>}
      <section className="panel social-overview" aria-labelledby="social-profile-title">
        <div className="social-profile-identity">
          <Avatar name={profile?.name} large />
          <div>
            <h2 id="social-profile-title">{profile?.name ?? "Your profile"}</h2>
            <p>{profile ? "Your connections and messages" : "Set a nickname to connect with people you know."}</p>
          </div>
        </div>
        <div className="social-counts" role="group" aria-label="Connection lists">
          {groups.map(([key, label]) => <button type="button" className="secondary" key={key} aria-pressed={group === key}
            onClick={() => openGroup(key)}>
            <strong>{connection.loading ? "—" : connection[key].length}</strong>
            <span>{label}</span>
          </button>)}
        </div>
      </section>
      <section className="panel social-connections" aria-labelledby="social-list-title">
          <div className="social-list-heading">
            <h2 id="social-list-title" ref={listHeading} tabIndex={-1}>{listName}</h2>
            <button type="button" className="secondary social-icon-button" aria-expanded={managing} aria-controls="social-controls"
              onClick={() => setManaging((previous) => !previous)}>
              <PersonAddAlt1Rounded aria-hidden="true" /> {profile ? "Connect" : "Set up"}
            </button>
          </div>
          {connection.loading && <p>Loading connections…</p>}
          {connection.error && <p role="alert">{connection.error}</p>}
          {roster.length > 0 && <label className="social-search">
            <SearchRounded aria-hidden="true" />
            <input type="search" aria-label={`Search ${listName.toLowerCase()}`} placeholder="Search by nickname" value={search}
              onChange={(event) => setSearch(event.target.value)} />
          </label>}
          {!connection.loading && !connection.error && !matches.length && <div className="social-empty">
            <span className="social-empty-icon" aria-hidden="true"><GroupsRounded /></span>
            <strong>{roster.length ? "No matching names" : group === "blocked" ? "No blocked members" : `No ${listName.toLowerCase()} yet`}</strong>
            {group === "friends" && !roster.length && <p>When you follow each other, you’ll appear here as friends.</p>}
            {group === "following" && !roster.length && <p>Use a contact code to follow someone you know.</p>}
          </div>}
          <ul className="social-roster">
            {matches.map((contact) => {
              const label = contactName(names, contact);
              const following = connection.following.some(({ id }) => id === contact.id);
              return <li key={contact.id}>
                <button type="button" className="social-contact" aria-pressed={selectedId === contact.id} onClick={() => selectContact(contact)}>
                  <Avatar name={label} /><strong>{label}</strong>
                </button>
                {group === "blocked"
                  ? <button type="button" className="secondary" disabled={!canManage} onClick={() => changeBlock(contact)}>Unblock</button>
                  : group === "followers" && !following
                    ? <button type="button" className="secondary social-follow-back" disabled={!canManage} onClick={() => changeFollow(contact)}>Follow back</button>
                    : friendIds.has(contact.id)
                      ? <button type="button" className="secondary" aria-label={`Message ${label}`} onClick={() => selectContact(contact)}>Message</button>
                      : null}
              </li>;
            })}
          </ul>
          <div className="social-controls" id="social-controls" hidden={!managing}>
            <h3>Profile and contact codes</h3>
            {profileLoading && <p>Loading your social profile…</p>}
            {profileError && <p role="alert">{profileError}</p>}
            {!profileLoading && !profileError && <>
              <form className="social-code" key={profile?.name ?? ""} onSubmit={saveProfile}>
                <label>Your nickname<input name="name" placeholder="Choose a nickname" defaultValue={profile?.name ?? ""} maxLength={80} required /></label>
                <button type="submit" className="secondary" disabled={working}>Save nickname</button>
              </form>
              {profile && <>
                <div className="social-code">
                  <label>Your contact code<input type="text" readOnly value={uid} onFocus={(event) => event.target.select()} /></label>
                  <button type="button" className="secondary" disabled={working} onClick={() => perform(
                    () => navigator.clipboard.writeText(uid), "Contact code copied."
                  )}>Copy code</button>
                </div>
                <p>Share your contact code with people you know.</p>
                <form className="social-code" onSubmit={lookup}>
                  <label>Their contact code<input name="code" maxLength={128} required /></label>
                  <button type="submit" className="secondary" disabled={working}>Find person</button>
                </form>
              </>}
            </>}
            <button type="button" className="secondary social-blocked" aria-pressed={group === "blocked"} onClick={() => openGroup(group === "blocked" ? "friends" : "blocked")}>
              {group === "blocked" ? "Back to friends" : "View blocked members"}
            </button>
          </div>
      </section>
    </> : <div className={selection ? "social-layout social-inbox has-selection" : "social-layout social-inbox"}>
      <section className="panel social-inbox-sidebar" aria-labelledby="social-inbox-title">
        <h2 id="social-inbox-title" ref={inboxHeading} tabIndex={-1}>Inbox</h2>
        <label className="social-search">
          <SearchRounded aria-hidden="true" />
          <input type="search" aria-label="Search conversations and friends" placeholder="Search conversations and friends"
            value={inboxSearch} onChange={(event) => setInboxSearch(event.target.value)} />
        </label>
        {connection.error && <p role="alert">{connection.error}</p>}
        {!selection && messages.error && <p role="alert">{messages.error}</p>}
        {messages.loading || connection.loading ? <p>Loading conversations…</p> : null}
        <InboxList heading="Recent conversations" contacts={threads} selectedId={selectedId} uid={uid} names={names} onSelect={selectContact} />
        <InboxList heading="Friends" contacts={availableFriends} selectedId={selectedId} uid={uid} names={names} onSelect={selectContact} />
        {!messages.loading && !messages.error && !connection.loading && !connection.error && !threads.length && !availableFriends.length && <>
          <p>{inboxSearch ? "No matching conversations or friends." : "Add a friend to start a direct conversation."}</p>
          {!inboxSearch && <button type="button" className="secondary" onClick={() => setView("people")}>Open People</button>}
        </>}
      </section>
      <section className="panel social-chat" aria-labelledby="social-chat-title">
        <h2 id="social-chat-title" ref={chatHeading} tabIndex={-1}>
          <ForumOutlined aria-hidden="true" /><span>Conversation</span>
        </h2>
        {selection && messages.error && <p role="alert">{messages.error}</p>}
        {selection ? <>
          <button type="button" className="secondary social-icon-button social-back-to-inbox" onClick={backToInbox}>
            <ArrowBackRounded aria-hidden="true" />Back to inbox
          </button>
          <header className="social-chat-heading">
            <div className="social-chat-person">
              <Avatar name={memberName} />
              <h3>{memberName}</h3>
            </div>
            <div className="actions">
              {!selectedBlocked && <button type="button" className="secondary" disabled={!canManage} onClick={() => changeFollow(selection)}>
                {followsSelected ? "Unfollow" : "Follow"}
              </button>}
              <button type="button" className="secondary" disabled={!canManage} onClick={() => changeBlock(selection)}>
                {selectedBlocked ? "Unblock member" : "Block member"}
              </button>
            </div>
          </header>
          {messages.loading && <p>Loading messages…</p>}
          {!messages.loading && !messages.error && !thread.length && <p>No messages yet.</p>}
          {thread.length > 0 && <ul ref={chatHistory} className="social-messages" aria-label="Conversation" onScroll={(event) => {
            const list = event.currentTarget;
            nearLatest.current = list.scrollHeight - list.scrollTop - list.clientHeight < 40;
          }}>
            {thread.map((item) => {
              const outgoing = item.sender === uid;
              return <li key={item.id} className={outgoing ? "sent" : undefined}>
                <small>{outgoing ? "You" : memberName} · {formatMessageDate(item.created)}</small>
                {item.text && <p>{item.text}</p>}
                {item.routine && <div className="social-workout">
                  <strong>{item.routine.name}</strong>
                  {item.routine.description && <p>{item.routine.description}</p>}
                  <small>{item.routine.exercises?.length ?? 0} exercises</small>
                  {!outgoing && <button type="button" className="secondary" onClick={() => addWorkout(item)}>Add to my workouts</button>}
                  {workoutFeedback?.id === item.id && <p role="status">{workoutFeedback.text}</p>}
                </div>}
              </li>;
            })}
          </ul>}
          {selectedBlocked ? <p>Messages are paused for this member.</p>
            : !profile ? <>
              <p>Save a nickname to send messages and workouts.</p>
              <button type="button" className="secondary" onClick={() => { setManaging(true); setView("people"); }}>Set up profile</button>
            </>
              : !ready ? <p>Follow each other to send messages or workouts.</p> : <>
                <form className="stack social-composer" key={selectedId} onSubmit={send}>
                  <label>Write a message<textarea rows={2} name="message" required maxLength={1200} /></label>
                  <button type="submit" className="social-icon-button" disabled={working}>Send message <SendRounded aria-hidden="true" /></button>
                </form>
                {(routines.length > 0 || initialRoutine) && <details className="social-share" open={initialRoutine && routineId ? true : undefined}>
                  <summary>Share a workout</summary>
                  <form className="stack" key={selectedId} onSubmit={share}>
                    <label>Saved workout<select value={routineId} onChange={(event) => setRoutineId(event.target.value)} required>
                      <option value="">Choose a workout</option>
                      {routines.map((routine) => <option key={routine.id} value={routine.id}>{routine.name}</option>)}
                    </select></label>
                    {routineId && <label>Add a short description (optional)<textarea name="description" rows={2} maxLength={240} /></label>}
                    <button type="submit" className="secondary" disabled={working || !routineId}>Send workout</button>
                  </form>
                </details>}
              </>}
        </> : <div className="social-empty social-empty-chat">
          <span className="social-empty-icon" aria-hidden="true"><ForumOutlined /></span>
          <strong>{routineId ? "Send a workout" : "Your conversations"}</strong>
          <p>{routineId ? "Choose a friend to send this workout." : "Choose a friend to open a private conversation."}</p>
        </div>}
      </section>
    </div>}
  </main>;
}
