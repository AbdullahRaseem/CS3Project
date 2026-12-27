import { useState } from "react";
import AddRounded from "@mui/icons-material/AddRounded";
import ArticleOutlined from "@mui/icons-material/ArticleOutlined";
import FitnessCenterRounded from "@mui/icons-material/FitnessCenterRounded";
import GroupsOutlined from "@mui/icons-material/GroupsOutlined";
import LockOutlined from "@mui/icons-material/LockOutlined";
import { postActivity, removeActivity, useFriendActivity } from "../data/friendActivity";
import { useConnections, useMemberProfile } from "../data/social";
import FriendChallenges from "./FriendChallenges";
import ReportSheet from "./ReportSheet";
import SharedWorkoutTargets from "./SharedWorkoutTargets";
import "./FriendActivity.css";

const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const pageSize = 10;

function Initials({ name }) {
  return <span className="activity-avatar" aria-hidden="true">
    {name.trim().split(/\s+/u).slice(0, 2).map((part) => [...part][0]).join("").toLocaleUpperCase()}
  </span>;
}

export default function FriendActivity({ user, data, update, today, routines, openPeople, importRoutine, initialRoutine }) {
  const { friends, blocked, loading: connectionsLoading, error: connectionError } = useConnections(user);
  const { profile, loading: profileLoading, error: profileError } = useMemberProfile(user.uid);
  const activity = useFriendActivity(user.uid, friends);
  const [mode, setMode] = useState("all");
  const [composing, setComposing] = useState(Boolean(initialRoutine));
  const [working, setWorking] = useState(false);
  const [visible, setVisible] = useState(pageSize);
  const [status, setStatus] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [reporting, setReporting] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const names = new Map(friends.map(({ id, name }) => [id, name]));
  const posts = activity.posts.filter((post) => mode === "all" || (mode === "mine" ? post.author === user.uid : post.author !== user.uid));

  async function publish(event) {
    event.preventDefault();
    if (working) return;
    const { caption, workout } = Object.fromEntries(new FormData(event.currentTarget));
    const routine = routines.find((item) => item.id === workout);
    setWorking(true);
    setStatus("");
    try {
      await postActivity(user.uid, caption, routine);
      setMode("all");
      setVisible(pageSize);
      setComposing(false);
      setStatus("Posted to your friends.");
    } catch (error) {
      setStatus(error.code === "permission-denied" ? "Couldn’t post. You may not have permission. Try again later." : error.message);
    } finally {
      setWorking(false);
    }
  }

  async function remove(post) {
    try {
      await removeActivity(user.uid, post.id);
      setDeleting(null);
      setStatus("Post deleted.");
    } catch {
      setFeedback({ id: post.id, text: "Couldn’t delete this post. Try again." });
    }
  }

  function save(post) {
    try {
      setFeedback({
        id: post.id,
        text: importRoutine(post.routine, { source: "activity:" + post.author + ":" + post.id }),
      });
    } catch (error) {
      setFeedback({ id: post.id, text: error.message });
    }
  }

  return <main className="activity-page">
    <header className="activity-header">
      <h1>Activity</h1>
      <button type="button" className="activity-icon-button" onClick={() => {
        if (profile) setComposing((previous) => !previous);
        else openPeople();
      }} disabled={profileLoading || Boolean(profileError)} aria-expanded={Boolean(profile && composing)}>
        <AddRounded aria-hidden="true" />{profile ? composing ? "Close" : "New post" : "Set up profile"}
      </button>
    </header>

    {composing && profile && <form id="activity-composer" className="panel stack activity-composer" onSubmit={publish}>
      <label>Post caption<textarea name="caption" maxLength={500} rows={3} placeholder="Share a training update…" /></label>
      {routines.length > 0 && <label>Attach a saved workout (optional)<select name="workout" defaultValue={initialRoutine ?? ""}>
        <option value="">No workout attached</option>
        {routines.map((routine) => <option key={routine.id} value={routine.id}>{routine.name}</option>)}
      </select></label>}
      <div className="activity-composer-footer">
        <span><LockOutlined aria-hidden="true" />Visible to mutual friends</span>
        <button type="submit" disabled={working}>{working ? "Posting…" : "Post to friends"}</button>
      </div>
    </form>}

    {!connectionsLoading && !connectionError && <FriendChallenges uid={user.uid} friends={friends} blocked={blocked} data={data} update={update} today={today} />}

    <div className="activity-tabs" role="group" aria-label="Activity filters">
      {[["all", "All updates"], ["friends", "Friends"], ["mine", "My posts"]].map(([key, label]) => (
        <button type="button" className="secondary" key={key} aria-pressed={mode === key}
          onClick={() => { setMode(key); setVisible(pageSize); }}>{label}</button>
      ))}
    </div>
    {status && <p role="status">{status}</p>}
    {(connectionError || activity.error || profileError) && <p role="alert">{connectionError || activity.error || profileError}</p>}
    {!posts.length && (activity.loading || connectionsLoading) && <p role="status">Loading posts…</p>}
    {!posts.length && !activity.loading && !connectionsLoading && <section className="panel activity-empty">
      <span className="activity-empty-icon">{mode === "mine" ? <ArticleOutlined aria-hidden="true" /> : <GroupsOutlined aria-hidden="true" />}</span>
      <h2>{mode === "mine" ? "No posts of your own yet" : "No posts yet"}</h2>
      <p>{mode === "mine" ? "Share a training update or a saved workout." : friends.length
        ? "New posts from friends will appear here." : "When you and a friend follow each other, their posts show up here."}</p>
      {mode !== "mine" && <button type="button" className="secondary" onClick={() => openPeople()}>Find friends</button>}
    </section>}

    <div className="activity-feed">
      {posts.slice(0, visible).map((post) => {
        const own = user.uid === post.author;
        const name = own ? profile?.name ?? "You" : names.get(post.author) || "Gym member";
        const exercises = Array.isArray(post.routine?.exercises) ? post.routine.exercises : [];
        return <article className="panel activity-post" key={post.author + ":" + post.id}>
          <header className="activity-post-header">
            <Initials name={name} />
            <div className="activity-author">
              <strong>{own ? name : <button type="button" onClick={() => openPeople({ id: post.author, name })}>{name}</button>}</strong>
              {post.created && <time dateTime={post.created.toDate().toISOString()}>{dateTime.format(post.created.toDate())}</time>}
            </div>
            {!own && <button type="button" className="ghost activity-delete" aria-label={"Report " + name + "’s post"} onClick={() => setReporting({
              kind: "post", path: `friendActivity/${post.author}/posts/${post.id}`, owner: post.author, name,
            })}>Report</button>}
            {own && <button type="button" className="ghost activity-delete" onClick={() => setDeleting(post.id)} aria-label="Delete your post">Delete</button>}
          </header>
          {post.text && <p className="activity-caption">{post.text}</p>}
          {post.routine && <div className="activity-workout">
            <FitnessCenterRounded aria-hidden="true" />
            <div><h2>{post.routine.name}</h2>
              <p>{exercises.length} {exercises.length === 1 ? "exercise" : "exercises"}</p>
              {post.routine.description && <p>{post.routine.description}</p>}
              <SharedWorkoutTargets routine={post.routine} />
            </div>
            {!own && <button type="button" onClick={() => save(post)}>Save to my routines</button>}
          </div>}
          {own && deleting === post.id && <div className="actions activity-delete-confirm">
            <span>Delete this post?</span>
            <button type="button" onClick={() => remove(post)}>Delete post</button>
            <button type="button" className="secondary" onClick={() => setDeleting(null)}>Keep post</button>
          </div>}
          {feedback?.id === post.id && <p role="status">{feedback.text}</p>}
        </article>;
      })}
    </div>
    {posts.length > visible && <button type="button" className="secondary" onClick={() => setVisible((count) => count + pageSize)}>
      Show more posts
    </button>}
    {reporting && <ReportSheet uid={user.uid} target={reporting} isFollowing onClose={() => setReporting(null)} />}
  </main>;
}
