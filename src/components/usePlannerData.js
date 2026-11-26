import { useState } from "react";
import { initialData, localDay } from "../data/planner";

export default function usePlannerData(user) {
  const key = "gymfit:planner:" + user.uid;
  const [data, setData] = useState(() => {
    try {
      return { ...initialData, ...JSON.parse(localStorage.getItem(key)) };
    } catch {
      return initialData;
    }
  });
  const [storageError, setStorageError] = useState(false);
  const today = localDay();

  function update(patch) {
    const next = { ...data, ...patch };
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setData(next);
      setStorageError(false);
      return true;
    } catch {
      setStorageError(true);
      return false;
    }
  }

  return { data, update, storageError, today };
}