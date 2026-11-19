import { useState } from "react";
import { initialData, localDay } from "../data/planner";
import Tracker from "./Tracker";
import Nutrition from "./Nutrition";
import "./Planner.css";

export default function TrackingPages({ page, user }) {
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
    } catch {
      setStorageError(true);
    }
  }

  return <div className="planner tracking-pages">
    {storageError && <p role="alert">Changes could not be saved in this browser.</p>}
    {page === "Nutrition" ? (
      <Nutrition data={data} update={update} today={today} />
    ) : (
      <Tracker page={page} data={data} update={update} today={today} />
    )}
  </div>;
}
