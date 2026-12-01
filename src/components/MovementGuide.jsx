import { useEffect, useRef, useState } from "react";
import ExerciseDetail from "./ExerciseDetail";

export default function MovementGuide({ initialExercise, catalog, close }) {
  const dialog = useRef(null);
  const [exercise, setExercise] = useState(initialExercise);
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  return <dialog className="planner exercise-picker-dialog" ref={dialog} aria-label={"Exercise guide for " + exercise.name}
    onCancel={(event) => { event.preventDefault(); close(); }}>
    <div className="gymfit-dialog-body">
      <ExerciseDetail exercise={exercise} onBack={close} backLabel="Back to workout"
        headingRef={(node) => node?.focus()} onOpen={(id) => { if (catalog[id]) setExercise(catalog[id]); }} />
    </div>
  </dialog>;
}
