import { useEffect, useRef, useState } from "react";
import CameraswitchRounded from "@mui/icons-material/CameraswitchRounded";
import { formSummary, repCue } from "../data/formCheck";
import { createRepCounter } from "../data/repCounter";
import { loadPoseModel } from "../data/poseModel";
import { alertFeedback, tapFeedback } from "../native";
import Sheet from "./Sheet";
import useCamera from "./useCamera";
import "./Camera.css";

const readySeconds = 5;

export default function RepCounter({ exercise, movement, onUse, onClose }) {
  const [facing, setFacing] = useState("user");
  const [model, setModel] = useState({ status: "loading" });
  const [reps, setReps] = useState(0);
  const [seconds, setSeconds] = useState(readySeconds);
  const [visible, setVisible] = useState(true);
  const [form, setForm] = useState([]);
  const [cue, setCue] = useState("");
  const summary = formSummary(form, movement);
  const { video, status, message } = useCamera(facing);
  const canvas = useRef(null);
  const live = status === "ready" && model.status === "ready";
  const counting = live && seconds === 0;

  useEffect(() => {
    let closed = false;
    let landmarker;
    loadPoseModel().then((loaded) => {
      if (closed) loaded.close();
      else {
        landmarker = loaded;
        setModel({ status: "ready", landmarker: loaded });
      }
    }).catch(() => { if (!closed) setModel({ status: "error" }); });
    return () => { closed = true; landmarker?.close(); };
  }, []);

  // Time to step back, so setting the phone down isn't counted.
  useEffect(() => {
    if (!live || seconds === 0) return;
    const timer = setTimeout(() => {
      if (seconds === 1) alertFeedback();
      setSeconds(seconds - 1);
    }, 1000);
    return () => clearTimeout(timer);
  }, [live, seconds]);

  useEffect(() => {
    if (!live) return;
    let lock;
    let closed = false;
    navigator.wakeLock?.request("screen").then((next) => { if (closed) next.release(); else lock = next; }).catch(() => {});
    return () => { closed = true; lock?.release().catch(() => {}); };
  }, [live]);

  useEffect(() => {
    if (!live) return;
    const counter = counting ? createRepCounter(movement) : null;
    const element = canvas.current;
    const context = element.getContext("2d");
    let frame;
    let lastRun = 0;
    let lastSeen = performance.now();

    function draw(points) {
      element.width = video.current.videoWidth;
      element.height = video.current.videoHeight;
      if (!points) return;
      context.lineWidth = element.width / 90;
      context.lineCap = "round";
      context.lineJoin = "round";
      context.strokeStyle = "#86c5ff";
      for (const side of movement.joints) {
        if (side.some((point) => (points[point]?.visibility ?? 0) < 0.5)) continue;
        context.beginPath();
        side.forEach((point) => context.lineTo(points[point].x * element.width, points[point].y * element.height));
        context.stroke();
      }
    }

    function run(time) {
      frame = requestAnimationFrame(run);
      // About 15 checks a second is plenty for a rep and keeps the phone cool.
      if (time - lastRun < 62 || !video.current?.videoWidth || video.current.readyState < 2) return;
      lastRun = time;
      const { landmarks, worldLandmarks } = model.landmarker.detectForVideo(video.current, time);
      draw(landmarks[0]);
      if (!counter) return;
      const result = counter.update(landmarks[0] ?? [], worldLandmarks[0] ?? [], time);
      if (result.visible) lastSeen = time;
      setVisible(time - lastSeen < 1200);
      if (result.partial) setCue("Too short to count");
      if (result.counted) {
        tapFeedback();
        setReps((value) => value + 1);
        setForm((value) => [...value, result.rep]);
        setCue(repCue(result.rep, movement));
      }
    }
    frame = requestAnimationFrame(run);
    return () => cancelAnimationFrame(frame);
  }, [live, counting, movement, model, video]);

  const failed = status === "error" || model.status === "error";
  const hint = message || (model.status === "error" ? "The rep counter couldn’t load. Check your connection and try again."
    : status === "ready" && !live ? "Setting up body tracking. The first time takes a little longer…"
      : !live ? "Starting the camera…" : seconds > 0 ? movement.tip
      : visible ? "Counting. Move at a steady pace." : "I can’t see you clearly. " + movement.tip);

  return <Sheet title={"Count reps: " + exercise.name} onClose={onClose} className="rep-counter" footer={<>
    <button type="button" disabled={!reps} onClick={() => onUse(reps, summary?.nearLimit)}>Use {reps} {reps === 1 ? "rep" : "reps"}</button>
    <button type="button" className="secondary" disabled={!live} onClick={() => { setReps(0); setForm([]); setCue(""); setSeconds(readySeconds); setVisible(true); }}>Start over</button></>}>
    <div className={"camera-view" + (facing === "user" ? " is-mirrored" : "")} hidden={failed}>
      <video ref={video} muted playsInline aria-label="Camera preview" />
      <canvas ref={canvas} aria-hidden="true" />
      <strong className="rep-count" aria-live="polite" aria-label={counting ? `${reps} reps` : `Starting in ${seconds}`}>{counting ? reps : live ? seconds : ""}</strong>
      {cue && counting && <span className="rep-cue" role="status">{cue}</span>}
      <button type="button" className="secondary icon-button camera-flip" aria-label="Switch camera"
        onClick={() => setFacing(facing === "user" ? "environment" : "user")}><CameraswitchRounded aria-hidden="true" /></button>
    </div>
    <p role="status">{hint}</p>
    <div className="camera-row rep-adjust">
      <span>Fix the count</span>
      <button type="button" className="secondary" aria-label="One rep fewer" disabled={!reps} onClick={() => setReps(reps - 1)}>−1</button>
      <button type="button" className="secondary" aria-label="One rep more" onClick={() => setReps(reps + 1)}>+1</button>
    </div>
    {summary && <section className="form-check" aria-label="Form check">
      <h3>Form check</h3>
      <dl>{summary.rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
      {summary.tips.map((tip) => <p key={tip}>{tip}</p>)}
    </section>}
    <p className="muted">Video stays on this device and isn’t recorded. Counts and form checks are estimates from one camera, so they can be off. They can’t tell you if a lift is safe for you.</p>
  </Sheet>;
}
