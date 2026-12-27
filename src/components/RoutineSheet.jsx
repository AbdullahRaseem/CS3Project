import { useState } from "react";
import ChevronRightRounded from "@mui/icons-material/ChevronRightRounded";
import { exerciseUnit } from "../data/planner";
import { exerciseTarget } from "../data/workoutPlans";
import { ExerciseThumbnail } from "./ExerciseVisual";
import ExerciseDetail from "./ExerciseDetail";
import Sheet from "./Sheet";

// Shows what's in a routine before starting it. Each exercise opens its form guide in place.
export default function RoutineSheet({ routine, catalog, detail, onClose, footer }) {
  const [exercise, setExercise] = useState(null);
  return <Sheet title={exercise ? "Form guide" : routine.name} onClose={onClose} footer={exercise ? null : footer}>
    {exercise ? <ExerciseDetail exercise={exercise} backLabel={"Back to " + routine.name} onBack={() => setExercise(null)}
      headingRef={(node) => node?.focus()} onOpen={(id) => { if (catalog[id]) setExercise(catalog[id]); }} /> : <>
      {detail && <p className="muted routine-sheet-detail">{detail}</p>}
      {routine.description && <p>{routine.description}</p>}
      <ul className="routine-sheet-list">
        {routine.exercises.map((id) => {
          const item = catalog[id];
          const target = exerciseTarget(routine, id);
          return <li key={id}><button type="button" disabled={!item} onClick={() => setExercise(item)}>
            {item && <ExerciseThumbnail exercise={item} />}
            <span><strong>{item?.name ?? "Exercise unavailable"}</strong>
              <small>{target.sets} × {target.amount} {exerciseUnit(id, catalog).toLowerCase()} · {target.rest}s rest</small></span>
            <ChevronRightRounded aria-hidden="true" />
          </button></li>;
        })}
      </ul>
    </>}
  </Sheet>;
}
