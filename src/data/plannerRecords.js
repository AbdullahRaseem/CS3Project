import { initialData, makeId } from "./planner.js";

const listSections = Object.keys(initialData).filter((key) => Array.isArray(initialData[key]));

function hidePrivateLocation(section, item) {
  if ((section === "gyms" || section === "favoriteGyms") && item?.visibility === "Private") {
    const value = { ...item };
    delete value.location;
    return value;
  }
  return item;
}

function cloudItem(section, item) {
  return JSON.parse(JSON.stringify(hidePrivateLocation(section, item)));
}

export function plannerRecords(data) {
  const records = new Map();
  for (const section of listSections) {
    data[section].forEach((item, index) => {
      if (!item || typeof item.id !== "string" || item.id.includes("/")) return;
      records.set(section + ":" + item.id, {
        section, item: cloudItem(section, item), order: Number(item.created) || -index,
      });
    });
  }
  for (const [key, value] of Object.entries(data.preferences)) {
    if (value !== undefined) records.set("preferences:" + key, { section: "preferences", item: { key, value }, order: 0 });
  }
  records.set("selectedGym", { section: "selectedGym", item: { value: data.selectedGym }, order: 0 });
  return records;
}

export function changedRecords(previous, next, startingOrder) {
  const before = plannerRecords(previous);
  const after = plannerRecords(next);
  const changes = new Map();
  const op = makeId();
  for (const [id, record] of after) {
    if (JSON.stringify(before.get(id)?.item) !== JSON.stringify(record.item)) {
      const order = startingOrder?.get(id)?.order ?? (record.order > 0 ? record.order : Date.now());
      changes.set(id, { ...record, order, op });
    }
  }
  for (const [id, record] of before) {
    if (!after.has(id)) changes.set(id, { section: record.section, item: null, order: 0, op });
  }
  return changes;
}

export function migrateLocalRecords(local, remote, pending) {
  const defaults = plannerRecords(initialData);
  const fromBrowser = plannerRecords(local);
  const op = makeId();
  const imported = [];
  for (const [id, record] of fromBrowser) {
    if (!remote.has(id) && !pending.has(id) &&
        JSON.stringify(defaults.get(id)?.item) !== JSON.stringify(record.item)) {
      pending.set(id, { ...record, op });
      imported.push(id);
    }
  }
  return imported;
}

export function materializePlanner(remote, pending, local) {
  const data = { ...initialData, preferences: { ...initialData.preferences } };
  for (const section of listSections) data[section] = [];

  const combined = new Map([...plannerRecords(initialData), ...remote, ...pending]);
  const privatePins = new Map(local.gyms.filter((gym) => gym.visibility === "Private" && gym.location)
    .map((gym) => [gym.id, gym.location]));
  for (const record of [...combined.values()].sort((a, b) => b.order - a.order)) {
    if (!record.item) continue;
    const { section } = record;
    const item = hidePrivateLocation(section, record.item);
    if (section === "selectedGym") data.selectedGym = item.value;
    else if (section === "preferences") data.preferences[item.key] = item.value;
    else if (listSections.includes(section)) {
      const location = section === "gyms" && item.visibility === "Private" ? privatePins.get(item.id) : undefined;
      data[section].push(location ? { ...item, location } : item);
    }
  }
  return data;
}
