import { useEffect, useRef, useState } from "react";
import CheckRounded from "@mui/icons-material/CheckRounded";
import MicNoneRounded from "@mui/icons-material/MicNoneRounded";
import { readSpokenSet } from "../data/spokenSet";
import Sheet from "./Sheet";

function Stepper({ label, unit, value, step, min, onChange }) {
  const number = Number(value) || 0;
  return <div className="quick-stepper" role="group" aria-label={label}>
    <button type="button" className="secondary" aria-label={"Less " + unit} disabled={number <= min} onClick={() => onChange(Math.max(min, number - step))}>−</button>
    <span><strong className="tabular">{number}</strong><small>{unit}</small></span>
    <button type="button" className="secondary" aria-label={"More " + unit} onClick={() => onChange(number + step)}>+</button>
  </div>;
}

// The next set, always in reach of a thumb. One tap logs it.
export default function QuickSet({ name, number, total, unit, weight, amount, onChange, onDone, onSpeak }) {
  const step = Number(weight) > 0 && Number(weight) < 20 ? 2.5 : 5;
  return <div className="quick-set" role="group" aria-label="Next set">
    <p><strong>{name}</strong><span>Set {number} of {total}</span></p>
    <div>
      {unit !== "Minutes" && <Stepper label="Weight" unit="lb" value={weight} step={step} min={0} onChange={(value) => onChange({ weight: value || "" })} />}
      <Stepper label={unit} unit={unit === "Reps" ? "reps" : unit === "Seconds" ? "sec" : "min"} value={amount} step={unit === "Seconds" ? 5 : 1} min={1} onChange={(value) => onChange({ amount: value })} />
      <button type="button" className="secondary icon-button" aria-label="Say or type this set" onClick={onSpeak}><MicNoneRounded aria-hidden="true" /></button>
      <button type="button" className="icon-button quick-done" aria-label={`Log set ${number} of ${name}`} onClick={onDone}><CheckRounded aria-hidden="true" /></button>
    </div>
  </div>;
}

const micProblems = {
  "not-allowed": "Microphone access is off. You can type the set, or use the microphone on your keyboard.",
  "service-not-allowed": "Voice isn’t available here. You can type the set, or use the microphone on your keyboard.",
  "no-speech": "I didn’t hear anything. Try again.",
  network: "Voice needs a connection. You can type the set instead.",
};

export function SpokenSet({ name, unit, onUse, onClose }) {
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const [problem, setProblem] = useState("");
  const recognizer = useRef(null);
  const Recognition = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
  const heard = readSpokenSet(text);

  useEffect(() => () => recognizer.current?.abort(), []);

  function listen() {
    if (listening) {
      recognizer.current?.stop();
      return;
    }
    setProblem("");
    setText("");
    const next = new Recognition();
    next.lang = "en-US";
    next.interimResults = true;
    next.onresult = (event) => setText([...event.results].map(([best]) => best.transcript).join(" "));
    next.onerror = ({ error }) => { if (error !== "aborted") setProblem(micProblems[error] ?? "Voice didn’t work. You can type the set instead."); };
    next.onend = () => setListening(false);
    recognizer.current = next;
    try {
      next.start();
      setListening(true);
    } catch {
      setProblem("Voice didn’t start. You can type the set instead.");
    }
  }

  return <Sheet title={"Log " + name} onClose={onClose}>
    <form className="stack" onSubmit={(event) => { event.preventDefault(); if (heard) onUse(heard); }}>
      {Recognition && <button type="button" className="secondary with-icon" aria-pressed={listening} onClick={listen}>
        <MicNoneRounded aria-hidden="true" />{listening ? "Listening… tap to stop" : "Speak"}</button>}
      <label>{Recognition ? "Or type it" : "Type it, or use the microphone on your keyboard"}
        <input value={text} autoComplete="off" maxLength={80} placeholder={unit === "Reps" ? "135 for 8" : unit === "Seconds" ? "45 seconds" : "20 minutes"} onChange={(event) => setText(event.target.value)} /></label>
      <p role="status">{problem || (heard ? "Got it: " + [heard.weight === undefined ? "" : heard.weight ? heard.weight + " lb" : "bodyweight",
        heard.amount === undefined ? "" : heard.amount + " " + unit.toLowerCase(), heard.effort ? "felt " + heard.effort : ""].filter(Boolean).join(", ")
        : text.trim() ? "I didn’t get a weight or reps from that. Try “135 for 8”." : "Try “135 for 8”, “12 reps”, or “60 kilos for 5, hard”.")}</p>
      <button disabled={!heard || listening}>Log this set</button>
      {Recognition && <p className="muted">Your browser or phone turns speech into text, and may send the audio to Apple or Google to do it. GymFit doesn’t record or save it.</p>}
    </form>
  </Sheet>;
}
