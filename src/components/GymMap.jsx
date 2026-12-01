import { useEffect, useRef, useState } from "react";
import { divIcon, layerGroup, map, marker, tileLayer } from "leaflet";
import { validLocation } from "../data/gymLocations";
import "leaflet/dist/leaflet.css";
import "./GymMap.css";

const mapAttribution = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const point = ({ lat, lng }) => [lat, lng];
const pinIcon = (variant) => divIcon({
  className: "gym-map-pin " + variant,
  html: '<span aria-hidden="true"></span>',
  iconSize: [26, 32],
  iconAnchor: [13, 31],
  tooltipAnchor: [0, -29],
});

export default function GymMap({ gyms, selectedGym, editing, draft, onPick, onSelect, focusRequest, onBoundsChange }) {
  const container = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef(null);
  const draftLayerRef = useRef(null);
  const [tileError, setTileError] = useState(false);
  const selection = gyms.find((gym) => gym.id === selectedGym)?.location;
  const selectedLat = selection?.lat;
  const selectedLng = selection?.lng;

  useEffect(() => {
    const instance = map(container.current, { scrollWheelZoom: false, minZoom: 2, maxZoom: 19, worldCopyJump: true }).setView([20, 0], 2);
    const tiles = tileLayer(import.meta.env.VITE_GYM_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: import.meta.env.VITE_GYM_TILE_ATTRIBUTION || mapAttribution, maxZoom: 19 });
    tiles.on("tileerror", () => setTileError(true));
    tiles.on("tileload", () => setTileError(false));
    tiles.addTo(instance);
    mapRef.current = instance;
    markersRef.current = layerGroup().addTo(instance);
    draftLayerRef.current = layerGroup().addTo(instance);
    const observer = new ResizeObserver(() => instance.invalidateSize({ pan: false }));
    observer.observe(container.current);
    return () => {
      observer.disconnect();
      instance.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const instance = mapRef.current;
    function reportBounds() {
      const bounds = instance.getBounds();
      onBoundsChange({ south: bounds.getSouth(), west: bounds.getWest(), north: bounds.getNorth(), east: bounds.getEast() });
    }
    instance.on("moveend resize", reportBounds);
    reportBounds();
    return () => instance.off("moveend resize", reportBounds);
  }, [onBoundsChange]);

  useEffect(() => {
    const instance = mapRef.current;
    if (!editing) return;
    function pick(event) {
      const { lat, lng } = event.latlng.wrap();
      onPick({ lat: Math.max(-85, Math.min(85, lat)), lng });
    }
    instance.on("click", pick);
    return () => instance.off("click", pick);
  }, [editing, onPick]);

  useEffect(() => {
    const layer = markersRef.current;
    layer.clearLayers();
    for (const gym of gyms) {
      if (!validLocation(gym.location)) continue;
      // Add place names as text so directory entries cannot inject markup.
      const label = document.createElement("span");
      label.textContent = gym.name;
      marker(point(gym.location), {
        icon: pinIcon(gym.id === selectedGym ? "is-selected" : gym.favorite ? "is-favorite" : gym.visibility === "Private" ? "is-private" : "is-public"),
        title: gym.name,
        interactive: !editing,
        keyboard: !editing,
      }).bindTooltip(label).on("click", () => onSelect(gym.id)).addTo(layer);
    }
  }, [gyms, selectedGym, editing, onSelect]);

  useEffect(() => {
    const layer = draftLayerRef.current;
    layer.clearLayers();
    if (validLocation(draft)) {
      marker(point(draft), { icon: pinIcon("is-draft"), interactive: false, keyboard: false }).addTo(layer);
    }
  }, [draft]);

  useEffect(() => {
    const location = { lat: selectedLat, lng: selectedLng };
    if (validLocation(location)) mapRef.current.setView(point(location), 16);
  }, [selectedGym, selectedLat, selectedLng]);

  useEffect(() => {
    if (!focusRequest) return;
    const instance = mapRef.current;
    const { bounds, pins, location, zoom, country } = focusRequest;
    if (bounds) {
      const { south, west, north, east } = bounds;
      instance.fitBounds([[south, west], [north, east]], { padding: [18, 18], maxZoom: 14 });
    } else if (pins?.length) {
      instance.fitBounds(pins.map(point), { padding: [24, 24], maxZoom: 16 });
    } else if (validLocation(location ?? focusRequest)) {
      instance.setView(point(location ?? focusRequest), zoom ?? (country ? 5 : 16));
    }
  }, [focusRequest]);

  return <>
    <div className={`gym-map${editing ? " is-picking" : ""}`} ref={container} role="region" aria-label="Interactive gym map" />
    {tileError && <p role="status">Some map tiles are unavailable. You can still select a saved gym or enter coordinates.</p>}
  </>;
}
