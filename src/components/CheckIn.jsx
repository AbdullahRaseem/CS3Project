import { useState } from "react";
import { coachMuscles } from "../data/coach";
import { energyOptions, sleepOptions } from "../data/readiness";
import Sheet from "./Sheet";

export function Choice({ label, options, value, onChange }) {
  return <div className="choice-row" role="group" aria-label={label}>
    {options.map(([key, text]) => <button type="button" className="secondary" key={key} aria-pressed={value === key} onClick={() => onChange(key)}>{text}</button>)}
  </div>;
}

export default function CheckIn({ checkin, onSave, onClose }) {
  const [sleep, setSleep] = useState(checkin?.sleep ?? "good");
  const [energy, setEnergy] = useState(checkin?.energy ?? "ok");
  const [sore, setSore] = useState(checkin?.sore ?? []);
  return <Sheet title="How are you today?" onClose={onClose} className="check-in" footer={
    <button type="button" onClick={() => onSave({ sleep, energy, sore })}>Update today’s plan</button>}>
    <h3>Sleep last night</h3>
    <Choice label="Sleep last night" options={sleepOptions} value={sleep} onChange={setSleep} />
    <h3>Energy</h3>
    <Choice label="Energy" options={energyOptions} value={energy} onChange={setEnergy} />
    <h3>Sore muscles</h3>
    <div className="choice-row is-wrap" role="group" aria-label="Sore muscles">{coachMuscles.map((name) => <button type="button" className="secondary" key={name}
      aria-pressed={sore.includes(name)} onClick={() => setSore(sore.includes(name) ? sore.filter((item) => item !== name) : [...sore, name])}>{name}</button>)}</div>
    <p className="muted">Short sleep, low energy, or sore muscles make today’s workout a little lighter. Your next full session picks up where you left off. For pain that is sharp or doesn’t go away, stop and see a health professional.</p>
  </Sheet>;
}
