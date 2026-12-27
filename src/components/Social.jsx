import { useEffect, useRef, useState } from "react";
import ArrowBackRounded from "@mui/icons-material/ArrowBackRounded";
import ArrowUpwardRounded from "@mui/icons-material/ArrowUpwardRounded";
import FitnessCenterRounded from "@mui/icons-material/FitnessCenterRounded";
import ForumOutlined from "@mui/icons-material/ForumOutlined";
import GroupsRounded from "@mui/icons-material/GroupsRounded";
import MoreHorizRounded from "@mui/icons-material/MoreHorizRounded";
import PersonOutlineRounded from "@mui/icons-material/PersonOutlineRounded";
import SearchRounded from "@mui/icons-material/SearchRounded";
import { sharedRoutine } from "../data/sharedRoutines";
import {
  claimUsername, findMember, sendPrivateMessage, setMemberBlock, toggleFollow, useConnections, useMemberProfile, useMessages,
  useUsername, writeMemberProfile,
} from "../data/social";
import FriendInvite from "./FriendInvite";
import ReportSheet from "./ReportSheet";
import SharedWorkoutTargets from "./SharedWorkoutTargets";
import Sheet from "./Sheet";
import "./Social.css";

const groups = [
  ["friends", "Friends"],
  ["followers", "Followers"],
  ["following", "Following"],
];
const fallbackName = "Gym member";
const messageDate = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
const messageTime = new Intl.DateTimeFormat(undefined, { timeStyle: "short" });

function formatMessageDate(created) {
  const date = new Date(created);
  if (Number.isNaN(date.getTime())) return "";
  return (date.toDateString() === new Date().toDateString() ? messageTime : messageDate).format(date);
}

// Read markers stay on this device. Firestore only stores the messages themselves.
const seenKey = (uid) => "gymfit:seen:" + uid;
function readSeen(uid) {
  try {
    return JSON.parse(localStorage.getItem(seenKey(uid))) ?? {};
  } catch {
    return {};
  }
}

function lastMessagePreview(message, uid) {
  const caption = message.routine ? "Shared " + message.routine.name : message.text;
  return (message.sender === uid ? "You: " : "") + caption;
}

function InboxList({ heading, contacts, selectedId, uid, names, seen, onSelect }) {
  if (!contacts.length) return null;
  return <section className="social-inbox-list" aria-label={heading}>
    <h3>{heading}</h3>
    <ul className="social-roster">
      {contacts.map((contact) => {
        const label = contactName(names, contact);
        const unread = contact.message && contact.message.sender !== uid && contact.message.created > (seen[contact.id] ?? 0);
        return <li key={contact.id}>
          <button type="button" className={"social-contact" + (unread ? " is-unread" : "")} aria-pressed={selectedId === contact.id}
            onClick={() => onSelect(contact)}>
            <Avatar name={label} />
            <span className="social-inbox-contact">
              <strong>{label}</strong>
              {unread && <span className="sr-only">Unread message.</span>}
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
  user, routines, view, initialContact, initialRoutine, importRoutine, openMessages, openPeople, inviteToken, dismissInvite,
}) {
  const uid = user.uid;
  const connection = useConnections(user);
  const { profile, loading: profileLoading, error: profileError } = useMemberProfile(uid);
  const handle = useUsername(uid);
  const messages = useMessages(uid);
  const [seen, setSeen] = useState(() => readSeen(uid));
  const [group, setGroup] = useState("friends");
  const [search, setSearch] = useState("");
  const [inboxSearch, setInboxSearch] = useState("");
  const [found, setFound] = useState(null);
  const [editing, setEditing] = useState(false);
  const [sharing, setSharing] = useState(Boolean(initialRoutine));
  const [memberOptions, setMemberOptions] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [draft, setDraft] = useState("");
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

  const lastMessage = thread.at(-1);
  const lastMessageId = lastMessage?.id;
  const lastCreated = lastMessage?.created ?? 0;

  useEffect(() => {
    if (nearLatest.current && chatHistory.current) chatHistory.current.scrollTop = chatHistory.current.scrollHeight;
  }, [lastMessageId, selectedId]);

  // The keyboard makes the conversation shorter. Keep the latest message in view.
  useEffect(() => {
    const list = chatHistory.current;
    if (!list || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (nearLatest.current) list.scrollTop = list.scrollHeight;
    });
    observer.observe(list);
    return () => observer.disconnect();
  }, [selectedId, view]);

  useEffect(() => {
    if (view !== "messages" || !selectedId) return;
    nearLatest.current = true;
    chatHeading.current?.focus({ preventScroll: true });
  }, [selectedId, view]);

  // Opening a conversation, or getting a message while it's open, marks it as read.
  useEffect(() => {
    if (view !== "messages" || !selectedId || !lastCreated) return;
    const next = { ...readSeen(uid), [selectedId]: lastCreated };
    try {
      localStorage.setItem(seenKey(uid), JSON.stringify(next));
    } catch {
      // Unread dots reset on reload when browser storage is blocked.
    }
  }, [view, selectedId, lastCreated, uid]);

  function selectContact(contact) {
    if (view === "messages") {
      setSelection(contact);
      setDraft("");
      setStatus("");
    } else openMessages(contact);
  }

  function backToInbox() {
    setSelection(null);
    setStatus("");
    setSeen(readSeen(uid));
    requestAnimationFrame(() => inboxHeading.current?.focus());
  }

  function openGroup(next) {
    setGroup(next);
    setSearch("");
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
    const fields = new FormData(event.currentTarget);
    const nickname = fields.get("name").trim();
    const username = fields.get("username").trim();
    if (!nickname) return;
    perform(async () => {
      if (nickname !== profile?.name) await writeMemberProfile(uid, nickname);
      if (username && username.replace(/^@/, "").toLowerCase() !== handle) {
        try {
          await claimUsername(uid, username);
        } catch (error) {
          if (error.code !== "permission-denied") throw error;
          throw new Error("Nickname saved. Usernames aren’t switched on for this project yet.", { cause: error });
        }
      }
      setEditing(false);
    }, "Profile saved.");
  }

  function lookup(event) {
    event.preventDefault();
    const text = new FormData(event.currentTarget).get("code");
    setFound(null);
    perform(async () => {
      const result = await findMember(text);
      if (result.id === uid) throw new Error("That’s you. Share your username or invite link with a friend.");
      setFound(result);
    });
  }

  function changeFollow(contact) {
    if (!profile?.name) { setStatus("Save a nickname before following someone."); return; }
    const current = connection.following.some(({ id }) => id === contact.id);
    perform(() => toggleFollow(uid, contact.id, current), current ? "Unfollowed." : "Following. You can message each other once they follow you back.");
  }

  function changeBlock(contact) {
    const isBlocked = blockedIds.has(contact.id);
    const isFollowing = connection.following.some(({ id }) => id === contact.id);
    perform(() => setMemberBlock(uid, contact.id, isBlocked, isFollowing), isBlocked ? "Member unblocked." : "Member blocked.");
  }

  function send(event) {
    event.preventDefault();
    if (!ready || selectedBlocked) return;
    const text = draft.trim();
    if (!text) return;
    perform(async () => {
      nearLatest.current = true;
      await sendPrivateMessage({ sender: uid, recipient: selectedId, senderName: profile.name, recipientName: memberName, text });
      setDraft("");
    });
  }

  function share(event) {
    event.preventDefault();
    if (!ready || selectedBlocked) return;
    const routine = routines.find((item) => item.id === routineId);
    if (!routine) return;
    const description = new FormData(event.currentTarget).get("description").trim();
    perform(async () => {
      nearLatest.current = true;
      await sendPrivateMessage({
        sender: uid, recipient: selectedId, senderName: profile.name, recipientName: memberName,
        text: "Shared a workout.", routine: sharedRoutine(routine, description || routine.description || ""),
      });
      setRoutineId("");
      setSharing(false);
    }, "Workout sent.");
  }

  function addWorkout(item) {
    try {
      setWorkoutFeedback({ id: item.id, text: importRoutine(item.routine, { source: "message:" + item.id }) });
    } catch (error) {
      setWorkoutFeedback({ id: item.id, text: error.message || "This workout could not be added." });
    }
  }

  if (view === "people") return <main className="social-page">
    <h1>People</h1>
    <section className="panel social-overview" aria-label="Your social profile">
      <div className="social-profile-identity">
        <Avatar name={profile?.name} large />
        <div>
          <h2>{profileLoading ? "Loading…" : profile?.name ?? "Set up your profile"}</h2>
          <p>{handle ? "@" + handle : profile ? "Add a username so friends can find you" : "Pick a nickname to connect with friends"}</p>
        </div>
      </div>
      <button type="button" className={profile ? "secondary" : undefined} disabled={profileLoading || Boolean(profileError)} onClick={() => setEditing(true)}>{profile ? "Edit" : "Set up"}</button>
    </section>
    {profileError && <p role="alert">{profileError}</p>}
    <p className="social-status" role="status">{editing ? "" : status}</p>

    <form className="social-find" onSubmit={lookup}>
      <label className="social-search">
        <SearchRounded aria-hidden="true" />
        <input type="search" name="code" aria-label="Find someone by username, contact code, or invite link" placeholder="@username or invite link" required
          autoCapitalize="none" autoCorrect="off" spellCheck="false" />
      </label>
      <button type="submit" disabled={working}>Find</button>
    </form>
    {found && <div className="panel social-found">
      <Avatar name={found.name} /><strong>{found.name}</strong>
      {connection.following.some(({ id }) => id === found.id)
        ? <button type="button" className="secondary" onClick={() => selectContact(found)}>{friendIds.has(found.id) ? "Message" : "View"}</button>
        : <button type="button" disabled={!canManage} onClick={() => changeFollow(found)}>Follow</button>}
    </div>}

    <FriendInvite user={user} profile={profile} profileLoading={profileLoading} connection={connection}
      selectContact={selectContact} incoming={inviteToken} dismiss={dismissInvite} />

    <section className="panel social-connections" aria-label="Connections">
      <div className="tab-row" role="group" aria-label="Connection lists">
        {groups.map(([key, label]) => <button type="button" key={key} aria-pressed={group === key} onClick={() => openGroup(key)}>
          {label} <span>{connection.loading ? "" : connection[key].length}</span></button>)}
      </div>
      {connection.loading && <p>Loading connections…</p>}
      {connection.error && <p role="alert">{connection.error}</p>}
      {roster.length > 6 && <label className="social-search">
        <SearchRounded aria-hidden="true" />
        <input type="search" aria-label={`Search ${listName.toLowerCase()}`} placeholder="Search by nickname" value={search}
          onChange={(event) => setSearch(event.target.value)} />
      </label>}
      {!connection.loading && !connection.error && !matches.length && <div className="empty-state">
        <GroupsRounded aria-hidden="true" />
        <h3>{roster.length ? "No matching names" : group === "blocked" ? "No blocked members" : `No ${listName.toLowerCase()} yet`}</h3>
        {group === "friends" && !roster.length && <p>People you follow who follow you back show up here.</p>}
        {group === "following" && !roster.length && <p>Search for a username above, or send an invite link.</p>}
      </div>}
      <ul className="social-roster">
        {matches.map((contact) => {
          const label = contactName(names, contact);
          const following = connection.following.some(({ id }) => id === contact.id);
          return <li key={contact.id}>
            <button type="button" className="social-contact" onClick={() => selectContact(contact)}>
              <Avatar name={label} /><strong>{label}</strong>
            </button>
            {group === "blocked"
              ? <button type="button" className="secondary" disabled={!canManage} onClick={() => changeBlock(contact)}>Unblock</button>
              : group === "followers" && !following
                ? <button type="button" disabled={!canManage} aria-label={`Follow ${label} back`} onClick={() => changeFollow(contact)}>Follow back</button>
                : friendIds.has(contact.id)
                  ? <button type="button" className="secondary" aria-label={`Message ${label}`} onClick={() => selectContact(contact)}>Message</button>
                  : <button type="button" className="secondary" aria-label={`Unfollow ${label}`} disabled={!canManage} onClick={() => changeFollow(contact)}>Following</button>}
          </li>;
        })}
      </ul>
      <button type="button" className="ghost social-blocked" onClick={() => openGroup(group === "blocked" ? "friends" : "blocked")}>
        {group === "blocked" ? "Back to friends" : "Blocked members"}
      </button>
    </section>

    {editing && <Sheet title="Social profile" onClose={() => { setEditing(false); setStatus(""); }}>
      <form className="stack" onSubmit={saveProfile}>
        <label>Nickname<input name="name" defaultValue={profile?.name ?? user.displayName ?? ""} maxLength={80} required /></label>
        <label>Username (optional)<input name="username" defaultValue={handle} maxLength={21} placeholder="lift_with_sam" autoCapitalize="none" autoCorrect="off" spellCheck="false" /></label>
        <p className="muted">Friends can find you by typing your exact username. Members can’t browse a list of people.</p>
        {status && <p role="alert">{status}</p>}
        <button type="submit" disabled={working}>{working ? "Saving…" : "Save profile"}</button>
      </form>
      <h3>Contact code</h3>
      <p className="muted code-text">{uid}</p>
      <button type="button" className="secondary" onClick={() => perform(() => navigator.clipboard.writeText(uid), "Contact code copied.")}>Copy code</button>
    </Sheet>}
  </main>;

  return <main className="social-page">
    <div className={selection ? "social-layout has-selection" : "social-layout"}>
      <section className="social-inbox-sidebar" aria-labelledby="social-inbox-title">
        <h1 id="social-inbox-title" ref={inboxHeading} tabIndex={-1}>Messages</h1>
        <p className="social-status" role="status">{selection ? "" : status}</p>
        {routineId && !selection && <p className="panel">Choose a friend to send this workout to.</p>}
        <label className="social-search">
          <SearchRounded aria-hidden="true" />
          <input type="search" aria-label="Search conversations and friends" placeholder="Search conversations"
            value={inboxSearch} onChange={(event) => setInboxSearch(event.target.value)} />
        </label>
        {connection.error && <p role="alert">{connection.error}</p>}
        {!selection && messages.error && <p role="alert">{messages.error}</p>}
        {messages.loading || connection.loading ? <p role="status">Loading conversations…</p> : null}
        <InboxList heading="Conversations" contacts={threads} selectedId={selectedId} uid={uid} names={names} seen={seen} onSelect={selectContact} />
        <InboxList heading="Friends" contacts={availableFriends} selectedId={selectedId} uid={uid} names={names} seen={seen} onSelect={selectContact} />
        {!messages.loading && !messages.error && !connection.loading && !connection.error && !threads.length && !availableFriends.length && <div className="panel empty-state">
          <ForumOutlined aria-hidden="true" />
          <h2>{inboxSearch ? "No matches" : "No conversations yet"}</h2>
          <p>{inboxSearch ? "Try another name." : "Once you and a friend follow each other, you can message here."}</p>
          {!inboxSearch && <button type="button" onClick={openPeople}>Find people</button>}
        </div>}
      </section>

      <section className="social-chat" aria-label="Conversation">
        {selection ? <>
          <header className="social-chat-heading">
            <button type="button" className="ghost icon-button social-back-to-inbox" aria-label="Back to messages" onClick={backToInbox}><ArrowBackRounded aria-hidden="true" /></button>
            <Avatar name={memberName} />
            <h2 ref={chatHeading} tabIndex={-1}>{memberName}</h2>
            <button type="button" className="ghost icon-button" aria-label={"Options for " + memberName} onClick={() => setMemberOptions(true)}><MoreHorizRounded aria-hidden="true" /></button>
          </header>
          {messages.error && <p role="alert">{messages.error}</p>}
          <ul ref={chatHistory} className="social-messages" aria-label="Messages" onScroll={(event) => {
            const list = event.currentTarget;
            nearLatest.current = list.scrollHeight - list.scrollTop - list.clientHeight < 40;
          }}>
            {messages.loading && <li className="social-note">Loading messages…</li>}
            {!messages.loading && !messages.error && !thread.length && <li className="social-note">No messages yet. Say hi.</li>}
            {thread.map((item, index) => {
              const outgoing = item.sender === uid;
              const before = thread[index - 1];
              const newBlock = !before || before.sender !== item.sender || item.created - before.created > 20 * 60000;
              return <li key={item.id} className={(outgoing ? "sent" : "received") + (newBlock ? " starts" : "")}>
                {newBlock && <small>{outgoing ? "You" : memberName} · {formatMessageDate(item.created)}</small>}
                {item.text && !(item.routine && item.text === "Shared a workout.") && <p>{item.text}</p>}
                {item.routine && <div className="social-workout">
                  <strong><FitnessCenterRounded aria-hidden="true" />{item.routine.name}</strong>
                  {item.routine.description && <span>{item.routine.description}</span>}
                  <SharedWorkoutTargets routine={item.routine} />
                  {!outgoing && <button type="button" onClick={() => addWorkout(item)}>Save to my routines</button>}
                  {workoutFeedback?.id === item.id && <span role="status">{workoutFeedback.text}</span>}
                </div>}
              </li>;
            })}
          </ul>
          <div className="social-compose-area">
            <p className="social-status" role="status">{status}</p>
            {selectedBlocked ? <p>You blocked this member, so messages are paused.</p>
              : !profileLoading && !profile ? <div className="actions"><span>Set a nickname to send messages.</span>
                <button type="button" className="secondary" onClick={openPeople}>Set up profile</button></div>
                : connection.loading || profileLoading ? null
                  : !ready ? <div className="actions"><span>You can message once you follow each other.</span>
                    {!followsSelected && <button type="button" disabled={!canManage} onClick={() => changeFollow(selection)}>Follow</button>}</div>
                    : <form className="social-composer" onSubmit={send}>
                      <button type="button" className="secondary icon-button" aria-label="Share a workout" onClick={() => setSharing(true)}><FitnessCenterRounded aria-hidden="true" /></button>
                      <textarea rows={1} value={draft} aria-label={"Message " + memberName} placeholder="Message" maxLength={1200}
                        onChange={(event) => setDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && window.matchMedia("(pointer: fine)").matches) send(event);
                        }} />
                      <button type="submit" className="icon-button" aria-label="Send message" disabled={working || !draft.trim()}><ArrowUpwardRounded aria-hidden="true" /></button>
                    </form>}
          </div>
        </> : <div className="empty-state social-empty-chat">
          <ForumOutlined aria-hidden="true" />
          <h2>{routineId ? "Send a workout" : "Pick a conversation"}</h2>
          <p>{routineId ? "Choose a friend to send it to." : "Only you and the other person can read direct messages."}</p>
        </div>}
      </section>
    </div>

    {sharing && selection && ready && !selectedBlocked && <Sheet title="Share a workout" onClose={() => setSharing(false)}>
      {routines.length ? <form className="stack" onSubmit={share}>
        <label>Saved routine<select value={routineId} onChange={(event) => setRoutineId(event.target.value)} required>
          <option value="">Choose a routine</option>
          {routines.map((routine) => <option key={routine.id} value={routine.id}>{routine.name}</option>)}
        </select></label>
        {routines.some((routine) => routine.id === routineId) && <SharedWorkoutTargets routine={routines.find((routine) => routine.id === routineId)} />}
        <label>Note (optional)<textarea name="description" rows={2} maxLength={240} /></label>
        {status && <p role="status">{status}</p>}
        <button type="submit" disabled={working || !routineId}>{working ? "Sending…" : "Send workout"}</button>
      </form> : <p>Save a routine in Workouts first, then share it here.</p>}
    </Sheet>}

    {memberOptions && selection && <Sheet title={memberName} onClose={() => setMemberOptions(false)}>
      <div className="menu-list">
        {!selectedBlocked && <button type="button" disabled={!canManage} onClick={() => { setMemberOptions(false); changeFollow(selection); }}>{followsSelected ? "Unfollow" : "Follow"}</button>}
        <button type="button" className="is-danger" disabled={!canManage} onClick={() => { setMemberOptions(false); changeBlock(selection); }}>{selectedBlocked ? "Unblock member" : "Block member"}</button>
        <button type="button" className="is-danger" onClick={() => { setMemberOptions(false); setReporting(true); }}>Report member</button>
        {!selectedBlocked && <p>Blocking stops messages, workout shares, and follows in both directions.</p>}
      </div>
    </Sheet>}
    {reporting && selection && <ReportSheet uid={uid} isFollowing={followsSelected} onClose={() => setReporting(false)}
      target={{ kind: "member", path: "memberProfiles/" + selectedId, owner: selectedId, name: memberName }} />}
  </main>;
}
