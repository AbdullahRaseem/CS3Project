import { useEffect, useRef, useState } from "react";
import { discoverGyms, findPlaces, gymSearchQuery, searchGymsByName } from "../data/gymDiscovery";

export default function GymDiscovery({ bounds, onMove, onResults, disabled }) {
  const [mode, setMode] = useState("area");
  const [query, setQuery] = useState("");
  const [places, setPlaces] = useState([]);
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);
  const request = useRef(null);
  const canSearch = Boolean(gymSearchQuery(bounds));

  useEffect(() => () => request.current?.abort(), []);

  async function run(task) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setStatus("");
    try {
      await task(controller.signal);
    } catch {
      if (!controller.signal.aborted) setStatus("The map provider couldn't complete this search. Try again or check your saved gyms.");
    } finally {
      if (request.current === controller) {
        request.current = null;
        setPending(false);
      }
    }
  }

  function showGyms(result, signal, place) {
    if (signal.aborted) return;
    const { gyms, limited } = result;
    onResults(gyms);
    setStatus(gyms.length
      ? `${gyms.length} mapped ${gyms.length === 1 ? "gym" : "gyms"} found${place ? " near " + place : ""}.${limited ? " Search a smaller area or enter a gym name to narrow the results." : ""}`
      : "No mapped gyms found. Try a nearby area or a different gym name.");
  }

  function submit(event) {
    event.preventDefault();
    const text = query.trim();
    if (text.length < 2) return;
    setPlaces([]);
    run(async (signal) => {
      if (mode === "gym") {
        const result = await searchGymsByName(text, signal);
        if (signal.aborted) return;
        if (result.gyms.length) onMove({ pins: result.gyms.map((gym) => gym.location) });
        showGyms(result, signal);
      } else {
        const matches = await findPlaces(text, signal);
        if (signal.aborted) return;
        setPlaces(matches);
        setStatus(matches.length ? "Choose a matching place below." : "No matching places found. Try including a country or postal code.");
      }
    });
  }

  function choosePlace(place) {
    setPlaces([]);
    setQuery(place.label);
    onResults([]);
    onMove(place);
    if (place.country) {
      setStatus("Choose a city, or zoom in and select Search this map area.");
      return;
    }
    run(async (signal) => showGyms(await discoverGyms(place.bounds, signal), signal, place.label));
  }

  return <div className="gym-discovery">
    <form className="actions" onSubmit={submit}>
      <label className="gym-search-mode">Search by<select value={mode} disabled={pending || disabled} onChange={(event) => {
        setMode(event.target.value);
        setQuery("");
        setPlaces([]);
        setStatus("");
      }}>
        <option value="area">City or area</option>
        <option value="gym">Gym name</option>
      </select></label>
      <label className="gym-search-query">{mode === "gym" ? "Gym name and area" : "City, neighborhood, or country"}
        <input type="search" value={query} maxLength={150} disabled={pending || disabled}
          placeholder={mode === "gym" ? "PureGym, London" : "Tokyo, Japan"}
          onChange={(event) => { setQuery(event.target.value); setPlaces([]); setStatus(""); }} />
      </label>
      <button disabled={disabled || pending || query.trim().length < 2}>{mode === "gym" ? "Find gyms" : "Find place"}</button>
    </form>
    {places.length > 0 && <ul className="gym-city-results" aria-label="Matching places">
      {places.map((place) => <li key={place.id}>
        <button type="button" className="secondary" disabled={disabled || pending} onClick={() => choosePlace(place)}>
          {place.label}
        </button>
      </li>)}
    </ul>}
    <div className="actions">
      <button type="button" className="secondary" disabled={disabled || pending || !canSearch}
        onClick={() => { setPlaces([]); run(async (signal) => showGyms(await discoverGyms(bounds, signal), signal)); }}>Search this map area</button>
      {!canSearch && <span>Zoom in to search the visible map.</span>}
    </div>
    <p role="status">{pending ? "Searching the map…" : status}</p>
    <small>Search data from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> via <a href="https://github.com/komoot/photon">Photon</a>.</small>
  </div>;
}
