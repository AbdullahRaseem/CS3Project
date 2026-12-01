import { useEffect, useRef, useState } from "react";
import { collection, doc, onSnapshot, writeBatch } from "firebase/firestore";
import { db } from "../firebase";
import { initialData, localDay } from "../data/planner";
import { changedRecords, materializePlanner, migrateLocalRecords } from "../data/plannerRecords";

function readCache(key) {
  try {
    const { _cloud, ...saved } = JSON.parse(localStorage.getItem(key)) ?? {};
    return {
      data: { ...initialData, ...saved, preferences: { ...initialData.preferences, ...saved.preferences } },
      pending: new Map(_cloud?.pending ?? []),
      imported: _cloud?.imported === true,
      remote: new Map(),
    };
  } catch {
    return { data: initialData, pending: new Map(), imported: false, remote: new Map() };
  }
}

function persist(key, model) {
  localStorage.setItem(key, JSON.stringify({
    ...model.data, _cloud: { imported: model.imported, pending: [...model.pending] },
  }));
}

export default function usePlannerData(user) {
  const key = "gymfit:planner:" + user.uid;
  const [initial] = useState(() => readCache(key));
  const modelRef = useRef(initial);
  const flushRef = useRef(null);
  const [data, setData] = useState(initial.data);
  const [storageError, setStorageError] = useState(false);
  const [syncStatus, setSyncStatus] = useState("Connecting to Firebase…");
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

    function present() {
      model.data = materializePlanner(model.remote, model.pending, model.data);
      try {
        persist(key, model);
        setStorageError(false);
      } catch {
        setStorageError(true);
      }
      setData(model.data);
    }

    async function flush() {
      if (!alive || !ready || flushing || !mayWrite) return;
      flushing = true;
      try {
        while (alive && model.pending.size) {
          const entries = [...model.pending].slice(0, 100);
          const previousOps = new Map(entries.map(([id]) => [id, model.remote.get(id)?.op]));
          const batch = writeBatch(db);
          for (const [id, record] of entries) batch.set(doc(records, id), record);
          setSyncStatus("Syncing with Firebase…");
          await batch.commit();
          if (!alive) return;
          for (const [id, record] of entries) {
            if (model.remote.get(id)?.op === previousOps.get(id)) model.remote.set(id, record);
            if (model.pending.get(id)?.op === record.op) model.pending.delete(id);
          }
          present();
        }
        if (alive) setSyncStatus("Synced to Firebase");
      } catch {
        mayWrite = false;
        if (alive) setSyncStatus("Saved on this device · Firebase write failed");
      } finally {
        flushing = false;
      }
    }

    flushRef.current = flush;
    const unsubscribe = onSnapshot(records, { includeMetadataChanges: true }, (snapshot) => {
      if (!alive || snapshot.metadata.hasPendingWrites) return;
      if (snapshot.metadata.fromCache) {
        setSyncStatus("Saved on this device · waiting for Firebase");
        return;
      }
      model.remote = new Map(snapshot.docs.map((entry) => [entry.id, entry.data()]));
      if (!model.imported) {
        migrateLocalRecords(model.data, model.remote, model.pending);
        model.imported = true;
      }
      ready = true;
      present();
      flush();
    }, () => {
      ready = false;
      if (alive) setSyncStatus("Saved on this device · Firebase access unavailable");
    });

    return () => {
      alive = false;
      flushRef.current = null;
      unsubscribe();
    };
  }, [key, user.uid, retry]);

  function update(patch) {
    const previous = modelRef.current;
    const nextData = { ...previous.data, ...patch };
    const pending = new Map(previous.pending);
    for (const [id, value] of changedRecords(previous.data, nextData, new Map([...previous.remote, ...pending]))) pending.set(id, value);
    try {
      persist(key, { ...previous, data: nextData, pending });
      previous.data = nextData;
      previous.pending = pending;
      setData(nextData);
      setStorageError(false);
      if (pending.size) setSyncStatus("Saved on this device · sync pending");
      flushRef.current?.();
      return true;
    } catch {
      setStorageError(true);
      return false;
    }
  }

  function retrySync() {
    setSyncStatus("Connecting to Firebase…");
    setRetry((value) => value + 1);
  }

  return { data, update, storageError, today, syncStatus, retrySync };
}
