import { useEffect, useRef, useState } from "react";
import PlaceOutlined from "@mui/icons-material/PlaceOutlined";
import SearchRounded from "@mui/icons-material/SearchRounded";
import { discoverGyms, gymSearchQuery, searchEverything } from "../data/gymDiscovery";

export default function GymDiscovery({ bounds, onMove, onResults, disabled }) {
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
      if (!controller.signal.aborted) setStatus("Map search isn’t responding. Try again in a moment, or use your saved gyms below.");
    } finally {
      if (request.current === controller) {
        request.current = null;
        setPending(false);
      }
    }
  }

  function describe({ gyms, limited }, place) {
    if (!gyms.length) return `No gyms are mapped ${place ? "near " + place : "here"} yet. Try a nearby area or a gym’s name.`;
    return `${gyms.length}${limited ? "+" : ""} ${gyms.length === 1 ? "gym" : "gyms"} found${place ? " near " + place : ""}.${limited ? " Zoom in to see more." : ""}`;
  }

  function submit(event) {
    event.preventDefault();
    const text = query.trim();
    if (text.length < 2) return;
    event.currentTarget.querySelector("input").blur();
    setPlaces([]);
    run(async (signal) => {
      const result = await searchEverything(text, signal);
      if (signal.aborted) return;
      setPlaces(result.places);
      onResults(result.gyms);
      if (result.gyms.length) onMove({ pins: result.gyms.map((gym) => gym.location) });
      setStatus(result.gyms.length ? describe(result) + (result.places.length ? " Pick a place to see gyms there." : "")
        : result.places.length ? "Pick a place to see its gyms." : "Nothing matched. Add a city or country to your search.");
    });
  }

  function choosePlace(place) {
    setPlaces([]);
    setQuery(place.label);
    onResults([]);
    onMove(place);
    if (place.country) {
      setStatus("Zoom in to a city, then tap Search this area.");
      return;
    }
    run(async (signal) => {
      const result = await discoverGyms(place.bounds, signal);
      if (signal.aborted) return;
      onResults(result.gyms);
      setStatus(describe(result, place.label.split(",")[0]));
    });
  }

  function searchArea() {
    setPlaces([]);
    run(async (signal) => {
      const result = await discoverGyms(bounds, signal);
      if (signal.aborted) return;
      onResults(result.gyms);
      setStatus(describe(result));
    });
  }

  return <div className="gym-discovery">
    <form className="gym-search" onSubmit={submit} role="search">
      <label className="gym-search-field"><SearchRounded aria-hidden="true" />
        <input type="search" enterKeyHint="search" aria-label="Search by city, country, or gym name" placeholder="City, country, or gym" value={query} maxLength={150}
          disabled={disabled} onChange={(event) => { setQuery(event.target.value); setPlaces([]); setStatus(""); }} />
      </label>
      <button disabled={disabled || pending || query.trim().length < 2}>{pending ? "…" : "Search"}</button>
    </form>
    {places.length > 0 && <ul className="chip-row gym-places" aria-label="Matching places">
      {places.map((place) => <li key={place.id}>
        <button type="button" className="chip" disabled={disabled || pending} onClick={() => choosePlace(place)}><PlaceOutlined aria-hidden="true" />{place.label}</button>
      </li>)}
    </ul>}
    <div className="gym-search-area">
      <p role="status">{pending ? "Searching…" : status}</p>
      <button type="button" className="secondary" disabled={disabled || pending || !canSearch} onClick={searchArea}>
        {canSearch ? "Search this area" : "Zoom in to search here"}</button>
    </div>
  </div>;
}
