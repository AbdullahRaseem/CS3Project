import { useEffect, useState } from "react";
import { clock } from "../data/planner";

// Each timer ticks on its own so the rest of the workout screen doesn't re-render every second.
function useNow(interval = 500) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), interval);
    return () => clearInterval(timer);
  }, [interval]);
  return now;
}

export function Elapsed({ since }) {
  const now = useNow();
  return <span role="timer" className="tabular">{clock(Math.max(0, Math.floor((now - since) / 1000)))}</span>;
}

export function StopwatchTime({ watch }) {
  const now = useNow(250);
  const ms = watch.elapsed + (watch.started === null ? 0 : now - watch.started);
  return <strong role="timer" aria-label="Stopwatch time" className="tabular">{clock(Math.max(0, Math.floor(ms / 1000)))}</strong>;
}

export function RestBar({ until, total, onAdjust, onSkip }) {
  const now = useNow(250);
  const left = Math.max(0, Math.ceil((until - now) / 1000));
  return <div className="rest-bar" role="group" aria-label="Rest timer">
    <div className="rest-bar-fill" style={{ transform: `scaleX(${Math.min(1, left / Math.max(1, total))})` }} aria-hidden="true" />
    <button type="button" className="secondary" onClick={() => onAdjust(-15)} aria-label="15 seconds less rest">−15</button>
    <div className="rest-bar-time"><small>Rest</small><strong role="timer" aria-label="Rest countdown" className="tabular">{clock(left)}</strong></div>
    <button type="button" className="secondary" onClick={() => onAdjust(15)} aria-label="15 seconds more rest">+15</button>
    <button type="button" onClick={onSkip}>Skip</button>
  </div>;
}
