import { useEffect, useState } from "react";
import { collection, deleteDoc, doc, onSnapshot, query, where } from "firebase/firestore";
import ChatOutlined from "@mui/icons-material/ChatOutlined";
import AttachFileRounded from "@mui/icons-material/AttachFileRounded";
import AddRounded from "@mui/icons-material/AddRounded";
import ArticleOutlined from "@mui/icons-material/ArticleOutlined";
import FitnessCenterRounded from "@mui/icons-material/FitnessCenterRounded";
import ForumOutlined from "@mui/icons-material/ForumOutlined";
import GroupsOutlined from "@mui/icons-material/GroupsOutlined";
import MapOutlined from "@mui/icons-material/MapOutlined";
import PlaceOutlined from "@mui/icons-material/PlaceOutlined";
import RestaurantRounded from "@mui/icons-material/RestaurantRounded";
import { db } from "../firebase";
import { compactGymAddress, mergeGymLocations } from "../data/gymLocations";
import { publishGymItem } from "../data/gymSharing";
import { macroLabels, mealPlanMeals, mealPlanMacros, mealPlanPayload, recipeMacros } from "../data/mealPlans";
import { makeId, volume } from "../data/planner";
import { toggleFollow, useConnections, useMemberProfile } from "../data/social";
import GymMembers from "./GymMembers";
import CommunityChat from "./CommunityChat";
import { communityImageUrl, prepareCommunityImage, supportedImages } from "../data/communityImages";
import ReportSheet from "./ReportSheet";
import SharedWorkoutTargets from "./SharedWorkoutTargets";
import "./GymCommunities.css";

const postKinds = {
  post: { label: "Update", plural: "Updates", icon: ArticleOutlined },
  routine: { label: "Workout", plural: "Workouts", icon: FitnessCenterRounded, section: "routines", save: "Save to my routines" },
  mealPlan: { label: "Meal plan", plural: "Meal plans", icon: RestaurantRounded, section: "mealPlans", save: "Save meal plan" },
  recipe: { label: "Recipe", plural: "Recipes", icon: RestaurantRounded, section: "recipes", save: "Save recipe" },
};
const date = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
const pageSize = 12;

function useGymCollection(path, gymId) {
  const [snapshot, setSnapshot] = useState(null);
  useEffect(() => {
    if (gymId === "") return;
    const ref = collection(db, path);
    const source = gymId ? query(ref, where("gymId", "==", gymId)) : ref;
    return onSnapshot(source, (result) => {
      setSnapshot({ gymId, rows: result.docs.map((entry) => ({ ...entry.data(), id: entry.id })), error: "" });
    }, () => {
      setSnapshot({ gymId, rows: [], error: "Couldn’t load community data. Try reopening this page." });
    });
  }, [path, gymId]);
  return snapshot && snapshot.gymId === gymId
    ? snapshot
    : { rows: [], error: "", loading: gymId !== "" };
}

function publicPlaces(gyms, gym, directory) {
  const available = new Map([gym, ...gyms].filter((item) => item?.visibility === "Public").map((item) => [item.id, item]));
  return mergeGymLocations([...available.values()], directory).sort((a, b) => a.name.localeCompare(b.name));
}

export default function GymCommunities({ user, gym, gyms, data, update, openPeople, importRoutine, initialShare, openMap }) {
  const { rows: directory, error, loading } = useGymCollection("gymDirectory");
  const [selectedGym, setSelectedGym] = useState(initialShare?.gymId || (gym?.visibility === "Public" ? gym.id : ""));
  const [draft, setDraft] = useState(initialShare);
  const locations = publicPlaces(gyms, gym, directory);
  const activeGym = locations.find((item) => item.id === selectedGym) ?? locations[0];
  const activeAddress = activeGym ? compactGymAddress(activeGym) : "";
  const connections = useConnections(user);
  const { profile } = useMemberProfile(user.uid);

  return <main className="community-page">
    <header className="community-page-heading">
      <div>
        <h1>Communities</h1>
      </div>
      <button type="button" className="secondary community-icon-button" onClick={() => openMap(activeGym)}>
        <MapOutlined aria-hidden="true" />{activeGym ? "View on map" : "Find a gym"}
      </button>
    </header>
    {error && <p role="status">{error}</p>}
    {locations.length > 0 && <section className="panel community-location" aria-label="Community location">
      <div className="community-location-identity">
        <span className="community-location-mark"><PlaceOutlined aria-hidden="true" /></span>
        <div>
          <h2>{activeGym.name}</h2>
          {activeAddress && <p>{activeAddress}</p>}
        </div>
      </div>
      <label>Gym location
        <select value={activeGym.id} onChange={(event) => setSelectedGym(event.target.value)}>
          {locations.map((item) => <option key={item.id} value={item.id}>{item.name}{compactGymAddress(item) ? " · " + compactGymAddress(item) : ""}</option>)}
        </select>
      </label>
    </section>}
    {activeGym ? <GymCommunityBoard key={activeGym.id} gym={activeGym} user={user} data={data}
      update={update} profile={profile} openPeople={openPeople} importRoutine={importRoutine} connections={connections}
      initialShare={draft} onPost={() => setDraft(null)} />
      : <section className="panel community-empty">
        <GroupsOutlined aria-hidden="true" />
        <h2>{loading ? "Looking up gyms…" : "Choose a public gym"}</h2>
        {!loading && <p>Find a gym on the map to open its community.</p>}
      </section>}
  </main>;
}

function GymCommunityBoard({ gym, user, data, update, openPeople, importRoutine, initialShare, connections, profile, onPost }) {
  const feed = useGymCollection("gymPosts", gym.id);
  const [view, setView] = useState("feed");
  const [room, setRoom] = useState("");
  const [filter, setFilter] = useState("");
  const [followingOnly, setFollowingOnly] = useState(false);
  const [compose, setCompose] = useState(initialShare?.kind ?? "");
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [photoPreview, setPhotoPreview] = useState("");
  const [postedStatus, setPostedStatus] = useState("");
  const [postFeedback, setPostFeedback] = useState(null);
  const [reporting, setReporting] = useState(null);
  const [pending, setPending] = useState(false);
  const [visible, setVisible] = useState(pageSize);
  useEffect(() => () => { if (photoPreview) URL.revokeObjectURL(photoPreview); }, [photoPreview]);
  const followIds = new Set(connections.following.map((member) => member.id));
  const followerIds = new Set(connections.followers.map((member) => member.id));
  const blockedIds = new Set(connections.blocked.map((member) => member.id));
  const posts = feed.rows.filter((post) => post.item && !blockedIds.has(post.owner))
    .toSorted((a, b) => (b.created ?? 0) - (a.created ?? 0));
  const rooms = posts.filter((post) => post.kind === "community");
  const activeRoom = rooms.find((entry) => entry.id === room);
  const recent = posts.filter((post) => Object.hasOwn(postKinds, post.kind)
    && (post.item.community ?? "") === (activeRoom?.id ?? "")
    && (!filter || post.kind === filter)
    && (!followingOnly || post.owner === user.uid || followIds.has(post.owner)));
  const scores = new Map();
  for (const post of posts) {
    if (post.kind === "score" && Number.isInteger(post.item.workouts) && !scores.has(post.owner)) scores.set(post.owner, post);
  }

  const draftSection = postKinds[compose]?.section;
  const options = draftSection ? data[draftSection] ?? [] : [];
  const initialItemId = compose === initialShare?.kind ? initialShare.id : "";

  function publish(kind, item, roomId = "") {
    return publishGymItem(user, gym, kind, item, profile?.name ?? "Gym member", roomId);
  }

  async function submitPost(event) {
    event.preventDefault();
    if (pending) return;
    const fields = new FormData(event.currentTarget);
    const text = String(fields.get("caption") ?? "").trim();
    const selection = options.find((item) => item.id === fields.get("item"));
    if (photoError) return;
    const file = fields.get("photo");
    const photo = file?.size ? file : null;

    if (compose === "post" && !text && !photo) {
      setPostedStatus("Write an update or upload a photo.");
      return;
    }
    if (draftSection && !selection) {
      setPostedStatus("Choose a saved " + postKinds[compose].label.toLowerCase() + ".");
      return;
    }

    setPending(true);
    setPostedStatus("");
    try {
      const attachment = photo ? await prepareCommunityImage(photo) : null;
      const item = compose === "post" ? { text, media: "" } : { ...selection, description: text || selection.description || "" };
      await publish(compose, { ...item, ...(attachment && { attachment }) }, activeRoom?.id);
      setCompose("");
      setPhotoError("");
      setPhotoPreview("");
      onPost();
      setFilter("");
      setVisible(pageSize);
      setPostedStatus(postKinds[compose].label + " posted.");
    } catch (error) {
      setPostedStatus(error.message || "Couldn’t publish the post.");
    } finally {
      setPending(false);
    }
  }

  async function createRoom(event) {
    event.preventDefault();
    if (pending) return;
    const fields = new FormData(event.currentTarget);
    const name = String(fields.get("roomName") ?? "").trim();
    if (!name) return;
    setPending(true);
    setPostedStatus("");
    try {
      const id = await publish("community", { name, description: String(fields.get("roomDescription") ?? "").trim() });
      setCreatingRoom(false);
      if (id) setRoom(id);
      setFilter("");
      setVisible(pageSize);
      setPostedStatus("Community created.");
    } catch (error) {
      setPostedStatus(error.message || "Couldn’t create the community.");
    } finally {
      setPending(false);
    }
  }

  async function follow(post) {
    try {
      await toggleFollow(user.uid, post.owner, followIds.has(post.owner));
    } catch {
      setPostFeedback({ id: post.id, text: "Couldn’t update this connection." });
    }
  }

  async function removePost(post) {
    if (!window.confirm("Delete this community post?")) return;
    try {
      await deleteDoc(doc(db, "gymPosts", post.id));
      setPostedStatus("Post deleted.");
    } catch {
      setPostFeedback({ id: post.id, text: "Couldn’t delete this post." });
    }
  }

  function report(post, kind) {
    setReporting({ kind, path: "gymPosts/" + post.id, owner: post.owner, name: post.author || "Gym member" });
  }

  function savePost(post) {
    const source = "gym:" + post.id;
    try {
      if (post.kind === "routine") {
        setPostFeedback({ id: post.id, text: importRoutine(post.item, {
          source,
          gym: data.gyms.some((place) => place.id === post.gymId) ? post.gymId : "",
        }) });
        return;
      }
      const { section, label } = postKinds[post.kind];
      if ((data[section] ?? []).some((item) => item.sharedSource === source)) {
        setPostFeedback({ id: post.id, text: "You already saved this " + label.toLowerCase() + "." });
        return;
      }
      const copy = post.kind === "mealPlan" ? mealPlanPayload(post.item) : copyRecipe(post.item);
      if (!update({ [section]: [{ ...copy, id: makeId(), sharedSource: source }, ...(data[section] ?? [])] })) {
        throw new Error("Couldn’t save this " + label.toLowerCase() + ".");
      }
      setPostFeedback({ id: post.id, text: "Saved to Food diary." });
    } catch (error) {
      setPostFeedback({ id: post.id, text: error.message || "Couldn’t save this post." });
    }
  }

  async function publishScore() {
    const history = data.history.filter((item) => item.gym === gym.id);
    if (!history.length) {
      setPostedStatus("Log a workout at this gym before publishing a score.");
      return;
    }
    if (pending) return;
    setPending(true);
    try {
      await publish("score", { workouts: history.length, volume: history.reduce((total, item) => total + volume(item.sets), 0) });
      setPostedStatus("Leaderboard score published.");
    } catch {
      setPostedStatus("Couldn’t publish the leaderboard score.");
    } finally {
      setPending(false);
    }
  }

  return <>
    <div className="community-board-bar">
      <div className="community-tabs" role="group" aria-label="Community sections">
        <button type="button" className="secondary community-icon-button" aria-pressed={view === "feed"} onClick={() => setView("feed")}>
          <ForumOutlined aria-hidden="true" /> Feed
        </button>
        <button type="button" className="secondary community-icon-button" aria-pressed={view === "chat"} onClick={() => { setView("chat"); setPhotoError(""); }}>
          <ChatOutlined aria-hidden="true" /> Chat
        </button>
        <button type="button" className="secondary community-icon-button" aria-pressed={view === "members"} onClick={() => { setView("members"); setPhotoError(""); }}>
          <GroupsOutlined aria-hidden="true" /> Members
        </button>
      </div>
      {view === "feed" && <button type="button" className="community-icon-button" aria-expanded={Boolean(compose)} aria-controls={compose ? "community-composer" : undefined}
        onClick={() => { setCompose(compose ? "" : "post"); setPhotoError(""); setPhotoPreview(""); setPostedStatus(""); }}>
        <AddRounded aria-hidden="true" />{compose ? "Close" : "New post"}
      </button>}
    </div>
    {postedStatus && <p className="community-status" role="status">{postedStatus}</p>}
    {view === "members" ? <div className="planner-grid">
      <GymMembers gym={gym} user={user} connections={connections} openPeople={openPeople} />
      <section className="panel community-leaderboard">
        <h2>Gym leaderboard</h2>
        <p>Only published workout counts appear here.</p>
        <button type="button" className="secondary" disabled={pending} onClick={publishScore}>Publish my score</button>
        {!scores.size && <p>No published scores yet.</p>}
        <ol>{[...scores.values()].sort((a, b) => b.item.workouts - a.item.workouts).map((post) =>
          <li key={post.owner}><strong>{post.author}</strong><span>{post.item.workouts} workouts</span></li>)}</ol>
      </section>
    </div> : <>
      <div className="community-room">
        <label>Community<select value={activeRoom?.id ?? ""} disabled={pending} onChange={(event) => {
          setRoom(event.target.value);
          setVisible(pageSize);
        }}>
          <option value="">General</option>
          {rooms.map((entry) => <option key={entry.id} value={entry.id}>{entry.item.name}</option>)}
        </select></label>
        {view === "feed" && <button type="button" className="secondary" aria-expanded={creatingRoom} aria-controls="community-room-form" disabled={pending}
          onClick={() => setCreatingRoom(!creatingRoom)}>{creatingRoom ? "Cancel" : "Create a community"}</button>}
      </div>
      {activeRoom && activeRoom.owner !== user.uid && <button type="button" className="ghost" onClick={() => report(activeRoom, "community")}>Report this community</button>}
      {activeRoom?.item.description && <p className="community-room-description">{activeRoom.item.description}</p>}
      {view === "chat" ? <CommunityChat key={gym.id + ":" + (activeRoom?.id ?? "general")} gym={gym} room={activeRoom}
        user={user} connections={connections} blockedIds={blockedIds} openMembers={() => setView("members")} /> : <>
      {creatingRoom && <form id="community-room-form" className="panel stack" onSubmit={createRoom}>
        <label>Community name<input name="roomName" required maxLength={80} /></label>
        <label>Description<textarea name="roomDescription" maxLength={500} /></label>
        <button type="submit" disabled={pending}>Create community</button>
      </form>}

      {compose && <form className="panel stack community-composer" id="community-composer" onSubmit={submitPost}>
        <div className="community-composer-heading"><h2>Share with {activeRoom?.item.name ?? "this gym"}</h2>
          <span>{gym.name}</span></div>
        <label>Post type<select name="kind" value={compose} disabled={pending} onChange={(event) => { setCompose(event.target.value); setPhotoError(""); setPhotoPreview(""); }}>
          {Object.entries(postKinds).map(([key, kind]) => <option value={key} key={key}>{kind.label}</option>)}
        </select></label>
        {draftSection && (options.length ? <label>Saved {postKinds[compose].label.toLowerCase()}
          <select key={compose} name="item" defaultValue={initialItemId} required>
            <option value="">Choose one</option>
            {options.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label> : <p>Save a {postKinds[compose].label.toLowerCase()} in {compose === "routine" ? "Workouts" : "Food diary"} before sharing it.</p>)}
        <label>{compose === "post" ? "Update" : "Caption (optional)"}
          <textarea key={compose} name="caption" rows={3} maxLength={compose === "post" ? 1200 : 240}
            placeholder={compose === "post" ? "What would you like to share?" : "Add a short note"} />
        </label>
        <label className="community-upload">
          <span><AttachFileRounded aria-hidden="true" />Add a photo (optional)</span>
          <input key={compose} name="photo" type="file" accept={supportedImages.join(",")} disabled={pending} onChange={(event) => {
            const file = event.target.files?.[0];
            setPhotoPreview("");
            if (file && (!supportedImages.includes(file.type) || !file.size || file.size > 10 * 1024 * 1024)) {
              setPhotoError("Choose a JPG, PNG, or WebP image under 10 MB.");
              return;
            }
            setPhotoError("");
            if (file) setPhotoPreview(URL.createObjectURL(file));
          }} />
          {photoPreview ? <img className="community-photo" src={photoPreview} alt="Selected photo" /> : <small>JPG, PNG, or WebP, up to 10 MB</small>}
        </label>
        {photoError && <p role="alert">{photoError}</p>}
        <div className="community-composer-footer"><p>Visible to GymFit members who open this community.</p>
          <button type="submit" disabled={pending || Boolean(photoError) || Boolean(draftSection && !options.length)}>{pending ? "Posting…" : "Post to community"}</button></div>
      </form>}

      <div className="community-filter-bar">
        <div className="community-tabs community-filters" role="group" aria-label="Filter community posts">
          {[["", "All posts"], ...Object.entries(postKinds).map(([key, kind]) => [key, kind.plural])].map(([key, label]) => (
            <button type="button" className="secondary" key={key} aria-pressed={filter === key} onClick={() => {
              setFilter(key);
              setVisible(pageSize);
            }}>{label}</button>
          ))}
        </div>
        <label className="check"><input type="checkbox" checked={followingOnly} onChange={(event) => setFollowingOnly(event.target.checked)} />Following only</label>
      </div>
      {feed.error && <p role="status">{feed.error}</p>}
      {feed.loading && <p role="status">Loading posts…</p>}
      {!feed.error && !feed.loading && !recent.length && <section className="panel community-empty">
        <ForumOutlined aria-hidden="true" />
        <h2>{filter || followingOnly ? "No matching posts" : "No posts yet"}</h2>
        <p>{filter || followingOnly ? "Try a different filter." : "Share an update, workout, or meal plan to start the conversation."}</p>
      </section>}
      <div className="community-posts">
        {recent.slice(0, visible).map((post) => {
          const kind = postKinds[post.kind];
          const author = post.author || "Gym member";
          const time = Number.isFinite(post.created) ? new Date(post.created) : null;
          const own = post.owner === user.uid;
          const following = followIds.has(post.owner);
          const mutual = following && followerIds.has(post.owner);
          return <article className="panel community-post" key={post.id}>
            <header className="community-post-header">
              <span className="community-avatar" aria-hidden="true">{[...author][0]?.toLocaleUpperCase()}</span>
              <div><strong>{author}</strong>
                {time && !Number.isNaN(time.getTime()) && <time dateTime={time.toISOString()}>{date.format(time)}</time>}
              </div>
              <span className="community-kind"><kind.icon aria-hidden="true" />{kind.label}</span>
            </header>
            <PostContent post={post} />
            <UploadedPhoto item={post.item} />
            <footer className="community-post-actions">
              {kind.save && <button type="button" className="secondary" onClick={() => savePost(post)}>{kind.save}</button>}
              <details>
                <summary>Options<span className="community-sr-only"> for {post.item.name || author + "’s update"}</span></summary>
                <div className="actions">
                  {own ? <button type="button" className="secondary" onClick={() => removePost(post)}>Delete post</button> : <>
                    <button type="button" className="secondary" onClick={() => follow(post)}>
                      {following ? "Unfollow" : followerIds.has(post.owner) ? "Follow back" : "Follow"}
                    </button>
                    {mutual && <button type="button" className="secondary" onClick={() => openPeople({ id: post.owner, name: author })}>Message</button>}
                    <button type="button" className="secondary" onClick={() => report(post, "post")}>Report</button>
                  </>}
                </div>
              </details>
            </footer>
            {postFeedback?.id === post.id && <p className="community-status" role="status">{postFeedback.text}</p>}
          </article>;
        })}
      </div>
      {recent.length > visible && <button type="button" className="secondary" onClick={() => setVisible(visible + pageSize)}>Show more posts</button>}
      </>}
    </>}
    {reporting && <ReportSheet uid={user.uid} target={reporting} isFollowing={followIds.has(reporting.owner)} onClose={() => setReporting(null)} />}
  </>;
}

function PostContent({ post }) {
  const { item, kind } = post;
  if (kind === "post") return <>
    {item.text && <p className="community-post-text">{item.text}</p>}
    {typeof item.media === "string" && item.media.startsWith("https://") && <a href={item.media} target="_blank" rel="noreferrer">Open shared photo</a>}
  </>;

  const exercises = Array.isArray(item.exercises) ? item.exercises : [];
  return <div className="community-attachment">
    <h2>{item.name}</h2>
    {typeof item.description === "string" && item.description && <p>{item.description}</p>}
    {kind === "routine" && exercises.length > 0 && <>
      <p>{exercises.length} {exercises.length === 1 ? "exercise" : "exercises"}</p>
      <SharedWorkoutTargets routine={item} />
    </>}
    {kind === "mealPlan" && <>
      <dl className="community-meal-list">
        {mealPlanMeals.map(([key, label]) => typeof item[key] === "string" && item[key] && <div key={key}><dt>{label}</dt>
          <dd>{item[key]}<MacroDetails values={item.macros?.[key]} /></dd>
        </div>)}
      </dl>
      <MacroDetails title="Plan totals" values={mealPlanMacros(item)} />
    </>}
    {kind === "recipe" && Array.isArray(item.ingredients) && <>
      <ul className="community-ingredients" aria-label="Ingredients">{item.ingredients.map((food, index) => <li key={index}>
        <strong>{typeof food?.name === "string" ? food.name : "Ingredient"}</strong>
        <span>{[Number.isFinite(food?.servings) && food.servings !== 1 ? gramFormat.format(food.servings) + " ×" : "", typeof food?.serving === "string" ? food.serving : ""].filter(Boolean).join(" ")}</span>
      </li>)}</ul>
      <MacroDetails title="Whole recipe" values={recipeMacros(item)} showMissing />
      {typeof item.directions === "string" && item.directions && <details><summary>Directions</summary><p>{item.directions}</p></details>}
    </>}
  </div>;
}

const gramFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });

function MacroDetails({ title, values, showMissing = false }) {
  const any = macroLabels.some(([key]) => Number.isFinite(values?.[key]));
  if (!any) return showMissing ? <p>Macros weren’t provided for this recipe.</p> : null;
  return <div className="community-macro">
    {title && <strong>{title}</strong>}
    <dl>{macroLabels.map(([key, label]) => <div key={key}>
      <dt>{label}</dt><dd>{Number.isFinite(values?.[key]) ? gramFormat.format(values[key]) + " g" : "Not provided"}</dd>
    </div>)}</dl>
  </div>;
}

function UploadedPhoto({ item }) {
  const src = communityImageUrl(item.attachment);
  return src && <img className="community-photo" src={src} alt={item.name ? "Photo attached to " + item.name : "Community post photo"}
    loading="lazy" decoding="async" />;
}

function copyRecipe(item) {
  if (typeof item.name !== "string" || typeof item.directions !== "string" ||
      !Array.isArray(item.ingredients) || !item.ingredients.length ||
      !item.ingredients.every((food) => food && typeof food.name === "string"
        && (food.servings === undefined || (Number.isFinite(food.servings) && food.servings > 0))
        && ["calories", "protein", "carbs", "fat"].every((key) => food[key] === undefined || (Number.isFinite(food[key]) && food[key] >= 0)))) {
    throw new Error("This recipe cannot be saved.");
  }
  return {
    name: item.name,
    directions: item.directions,
    ingredients: item.ingredients.map(({ name, serving, servings, protein, carbs, fat, calories }) =>
      Object.fromEntries(Object.entries({ name, serving, servings, protein, carbs, fat, calories }).filter(([, value]) => value !== undefined))),
  };
}
