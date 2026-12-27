import { validLocation } from "./gymLocations.js";

const env = import.meta.env ?? {};
const photon = env.VITE_GYM_PHOTON_URL || "https://photon.komoot.io/";
const maxResults = 30;
const cache = new Map();
const gymTags = [
  ["leisure", "fitness_centre"],
  ["amenity", "gym"],
  ["leisure", "fitness_station"],
];
const osmTypes = { N: "node", W: "way", R: "relation" };
const wrap = (lng) => ((lng + 180) % 360 + 360) % 360 - 180;
const unique = (values) => [...new Set(values.filter(Boolean))];

function searchBoxes(bounds) {
  if (!bounds) return [];
  const { south, west, north, east } = bounds;
  if (![south, west, north, east].every(Number.isFinite) ||
      south >= north || north - south > 0.45 || west >= east || east - west > 0.75) return [];
  const lower = Math.max(-85, south);
  const upper = Math.min(85, north);
  if (lower >= upper) return [];
  const left = wrap(west);
  const right = wrap(east);
  return (left <= right ? [[left, right]] : [[left, 180], [-180, right]])
    .filter(([start, end]) => start < end)
    .map(([start, end]) => [lower, start, upper, end]);
}

export function gymSearchQuery(bounds) {
  const boxes = searchBoxes(bounds);
  if (!boxes.length) return null;
  const selectors = boxes.flatMap((box) => {
    const area = "(" + box.map((value) => value.toFixed(4)).join(",") + ")";
    return [
      ...gymTags.map(([key, value]) => `["${key}"="${value}"]`),
      '["leisure"="sports_centre"]["sport"~"(^|;)(fitness|weightlifting)(;|$)"]',
    ].map((tags) => `nwr${tags}["access"!~"^(private|no)$"]${area};`);
  });
  return `[out:json][timeout:8];(${selectors.join("")});out center ${maxResults + 1};`;
}

function publicGym({ type, id, location, name, address, access, outdoor }) {
  if (!validLocation(location) || !Object.values(osmTypes).includes(type) ||
      !Number.isSafeInteger(id) || id <= 0 || ["private", "no"].includes(access)) return [];
  return [{
    id: `osm-${type}-${id}`, name: (name || "Fitness facility").slice(0, 80),
    address: (address || "").slice(0, 200), visibility: "Public", location, source: "osm",
    description: outdoor ? "Outdoor fitness station" : "Fitness facility",
  }];
}

function photonGyms(features) {
  return features.flatMap(({ geometry, properties: tags }) => {
    const [lng, lat] = geometry?.coordinates ?? [];
    if (!tags || !gymTags.some(([key, value]) => tags.osm_key === key && tags.osm_value === value)) return [];
    return publicGym({
      type: osmTypes[tags.osm_type], id: tags.osm_id, location: { lat, lng },
      name: tags.name, access: tags.extra?.access,
      address: unique([[tags.housenumber, tags.street].filter(Boolean).join(" "), tags.city, tags.state, tags.country]).join(", "),
      outdoor: tags.osm_value === "fitness_station",
    });
  });
}

// AbortSignal.any is missing on phones older than iOS 17.4.
function withTimeout(signal, ms) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  const abort = () => controller.abort();
  if (signal.aborted) abort();
  signal.addEventListener("abort", abort, { once: true });
  return { signal: controller.signal, done: () => { clearTimeout(timer); signal.removeEventListener("abort", abort); } };
}

async function cachedJson(url, signal) {
  const key = url.href;
  const cached = cache.get(key);
  if (cached?.expires > Date.now()) return cached.payload;
  const request = withTimeout(signal, 10000);
  let payload;
  try {
    const response = await fetch(url, { signal: request.signal });
    if (!response.ok) throw new Error("Map provider returned " + response.status);
    payload = await response.json();
  } finally {
    request.done();
  }
  if (payload.remark) throw new Error("Incomplete map results");
  if (cache.size >= 32) cache.delete(cache.keys().next().value);
  cache.set(key, { payload, expires: Date.now() + 15 * 60 * 1000 });
  return payload;
}

async function photonSearch(path, params, signal, gymsOnly = false) {
  const url = new URL(path, photon.endsWith("/") ? photon : photon + "/");
  url.search = new URLSearchParams({ lang: "en", ...params });
  if (gymsOnly) {
    for (const tags of gymTags) url.searchParams.append("osm_tag", tags.join(":"));
  }
  const payload = await cachedJson(url, signal);
  if (!Array.isArray(payload.features)) throw new Error("Missing map results");
  return payload.features;
}

function results(gyms, count) {
  return { gyms: [...new Map(gyms.map((gym) => [gym.id, gym])).values()].slice(0, maxResults), limited: count >= maxResults };
}

export async function discoverGyms(bounds, signal) {
  const query = gymSearchQuery(bounds);
  if (!query) throw new Error("Zoom in to search for gyms.");

  if (env.VITE_GYM_OVERPASS_URL) {
    try {
      const url = new URL(env.VITE_GYM_OVERPASS_URL);
      url.searchParams.set("data", query);
      const { elements } = await cachedJson(url, signal);
      return results(elements.flatMap((item) => {
        const tags = item.tags ?? {};
        const center = item.center ?? item;
        return publicGym({
          type: item.type, id: item.id, location: { lat: center.lat, lng: center.lon },
          name: tags.name || tags.brand || tags.operator, access: tags.access,
          address: unique([[tags["addr:housenumber"], tags["addr:street"]].filter(Boolean).join(" "), tags["addr:city"], tags["addr:postcode"]]).join(", "),
          outdoor: tags.leisure === "fitness_station",
        });
      }), elements.length);
    } catch (error) {
      if (signal.aborted) throw error;
    }
  }
  const { south, west, north, east } = bounds;
  const lat = (south + north) / 2;
  const lon = wrap((west + east) / 2);
  const radius = Math.min(25, Math.max(0.5, Math.hypot(north - south, (east - west) * Math.cos(lat * Math.PI / 180)) * 55.6));
  const features = await photonSearch("reverse", { lat, lon, radius, limit: maxResults + 1 }, signal, true);
  const boxes = searchBoxes(bounds);
  const gyms = photonGyms(features).filter(({ location }) => boxes.some(([s, w, n, e]) =>
    location.lat >= s && location.lat <= n && location.lng >= w && location.lng <= e));
  return results(gyms, features.length);
}

export async function searchGymsByName(query, signal) {
  const features = await photonSearch("api/", { q: query, limit: maxResults + 1 }, signal, true);
  return results(photonGyms(features), features.length);
}

// Runs both lookups so people don't have to say whether they typed a gym or a place.
export async function searchEverything(query, signal) {
  const [places, gyms] = await Promise.allSettled([findPlaces(query, signal), searchGymsByName(query, signal)]);
  if (places.status === "rejected" && gyms.status === "rejected") throw places.reason;
  return {
    places: places.status === "fulfilled" ? places.value : [],
    ...(gyms.status === "fulfilled" ? gyms.value : { gyms: [], limited: false }),
  };
}

function nearbyBounds(lat, lng) {
  const halfHeight = 0.0625;
  const halfWidth = Math.min(0.2, halfHeight / Math.cos(lat * Math.PI / 180));
  return { south: Math.max(-85, lat - halfHeight), west: lng - halfWidth, north: Math.min(85, lat + halfHeight), east: lng + halfWidth };
}

export async function findPlaces(query, signal) {
  const features = await photonSearch("api/", { q: query, limit: 12 }, signal);
  const places = features.flatMap(({ geometry, properties: tags }) => {
    const [lng, lat] = geometry?.coordinates ?? [];
    const location = { lat, lng };
    if (!tags || !validLocation(location) || ["house", "street"].includes(tags.type)) return [];
    const country = tags.type === "country";
    const extent = tags.extent;
    const hasExtent = country && extent?.length === 4 && extent.every(Number.isFinite);
    const bounds = hasExtent ? {
      south: Math.max(-85, Math.min(extent[1], extent[3])),
      north: Math.min(85, Math.max(extent[1], extent[3])),
      west: Math.min(extent[0], extent[2]), east: Math.max(extent[0], extent[2]),
    } : country ? null : nearbyBounds(lat, lng);
    return [{
      id: [tags.osm_type, tags.osm_id, tags.type, lat, lng].join(":"),
      label: unique([tags.name || tags.city || query, tags.city, tags.state, tags.country]).join(", "),
      location, bounds, country,
    }];
  });
  return [...new Map(places.map((place) => [place.label, place])).values()].slice(0, 6);
}
