import { useEffect, useRef, useState } from "react";
import { collection, doc, onSnapshot, runTransaction, writeBatch } from "firebase/firestore";
import { db } from "../firebase";
import { initialData, localDay } from "../data/planner";
import { changedRecords, materializePlanner, migrateLocalRecords } from "../data/plannerRecords";

function readCache(key) {
  try {
    const { _cloud, ...saved } = JSON.parse(localStorage.getItem(key)) ?? {};
    return {
      data: { ...initialData, ...saved, preferences: { ...initialData.preferences, ...saved.preferences } },
      pending: new Map(_cloud?.pending ?? []),
      imports: new Set(_cloud?.imports ?? []),
      imported: _cloud?.imported === true,
      remote: new Map(),
    };
  } catch {
    return { data: initialData, pending: new Map(), imports: new Set(), imported: false, remote: new Map() };
  }
}

function saveCache(key, model) {
  try {
    localStorage.setItem(key, JSON.stringify({
      ...model.data, _cloud: { imported: model.imported, pending: [...model.pending], imports: [...model.imports] },
    }));
    return true;
  } catch {
    return false;
  }
}

function addsPrivatePin(previous, gyms) {
  if (!gyms) return false;
  const previousPins = new Map(previous.gyms.map((gym) => [gym.id, gym.location]));
  return gyms.some(({ id, visibility, location }) => {
    const before = previousPins.get(id);
    return visibility === "Private" && location && (location.lat !== before?.lat || location.lng !== before?.lng);
  });
}

// Legacy cache entries are offered to Firestore only if no cloud record exists.
async function importBatch(records, entries) {
  return runTransaction(db, async (transaction) => {
    const refs = entries.map(([id]) => doc(records, id));
    const existing = await Promise.all(refs.map((ref) => transaction.get(ref)));
    return new Map(entries.map(([id, record], index) => {
      if (existing[index].exists()) return [id, existing[index].data()];
      transaction.set(refs[index], record);
      return [id, record];
    }));
  });
}

async function writeChanges(records, entries) {
  const batch = writeBatch(db);
  for (const [id, record] of entries) batch.set(doc(records, id), record);
  await batch.commit();
  return new Map(entries);
}

export default function usePlannerData(user) {
  const key = "gymfit:planner:" + user.uid;
  const [initial] = useState(() => readCache(key));
  const modelRef = useRef(initial);
  const flushRef = useRef(null);
  const [data, setData] = useState(initial.data);
  const [storageError, setStorageError] = useState(false);
  const [syncStatus, setSyncStatus] = useState("Connecting to Firebase…");
  const [loaded, setLoaded] = useState(initial.imported);
  const [retry, setRetry] = useState(0);
  const today = localDay();

  useEffect(() => {
    if (!db) return;
    const model = modelRef.current;
    const records = collection(db, "users", user.uid, "plannerRecords");
    let alive = true;
    let ready = false;
    let flushing = false;
    let mayWrite = true;
    // Firestore retries a refused connection silently, so say so when no answer comes.
    const noAnswer = setTimeout(() => setSyncStatus("Firebase access unavailable"), 12000);

    function present() {
      model.data = materializePlanner(model.remote, model.pending, model.data);
      setStorageError(!saveCache(key, model));
      setData(model.data);
      setLoaded(true);
    }

    async function flush() {
      if (!alive || !ready || flushing || !mayWrite) return;
      flushing = true;
      try {
        while (alive && ready && model.pending.size) {
          const queue = [...model.pending];
          const edits = queue.filter(([id]) => !model.imports.has(id));
          const entries = edits.length ? edits.slice(0, 100) : queue.slice(0, 40);
          const previousOps = new Map(entries.map(([id]) => [id, model.remote.get(id)?.op]));
          setSyncStatus(edits.length ? "Syncing with Firebase…" : "Importing browser data to Firebase…");
          const saved = await (edits.length ? writeChanges : importBatch)(records, entries);
          if (!alive) return;
          for (const [id, record] of entries) {
            if (model.remote.get(id)?.op === previousOps.get(id)) model.remote.set(id, saved.get(id));
            if (model.pending.get(id)?.op === record.op) {
              model.pending.delete(id);
              model.imports.delete(id);
            }
          }
          present();
        }
        if (alive && ready && !model.pending.size) setSyncStatus("Synced to Firebase");
      } catch (error) {
        if (error.code === "unavailable") {
          ready = false;
          if (alive) setSyncStatus("Waiting for Firebase connection…");
        } else {
          mayWrite = false;
          if (alive) setSyncStatus("Firebase write failed · changes pending");
        }
      } finally {
        flushing = false;
      }
    }

    flushRef.current = flush;
    const unsubscribe = onSnapshot(records, { includeMetadataChanges: true }, (snapshot) => {
      if (!alive || snapshot.metadata.hasPendingWrites) return;
      clearTimeout(noAnswer);
      if (snapshot.metadata.fromCache) {
        ready = false;
        setSyncStatus("Waiting for Firebase connection…");
        return;
      }
      model.remote = new Map(snapshot.docs.map((entry) => [entry.id, entry.data()]));
      for (const [id, record] of model.pending) {
        if (model.remote.get(id)?.op === record.op) {
          model.pending.delete(id);
          model.imports.delete(id);
        }
      }
      if (!model.imported) {
        for (const id of migrateLocalRecords(model.data, model.remote, model.pending)) model.imports.add(id);
        model.imported = true;
      }
      ready = true;
      present();
      if (mayWrite) flush();
      else setSyncStatus("Firebase write failed · changes pending");
    }, () => {
      clearTimeout(noAnswer);
      ready = false;
      if (alive) setSyncStatus("Firebase access unavailable");
    });

    return () => {
      alive = false;
      clearTimeout(noAnswer);
      flushRef.current = null;
      unsubscribe();
    };
  }, [key, user.uid, retry]);

  function update(patch) {
    const previous = modelRef.current;
    const nextData = { ...previous.data, ...patch };
    const pending = new Map(previous.pending);
    const imports = new Set(previous.imports);
    for (const [id, value] of changedRecords(previous.data, nextData, new Map([...previous.remote, ...pending]))) {
      pending.set(id, value);
      imports.delete(id);
    }
    const cacheAvailable = saveCache(key, { ...previous, data: nextData, pending, imports });
    setStorageError(!cacheAvailable);
    if (!cacheAvailable && addsPrivatePin(previous.data, patch.gyms)) return false;
    previous.data = nextData;
    previous.pending = pending;
    previous.imports = imports;
    setData(nextData);
    if (pending.size) setSyncStatus("Waiting to sync with Firebase…");
    flushRef.current?.();
    return true;
  }

  function retrySync() {
    setSyncStatus("Connecting to Firebase…");
    setRetry((value) => value + 1);
  }

  return { data, update, storageError, today, syncStatus, retrySync, loaded };
}
