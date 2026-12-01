import { useEffect, useState } from "react";
import { collection, deleteDoc, doc, onSnapshot, query, setDoc, where, writeBatch } from "firebase/firestore";
import { db } from "../firebase";
import { directionsUrl, mergeGymLocations, validLocation } from "../data/gymLocations";
import GymMap from "./GymMap";
import GymDiscovery from "./GymDiscovery";
import { catalog, equipmentOptions, makeId, volume } from "../data/planner";

function useCollection(path, field, value, enabled) {
  const [state, setState] = useState({ key: "", rows: [], error: "" });
  const key = enabled ? `${path}:${field ?? ""}:${value ?? ""}` : "";
  useEffect(() => {
    if (!key) return;
    const ref = collection(db, path);
    return onSnapshot(field ? query(ref, where(field, "==", value)) : ref, (snapshot) => {
      setState({ key, rows: snapshot.docs.map((entry) => ({ ...entry.data(), id: entry.id })), error: "" });
    }, () => setState({ key, rows: [], error: "Firestore access is unavailable. Check the project’s Firestore rules." }));
  }, [path, field, value, key]);
  return state.key === key ? state : { rows: [], error: "" };
}

export default function Gyms({ gym: savedGym, data, update, user, share, name }) {
  const [search, setSearch] = useState("");
  const [bounds, setBounds] = useState(null);
  const [discovered, setDiscovered] = useState([]);
  const [previewId, setPreviewId] = useState(null);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [message, setMessage] = useState("");
  const [recipient, setRecipient] = useState(null);
  const [followingOnly, setFollowingOnly] = useState(false);
  const [community, setCommunity] = useState("");
  const [pinTarget, setPinTarget] = useState(null);
  const [coordinates, setCoordinates] = useState({ lat: "", lng: "" });
  const [newLocation, setNewLocation] = useState(null);
  const [visibility, setVisibility] = useState("Private");
  const [focusRequest, setFocusRequest] = useState(null);
  const [savingLocation, setSavingLocation] = useState(false);
  const signedIn = Boolean(user && db);
  const directory = useCollection("gymDirectory", null, null, signedIn);
  const favorites = data.favoriteGyms;
  const favoriteIds = new Set(favorites.map((item) => item.id));
  const savedIds = new Set(data.gyms.map((item) => item.id));
  const combined = [...data.gyms, ...favorites.filter((item) => item.visibility === "Public" && !savedIds.has(item.id))];
  const locations = mergeGymLocations(combined, [...discovered, ...directory.rows])
    .map((item) => ({ ...item, favorite: favoriteIds.has(item.id) }));
  const preview = locations.find((item) => item.id === previewId);
  const gym = locations.find((item) => item.id === savedGym.id) ?? savedGym;
  const isPublic = gym.visibility === "Public";
  const canEditPin = !isPublic || (gym.source !== "osm" && directory.rows.some((item) => item.id === gym.id && item.owner === user?.uid));
  const directions = directionsUrl(preview ?? gym);
  const draft = { lat: Number(coordinates.lat), lng: Number(coordinates.lng) };
  const validDraft = coordinates.lat !== "" && coordinates.lng !== "" && validLocation(draft);
  const discoveredIds = new Set(discovered.map((item) => item.id));
  const visibleGyms = locations.filter((item) =>
    (!favoritesOnly || item.favorite) &&
    [item.name, item.address, item.description].filter(Boolean).join(" ").toLowerCase().includes(search.trim().toLowerCase())
  ).toSorted((a, b) => Number(discoveredIds.has(b.id)) - Number(discoveredIds.has(a.id)));
  const feed = useCollection("gymPosts", "gymId", gym.id, signedIn && isPublic);
  const following = useCollection(`users/${user?.uid}/following`, null, null, signedIn);
  const followers = useCollection("gymFollows", "target", user?.uid, signedIn);
  const sent = useCollection("gymMessages", "sender", user?.uid, signedIn);
  const received = useCollection("gymMessages", "recipient", user?.uid, signedIn);
  const messages = [...sent.rows, ...received.rows].sort((a, b) => a.created - b.created);
  const people = new Map([
    ...messages.map((item) => item.sender === user?.uid ? [item.recipient, item.recipientName] : [item.sender, item.senderName]),
    ...feed.rows.filter((item) => item.owner !== user?.uid).map((item) => [item.owner, item.author]),
  ]);
  const posts = feed.rows.toSorted((a, b) => b.created - a.created);
  const communities = posts.filter((post) => post.kind === "community");
  const activeCommunity = communities.some((item) => item.id === community) ? community : "";
  const scores = new Map();

  for (const post of posts.filter((item) => item.kind === "score")) {
    const current = scores.get(post.owner);
    if (!current && Number.isInteger(post.item?.workouts)) scores.set(post.owner, post);
  }

  function browse(id) {
    if (savingLocation) return;
    const found = locations.find((item) => item.id === id);
    if (!found) return;
    setPreviewId(id);
    setPinTarget(null);
    if (validLocation(found.location)) setFocusRequest({ ...found.location });
  }

  function toggleFavorite(item) {
    const { id, name, address, description, visibility, location, source } = item;
    const snapshot = visibility === "Private" ? { id } : { id, name, address, description, visibility, location, source };
    update({
      favoriteGyms: item.favorite ? favorites.filter((favorite) => favorite.id !== id) : [...favorites, snapshot],
    });
  }

  function select(id) {
    if (savingLocation) return;
    const found = locations.find((item) => item.id === id);
    if (!found) return;
    const saved = savedIds.has(id);
    const entry = { ...found };
    delete entry.favorite;
    if (update(saved ? { selectedGym: id } : {
      gyms: [...data.gyms, { ...entry, equipment: ["Bodyweight"] }],
      selectedGym: id,
    })) {
      setPinTarget(null);
      setPreviewId(null);
      if (validLocation(found.location)) setFocusRequest({ ...found.location });
    }
  }

  function selectCoordinates(location) {
    setCoordinates(validLocation(location) ? {
      lat: String(Number(location.lat.toFixed(6))),
      lng: String(Number(location.lng.toFixed(6))),
    } : { lat: "", lng: "" });
  }

  function beginPin(target, location) {
    setPinTarget(target);
    selectCoordinates(location);
    if (validLocation(location)) setFocusRequest({ ...location });
    document.getElementById("gym-map-heading")?.scrollIntoView({ block: "start" });
  }

  async function savePin(event) {
    event.preventDefault();
    if (!validDraft || savingLocation) return;
    if (pinTarget === "new") {
      setNewLocation(draft);
      setPinTarget(null);
      document.getElementById("gym-add-heading")?.scrollIntoView({ block: "start" });
      return;
    }
    if (!canEditPin || pinTarget !== gym.id) return;
    setSavingLocation(true);
    try {
      if (isPublic) await setDoc(doc(db, "gymDirectory", gym.id), { location: draft }, { merge: true });
      if (update({ gyms: data.gyms.map((item) => item.id === gym.id ? { ...item, location: draft } : item) })) {
        setMessage("Gym pin saved.");
        setPinTarget(null);
      }
    } catch (error) {
      setMessage(error.message);
    } finally {
      setSavingLocation(false);
    }
  }

  async function addGym(event) {
    event.preventDefault();
    if (savingLocation) return;
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    if (!fields.name.trim()) return;
    const entry = {
      id: makeId(), name: fields.name.trim(), description: fields.description.trim(),
      visibility, equipment: ["Bodyweight"],
      ...(validLocation(newLocation) ? { location: newLocation } : {}),
    };
    if (visibility === "Public" && (!signedIn || !fields.publicVenue || !entry.location)) {
      setMessage("Set a pin and confirm this is a public gym before publishing.");
      return;
    }
    setSavingLocation(true);
    try {
      if (visibility === "Public") {
        await setDoc(doc(db, "gymDirectory", entry.id), {
          name: entry.name, description: entry.description, owner: user.uid, location: entry.location,
        });
      }
      if (!update({ gyms: [...data.gyms, entry], selectedGym: entry.id })) return;
      setMessage("Gym added.");
      setPreviewId(null);
      setNewLocation(null);
      setPinTarget(null);
      setVisibility("Private");
      form.reset();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setSavingLocation(false);
    }
  }

  function toggleEquipment(item, checked) {
    const equipment = checked ? [...gym.equipment, item] : gym.equipment.filter((entry) => entry !== item);
    update({ gyms: data.gyms.map((place) => place.id === gym.id ? { ...place, equipment } : place) });
  }

  async function publish(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const { text, media } = Object.fromEntries(new FormData(form));
    if (!text.trim() && !media.trim()) return;
    if (media.trim() && !/^https:\/\//.test(media.trim())) { setMessage("Use an HTTPS image link."); return; }
    try { await share("post", { text: text.trim(), media: media.trim(), community: activeCommunity }); form.reset(); setMessage("Workout posted."); }
    catch (error) { setMessage(error.message); }
  }

  async function createCommunity(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    if (!fields.name.trim()) return;
    try {
      await share("community", { name: fields.name.trim(), description: fields.description.trim() });
      form.reset();
      setMessage("Community created.");
    } catch (error) { setMessage(error.message); }
  }

  async function toggleFollow(owner) {
    const ref = doc(db, "users", user.uid, "following", owner);
    const publicRef = doc(db, "gymFollows", user.uid + "_" + owner);
    try {
      const batch = writeBatch(db);
      if (following.rows.some((item) => item.id === owner)) {
        batch.delete(ref);
        batch.delete(publicRef);
      } else {
        batch.set(ref, { target: owner });
        batch.set(publicRef, { owner: user.uid, target: owner });
      }
      await batch.commit();
    } catch (error) { setMessage(error.message); }
  }

  async function send(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const text = new FormData(form).get("message").trim();
    if (!text || !recipient) return;
    try {
      await setDoc(doc(collection(db, "gymMessages")), {
        sender: user.uid, recipient, senderName: name, recipientName: people.get(recipient) ?? "Gym member", text, created: new Date().getTime(),
      });
      form.reset();
    } catch (error) { setMessage(error.message); }
  }

  function importItem(post) {
    const key = post.kind === "routine" ? "routines" : "recipes";
    const item = { ...post.item, id: makeId() };
    if (!validSharedItem(post.kind, item)) { setMessage("This item cannot be imported."); return; }
    if (key === "routines") {
      item.gym = gym.id;
      item.exercises = [...new Set(item.exercises.filter((id) => Object.hasOwn(catalog, id)))];
      if (!item.exercises.length) { setMessage("This routine uses exercises outside your library."); return; }
    }
    if (!update({ [key]: [item, ...data[key]] })) return;
    setMessage(`${item.name} saved to your ${key}.`);
  }

  return <main><h1>Gyms</h1>
    <section className="panel" aria-labelledby="gym-map-heading">
      <h2 id="gym-map-heading">Gym map</h2>
      <p>{pinTarget ? "Click or tap the map to place a pin, or enter coordinates below." : "Search worldwide by place or gym name."}</p>
      {!pinTarget && <GymDiscovery bounds={bounds} onMove={(location) => { setPreviewId(null); setFocusRequest(location); }}
        onResults={(gyms) => { setPreviewId(null); setDiscovered(gyms); setFavoritesOnly(false); setSearch(""); }} disabled={savingLocation} />}
      <GymMap gyms={favoritesOnly ? locations.filter((item) => item.favorite) : locations} selectedGym={preview?.id ?? gym.id} editing={Boolean(pinTarget)}
        draft={pinTarget ? (validDraft ? draft : null) : newLocation}
        onPick={selectCoordinates} onSelect={browse} focusRequest={focusRequest} onBoundsChange={setBounds} />
      {!pinTarget && !preview && <div className="actions gym-map-actions">
        {validLocation(gym.location) && <button type="button" className="secondary" onClick={() => setFocusRequest({ ...gym.location })}>Center on {gym.name}</button>}
        {directions && <a href={directions} target="_blank" rel="noopener noreferrer">Directions in Google Maps ↗</a>}
      </div>}
      {!pinTarget && preview && <article className="gym-pin-details">
        <h3>{preview.name}</h3>
        <p>{preview.address || preview.description}{preview.source === "osm" ? " · OpenStreetMap" : ""}</p>
        <div className="actions gym-map-actions">
          <button type="button" disabled={savingLocation || preview.id === gym.id} onClick={() => select(preview.id)}>
            {preview.id === gym.id ? "Current gym" : "Use this gym"}
          </button>
          <button type="button" className="secondary" aria-pressed={preview.favorite} onClick={() => toggleFavorite(preview)}>
            {preview.favorite ? "Remove favorite" : "Favorite gym"}
          </button>
          {directions && <a href={directions} target="_blank" rel="noopener noreferrer">Directions in Google Maps ↗</a>}
          <button type="button" className="secondary" onClick={() => setPreviewId(null)}>Close details</button>
        </div>
      </article>}
      {pinTarget && <form className="gym-map-editor" onSubmit={savePin}>
        <h3>{pinTarget === "new" ? "Pin for a new gym" : "Pin for " + gym.name}</h3>
        {pinTarget !== "new" && isPublic && <p>This pin will be visible to other GymFit members.</p>}
        <div className="planner-fields">
          <label>Latitude<input type="number" required step="any" min="-85" max="85" value={coordinates.lat}
            onChange={(event) => setCoordinates({ ...coordinates, lat: event.target.value })} /></label>
          <label>Longitude<input type="number" required step="any" min="-180" max="180" value={coordinates.lng}
            onChange={(event) => setCoordinates({ ...coordinates, lng: event.target.value })} /></label>
        </div>
        <div className="actions">
          <button disabled={!validDraft || savingLocation}>{pinTarget === "new" ? "Use this pin" : "Save pin"}</button>
          <button type="button" className="secondary" disabled={!validDraft} onClick={() => setFocusRequest({ ...draft })}>Preview coordinates</button>
          <button type="button" className="secondary" disabled={savingLocation} onClick={() => setPinTarget(null)}>Cancel</button>
        </div>
      </form>}
    </section>
    <p role="status">{message}</p>
    <div className="planner-grid">
      <section className="panel"><h2>Gym directory</h2>
        <p>Favorites are private to your account.</p>
        <label>Filter directory results<input type="search" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
        <label className="check gym-favorites-filter"><input type="checkbox" checked={favoritesOnly} onChange={(event) => setFavoritesOnly(event.target.checked)} />Favorites only</label>
        {!visibleGyms.length && <p>{favoritesOnly ? "No favorites match. Favorite a gym to find it here later." : "No gyms match this search."}</p>}
        <div className="gym-directory-results">
          {visibleGyms.map((item) => <div className="planner-row" key={item.id}>
            <div><strong>{item.name}</strong><br />
              <small>{item.visibility}{item.source === "osm" ? " · OpenStreetMap" : ""}{item.id === gym.id ? " · Current gym" : ""}</small>
              {item.address && <p>{item.address}</p>}
            </div>
            <div className="actions">
              <button type="button" className="secondary" disabled={savingLocation} onClick={() => {
                browse(item.id);
                document.getElementById("gym-map-heading")?.scrollIntoView({ block: "start" });
              }} aria-label={"View " + item.name}>View</button>
              <button type="button" className="secondary" aria-pressed={item.favorite}
                aria-label={(item.favorite ? "Remove favorite for " : "Favorite ") + item.name}
                onClick={() => toggleFavorite(item)}>{item.favorite ? "★ Saved" : "☆ Favorite"}</button>
            </div>
          </div>)}
        </div>
        {directory.error && <p>{directory.error}</p>}
      </section>
      <form className="panel stack" onSubmit={addGym}><h2 id="gym-add-heading">Add a location</h2>
        <label>Gym name<input name="name" required maxLength={80} /></label>
        <label>Description<textarea name="description" maxLength={500} /></label>
        <label>Visibility<select name="visibility" value={visibility} onChange={(event) => setVisibility(event.target.value)}>
          <option>Private</option><option disabled={!signedIn}>Public</option>
        </select></label>
        {visibility === "Public" ? <label className="check">
          <input type="checkbox" name="publicVenue" required />This is a public gym. Its pin will be visible to other GymFit members.
        </label> : <p>Private pins are saved in this browser.</p>}
        {validLocation(newLocation) && <small>Pin: {newLocation.lat.toFixed(5)}, {newLocation.lng.toFixed(5)}</small>}
        <div className="actions">
          <button type="button" className="secondary" disabled={savingLocation} onClick={() => beginPin("new", newLocation)}>
            {newLocation ? "Move new gym pin" : "Drop a pin"}
          </button>
          {newLocation && <button type="button" className="secondary" disabled={savingLocation} onClick={() => { setNewLocation(null); setPinTarget(null); }}>Clear pin</button>}
          <button disabled={savingLocation || Boolean(pinTarget) || (visibility === "Public" && !validLocation(newLocation))}>Add gym</button>
        </div>
      </form>
    </div>
    <section className="panel"><h2>{gym.name}</h2><p>{gym.description}</p>
      {gym.address && <p>{gym.address}</p>}
      {validLocation(gym.location) && <p>{gym.location.lat.toFixed(5)}, {gym.location.lng.toFixed(5)}{gym.id === "lakeway" ? " · Approximate map pin" : ""}</p>}
      {canEditPin && <button type="button" className="secondary" disabled={savingLocation} onClick={() => beginPin(gym.id, gym.location)}>
        {validLocation(gym.location) ? "Move gym pin" : "Pin this gym"}
      </button>}
      <fieldset><legend>Equipment available to you</legend>
        <div className="checks">{equipmentOptions.map((item) => <label key={item}><input type="checkbox" checked={gym.equipment.includes(item)} onChange={(e) => toggleEquipment(item, e.target.checked)} />{item}</label>)}</div>
      </fieldset>
    </section>
    <div className="planner-grid">
      <section className="panel"><h2>Community feed</h2>
        {!isPublic && <p>Select a public gym to view its community.</p>}
        {isPublic && !signedIn && <p>Sign in from Profile to post and see this gym’s community.</p>}
        {signedIn && isPublic && <>
          <label>Community<select value={activeCommunity} onChange={(e) => setCommunity(e.target.value)}>
            <option value="">General</option>{communities.map((item) => <option value={item.id} key={item.id}>{item.item.name}</option>)}
          </select></label>
          {activeCommunity && <p>{communities.find((item) => item.id === activeCommunity)?.item.description}</p>}
          <details><summary>Create a community</summary>
            <form className="stack" onSubmit={createCommunity}>
              <label>Community name<input name="name" required maxLength={80} /></label>
              <label>Description<textarea name="description" maxLength={500} /></label>
              <button>Create community</button>
            </form>
          </details>
          <form className="stack" onSubmit={publish}>
            <label>Workout update<textarea name="text" maxLength={1200} /></label>
            <label>Photo URL (optional)<input type="url" name="media" placeholder="https://…" maxLength={500} /></label>
            <button>Post to gym</button>
          </form>
          <label className="check"><input type="checkbox" checked={followingOnly} onChange={(e) => setFollowingOnly(e.target.checked)} />Show people I follow</label>
          {feed.error && <p>{feed.error}</p>}
          {posts.filter((item) => ["post", "recipe", "routine"].includes(item.kind) && (item.item.community ?? "") === activeCommunity && (!followingOnly || following.rows.some((entry) => entry.id === item.owner))).map((item) =>
            <article className="routine" key={item.id}>
              <strong>{item.author}</strong>
              {item.kind === "post" ? <>
                <p>{item.item.text}</p>
                {item.item.media?.startsWith("https://") && <img className="community-photo" src={item.item.media} alt={`Workout photo shared by ${item.author}`} loading="lazy" referrerPolicy="no-referrer" />}
              </> : <p>Shared {item.kind}: {item.item.name}</p>}
              <div className="actions">
                {["recipe", "routine"].includes(item.kind) && <button onClick={() => importItem(item)}>Save a copy</button>}
                {item.owner !== user.uid ? <>
                  <button className="secondary" onClick={() => toggleFollow(item.owner)}>{following.rows.some((entry) => entry.id === item.owner) ? "Unfollow" : "Follow"}</button>
                  <button className="secondary" onClick={() => { setRecipient(item.owner); document.getElementById("gym-messages")?.scrollIntoView(); }}>Message</button>
                </> : <button className="secondary" onClick={() => { if (window.confirm("Delete this post?")) deleteDoc(doc(db, "gymPosts", item.id)).catch((error) => setMessage(error.message)); }}>Delete</button>}
              </div>
            </article>)}
        </>}
      </section>
      <section className="panel"><h2>Gym leaderboard</h2><p>Ranked by workouts users choose to publish for this gym.</p>
        {signedIn && isPublic && <button onClick={() => {
          const history = data.history.filter((item) => item.gym === gym.id);
          if (!history.length) { setMessage("Log a workout at this gym before publishing a score."); return; }
          share("score", { workouts: history.length, volume: history.reduce((total, item) => total + volume(item.sets), 0) })
            .then(() => setMessage("Leaderboard score published.")).catch((error) => setMessage(error.message));
        }}>Publish my score</button>}
        {!scores.size && <p>No published scores.</p>}
        <ol>{[...scores.values()].sort((a, b) => b.item.workouts - a.item.workouts).map((item) => <li key={item.owner}>{item.author} · {item.item.workouts} workouts</li>)}</ol>
      </section>
    </div>
    {signedIn && <section id="gym-messages" className="panel"><h2>Messages</h2>
      <p>{followers.rows.length} followers · {following.rows.length} following</p>
      {sent.error || received.error || following.error || followers.error ? <p>{sent.error || received.error || following.error || followers.error}</p> : null}
      {people.size > 0 ? <>
        <label>Conversation<select value={recipient ?? ""} onChange={(e) => setRecipient(e.target.value || null)}>
          <option value="">Select a member</option>{[...people].map(([id, displayName]) => <option key={id} value={id}>{displayName}</option>)}
        </select></label>
        {recipient && <>
          {messages.filter((item) => item.sender === recipient || item.recipient === recipient).map((item) => <p key={item.id}><strong>{item.sender === user.uid ? "You" : item.senderName}</strong> · {item.text}</p>)}
          <form className="actions" onSubmit={send}><input name="message" aria-label="Message" placeholder="Write a message" required maxLength={1200} /><button>Send</button></form>
        </>}
      </> : <p>Start a conversation from a member’s post.</p>}
    </section>}
  </main>;
}


function validSharedItem(kind, item) {
  if (typeof item.name !== "string") return false;
  if (kind === "routine") {
    return Array.isArray(item.exercises) && [item.sets, item.reps, item.rest].every(Number.isInteger)
      && item.sets >= 1 && item.sets <= 10 && item.reps >= 1 && item.reps <= 180 && item.rest >= 0 && item.rest <= 600;
  }
  return typeof item.directions === "string" && Array.isArray(item.ingredients) && item.ingredients.length > 0
    && item.ingredients.every((food) => food && typeof food.name === "string"
      && ["servings", "calories", "protein", "carbs", "fat"].every((key) => Number.isFinite(food[key]) && food[key] >= 0));
}
