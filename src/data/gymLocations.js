const lakeway = {
  // Approximate position at the Lohmans Crossing shopping center.
  location: { lat: 30.3382, lng: -97.9716 },
  address: "2300 Lohmans Spur Road Suite 140, Lakeway, TX 78738",
};

export function validLocation(location) {
  return Number.isFinite(location?.lat) && Math.abs(location.lat) <= 85
    && Number.isFinite(location?.lng) && Math.abs(location.lng) <= 180;
}

export function mergeGymLocations(saved, directory) {
  const publicGyms = new Map(directory.map((gym) => [gym.id, { ...gym, visibility: "Public" }]));
  const locations = saved.map((gym) => {
    if (gym.visibility !== "Public") return gym;
    const shared = publicGyms.get(gym.id);
    publicGyms.delete(gym.id);
    return { ...gym, ...(gym.id === "lakeway" ? lakeway : shared), equipment: gym.equipment };
  });
  return [...locations, ...publicGyms.values()];
}

export function compactGymAddress(gym) {
  if (gym?.visibility !== "Public") return "";
  const address = gym.id === "lakeway" ? lakeway.address : gym.address;
  if (!address) return "";
  const parts = address.split(",").flatMap((value, index) => {
    const part = value.trim()
      .replace(/\s+(?:suite|ste\.?|unit|apt\.?|floor|level)\s+[\p{L}\p{N}-]+$/iu, "")
      .replace(/^([A-Z]{2})\s+\d{5}(?:-\d{4})?$/, "$1");
    if (!part || /^(?:suite|ste\.?|unit|apt\.?|floor|level)\s+/i.test(part) ||
        (index > 0 && /^\d{4,6}(?:-\d{4})?$/.test(part))) return [];
    return [part];
  });
  const distinct = [...new Map(parts.map((part) => [part.toLocaleLowerCase(), part])).values()];
  return (distinct.length > 3 ? [distinct[0], distinct[1], distinct.at(-1)] : distinct).join(", ");
}

export function directionsUrl(gym) {
  if (gym.visibility !== "Public") return null;
  const destination = gym.id === "lakeway" ? lakeway.address
    : validLocation(gym.location) ? `${gym.location.lat},${gym.location.lng}` : gym.address;
  return destination
    ? "https://www.google.com/maps/dir/?" + new URLSearchParams({ api: "1", destination })
    : null;
}
