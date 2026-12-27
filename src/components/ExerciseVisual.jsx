import { useEffect, useRef, useState } from "react";
import FitnessCenterRounded from "@mui/icons-material/FitnessCenterRounded";
import PauseRounded from "@mui/icons-material/PauseRounded";
import PlayArrowRounded from "@mui/icons-material/PlayArrowRounded";
import { demonstrationBase, demonstrationCredit, photoBase, photoCredit } from "../data/exerciseCatalog";
import MachineFormDiagram, { illustratedMachineIds } from "./MachineFormDiagram";
import "./ExerciseVisual.css";

const diagramFrames = [{ label: "Start position" }, { label: "End position" }];
const squatFrames = [{ label: "Standing position" }, { label: "Lowered position" }];
const rawSource = "https://raw.githubusercontent.com/";
const fallbackSource = (base) => rawSource + base.replace("https://cdn.jsdelivr.net/gh/", "").replace("@", "/");

function ExercisePhoto({ exercise, frame, thumbnail = false }) {
  const [attempt, setAttempt] = useState(0);
  const primary = exercise.imageSource === "free-exercise-db" ? photoBase : demonstrationBase;

  if (attempt >= 2) {
    return thumbnail ? <FitnessCenterRounded aria-hidden="true" /> : <p>Image unavailable. Use the written steps below.</p>;
  }

  return <img src={(attempt === 0 ? primary : fallbackSource(primary)) + frame.file}
    alt={thumbnail ? "" : exercise.name + " · " + frame.label}
    width={thumbnail ? 40 : 512} height={thumbnail ? 40 : 512}
    loading={thumbnail ? "lazy" : undefined} decoding="async" referrerPolicy="no-referrer"
    onError={() => setAttempt((count) => count + 1)} />;
}

export function ExerciseThumbnail({ exercise }) {
  const frame = exercise.images?.[0];
  return <span className="exercise-thumbnail" aria-hidden="true">
    {frame ? <ExercisePhoto exercise={exercise} frame={frame} thumbnail /> : <FitnessCenterRounded aria-hidden="true" />}
  </span>;
}

export function ExerciseStack({ ids, catalog, limit = 4 }) {
  const items = ids.map((id) => catalog[id]).filter(Boolean);
  return <span className="exercise-stack" aria-hidden="true">
    {items.slice(0, limit).map((item) => <ExerciseThumbnail key={item.id} exercise={item} />)}
    {items.length > limit && <span className="exercise-thumbnail exercise-stack-more">+{items.length - limit}</span>}
  </span>;
}

export default function ExerciseVisual({ exercise }) {
  const [playing, setPlaying] = useState(false);
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setStep((value) => value + 1), 950);
    return () => clearInterval(timer);
  }, [playing]);
  const wallSlide = exercise.id === "wall-slide";
  const machine = illustratedMachineIds.has(exercise.id);
  const usesPhotos = exercise.imageSource === "free-exercise-db";
  const frames = machine && exercise.id.endsWith("-squat") ? squatFrames
    : wallSlide || machine ? diagramFrames : exercise.images ?? [];
  if (!frames.length) return null;

  return <section className="exercise-visual" aria-label="Exercise demonstration">
    <div className={"exercise-visual-frames" + (playing ? " is-playing" : "")} data-count={frames.length}>
      {frames.map((frame, index) => {
        const label = exercise.name + " · " + frame.label;
        return <figure key={frame.label} data-active={step % frames.length === index}>
          <div className="exercise-visual-frame">
            {wallSlide ? <MovementDiagram end={index === 1} label={label} />
              : machine ? <MachineFormDiagram exerciseId={exercise.id} end={index === 1} label={label} />
              : <ExercisePhoto exercise={exercise} frame={frame} />}
          </div>
          <figcaption>{frame.label}</figcaption>
        </figure>;
      })}
    </div>
    {frames.length > 1 && <button type="button" className="exercise-play" aria-pressed={playing} onClick={() => setPlaying(!playing)}>
      {playing ? <PauseRounded aria-hidden="true" /> : <PlayArrowRounded aria-hidden="true" />}{playing ? "Show side by side" : "Play movement"}
    </button>}
    {machine && <small>Diagram shows the movement. Follow the setup instructions on your machine.</small>}
    {!wallSlide && !machine && <small>
      <a href={usesPhotos ? photoCredit : demonstrationCredit} rel="noreferrer" target="_blank">
        {usesPhotos ? "Photos from Free Exercise DB" : "Exercise data by RepDB (repdb.co)"}
      </a>
    </small>}
  </section>;
}

function MovementDiagram({ end, label }) {
  const canvas = useRef(null);
  useEffect(() => {
    const ctx = canvas.current.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, 242, 225);
    const line = (points, color, width) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(...points[0]);
      for (const point of points.slice(1)) ctx.lineTo(...point);
      ctx.stroke();
    };
    const body = "#8ddcff";
    ctx.fillStyle = "#1b3957";
    ctx.fillRect(32, 10, 178, 162);
    line([[120, 68], [120, 125]], body, 21);
    line([[120, 121], [101, 193]], body, 10);
    line([[120, 121], [139, 193]], body, 10);
    line(end ? [[118, 72], [91, 53], [77, 18]] : [[118, 72], [83, 80], [84, 48]], "#ffd9a1", 10);
    line(end ? [[124, 72], [151, 53], [165, 18]] : [[124, 72], [159, 80], [158, 48]], "#ffd9a1", 10);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(121, 45, 12, 0, Math.PI * 2);
    ctx.fill();
    line([[54, 198], [190, 198]], "#405d7a", 2);
  }, [end]);
  return <canvas ref={canvas} width="242" height="225" role="img" aria-label={label}>{label}</canvas>;
}
