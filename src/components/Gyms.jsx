import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, setDoc } from "firebase/firestore";
import { db } from "../firebase";
import { compactGymAddress, directionsUrl, mergeGymLocations, validLocation } from "../data/gymLocations";
import GymMap from "./GymMap";
import GymDiscovery from "./GymDiscovery";
import ForumOutlined from "@mui/icons-material/ForumOutlined";
import MapOutlined from "@mui/icons-material/MapOutlined";
import PlaceOutlined from "@mui/icons-material/PlaceOutlined";
import StarBorderRounded from "@mui/icons-material/StarBorderRounded";
import StarRounded from "@mui/icons-material/StarRounded";
import { equipmentOptions, makeId } from "../data/planner";

function useGymDirectory(enabled) {
  const [result, setResult] = useState({ rows: [], error: "" });
  useEffect(() => {
    if (!enabled) return;
    return onSnapshot(collection(db, "gymDirectory"), (snapshot) => {
      setResult({ rows: snapshot.docs.map((entry) => ({ ...entry.data(), id: entry.id })), error: "" });
    }, () => setResult({ rows: [], error: "The shared gym directory is temporarily unavailable." }));
  }, [enabled]);
  return result;
}

function GymAddress({ gym }) {
  const address = compactGymAddress(gym);
  return address ? <p className="gym-short-address"><PlaceOutlined aria-hidden="true" />{address}</p> : null;
}

export default function Gyms({ gym: savedGym, data, update, user, openCommunity, initialPreview }) {
  const [search, setSearch] = useState("");
  const [bounds, setBounds] = useState(null);
  const [discovered, setDiscovered] = useState(initialPreview ? [initialPreview] : []);
  const [previewId, setPreviewId] = useState(initialPreview?.id ?? null);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [message, setMessage] = useState("");
  const [pinTarget, setPinTarget] = useState(null);
  const [coordinates, setCoordinates] = useState({ lat: "", lng: "" });
  const [newLocation, setNewLocation] = useState(null);
  const [visibility, setVisibility] = useState("Private");
  const [focusRequest, setFocusRequest] = useState(null);
  const [savingLocation, setSavingLocation] = useState(false);
  const signedIn = Boolean(user && db);
  const directory = useGymDirectory(signedIn);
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

  return <main className="gym-location-page">
    <header className="gym-page-heading">
      <div><h1>Gyms</h1><p>Find a gym, save a favorite, or open its community.</p></div>
      {isPublic && <button type="button" className="secondary gym-icon-action" onClick={() => openCommunity(gym)}>
        <ForumOutlined aria-hidden="true" />{gym.name} community
      </button>}
    </header>
    <section className="panel gym-map-panel" aria-labelledby="gym-map-heading">
      <h2 id="gym-map-heading"><MapOutlined aria-hidden="true" />Gym map</h2>
      {pinTarget && <p>Tap the map to place a pin, or enter coordinates below.</p>}
      {!pinTarget && <GymDiscovery bounds={bounds} onMove={(location) => { setPreviewId(null); setFocusRequest(location); }}
        onResults={(gyms) => { setPreviewId(null); setDiscovered(gyms); setFavoritesOnly(false); setSearch(""); }} disabled={savingLocation} />}
      <GymMap gyms={favoritesOnly ? locations.filter((item) => item.favorite) : locations} selectedGym={preview?.id ?? gym.id} editing={Boolean(pinTarget)}
        draft={pinTarget ? (validDraft ? draft : null) : newLocation}
        onPick={selectCoordinates} onSelect={browse} focusRequest={focusRequest} onBoundsChange={setBounds} />
      {!pinTarget && !preview && <div className="actions gym-map-actions">
        {validLocation(gym.location) && <button type="button" className="secondary" onClick={() => setFocusRequest({ ...gym.location })}>Center on {gym.name}</button>}
        {directions && <a href={directions} target="_blank" rel="noopener noreferrer">Get directions ↗</a>}
      </div>}
      {!pinTarget && preview && <article className="gym-pin-details">
        <h3>{preview.name}</h3>
        <GymAddress gym={preview} />
        {!compactGymAddress(preview) && preview.description && <p>{preview.description}</p>}
        <div className="actions gym-map-actions">
          <button type="button" disabled={savingLocation || preview.id === gym.id} onClick={() => select(preview.id)}>
            {preview.id === gym.id ? "Current gym" : "Use this gym"}
          </button>
          <button type="button" className="secondary" aria-pressed={preview.favorite} onClick={() => toggleFavorite(preview)}>
            {preview.favorite ? "Remove favorite" : "Favorite gym"}
          </button>
          {preview.visibility === "Public" && <button type="button" className="secondary gym-icon-action" onClick={() => openCommunity(preview)}>
            <ForumOutlined aria-hidden="true" />View community
          </button>}
          {directions && <a href={directions} target="_blank" rel="noopener noreferrer">Get directions ↗</a>}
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
    {message && <p role="status">{message}</p>}
    <div className="planner-grid gym-location-grid">
      <section className="panel" aria-labelledby="gym-directory-heading">
        <h2 id="gym-directory-heading">Gym directory</h2>
        <label>Filter gyms<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        <label className="check gym-favorites-filter"><input type="checkbox" checked={favoritesOnly} onChange={(event) => setFavoritesOnly(event.target.checked)} />Favorites only</label>
        {!visibleGyms.length && <p>{favoritesOnly ? "No matching favorites." : "No gyms match this search."}</p>}
        <ul className="gym-directory-results">
          {visibleGyms.map((item) => <li className="gym-directory-row" key={item.id}>
            <div className="gym-directory-identity"><strong>{item.name}</strong><GymAddress gym={item} />
              <small>{[item.visibility === "Private" ? "Private gym" : "", item.id === gym.id ? "Current gym" : ""].filter(Boolean).join(" · ")}</small>
            </div>
            <div className="actions">
              <button type="button" className="secondary" disabled={savingLocation} onClick={() => {
                browse(item.id);
                document.getElementById("gym-map-heading")?.scrollIntoView({ block: "start" });
              }} aria-label={"View " + item.name}>Map</button>
              {item.visibility === "Public" && <button type="button" className="secondary" onClick={() => openCommunity(item)}
                aria-label={"Community for " + item.name}>Community</button>}
              <button type="button" className="secondary gym-icon-action gym-favorite" aria-pressed={item.favorite}
                aria-label={(item.favorite ? "Remove favorite for " : "Favorite ") + item.name} onClick={() => toggleFavorite(item)}>
                {item.favorite ? <StarRounded aria-hidden="true" /> : <StarBorderRounded aria-hidden="true" />}
              </button>
            </div>
          </li>)}
        </ul>
        {directory.error && <p>{directory.error}</p>}
      </section>
      <div className="gym-location-settings">
        <section className="panel"><h2>Your training gym</h2>
          <strong>{gym.name}</strong>
          <GymAddress gym={gym} />
          {gym.description && <p>{gym.description}</p>}
          {canEditPin && <button type="button" className="secondary" disabled={savingLocation} onClick={() => beginPin(gym.id, gym.location)}>
            {validLocation(gym.location) ? "Move gym pin" : "Pin this gym"}
          </button>}
          <details><summary>Equipment available to you</summary>
            <fieldset><legend>Equipment</legend>
              <div className="checks">{equipmentOptions.map((item) => <label key={item}>
                <input type="checkbox" checked={gym.equipment.includes(item)} onChange={(event) => toggleEquipment(item, event.target.checked)} />{item}
              </label>)}</div>
            </fieldset>
          </details>
        </section>
        <details className="panel gym-add-panel"><summary id="gym-add-heading">Add a location</summary>
          <form className="stack" onSubmit={addGym}>
            <label>Gym name<input name="name" required maxLength={80} /></label>
            <label>Description<textarea name="description" maxLength={500} /></label>
            <label>Visibility<select name="visibility" value={visibility} onChange={(event) => setVisibility(event.target.value)}>
              <option>Private</option><option disabled={!signedIn}>Public</option>
            </select></label>
            {visibility === "Public" ? <label className="check">
              <input type="checkbox" name="publicVenue" required />This is a public gym. Its pin will be visible to GymFit members.
            </label> : <p>Private pins are saved in this browser.</p>}
            {validLocation(newLocation) && <small>Pin placed</small>}
            <div className="actions">
              <button type="button" className="secondary" disabled={savingLocation} onClick={() => beginPin("new", newLocation)}>
                {newLocation ? "Move new gym pin" : "Drop a pin"}
              </button>
              {newLocation && <button type="button" className="secondary" disabled={savingLocation} onClick={() => { setNewLocation(null); setPinTarget(null); }}>Clear pin</button>}
              <button disabled={savingLocation || Boolean(pinTarget) || (visibility === "Public" && !validLocation(newLocation))}>Add gym</button>
            </div>
          </form>
        </details>
      </div>
    </div>
  </main>;
}
