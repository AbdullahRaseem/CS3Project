import ExerciseVisual from "./ExerciseVisual";
import "./ExerciseLibrary.css";

export default function ExerciseDetail({ exercise, headingRef, onOpen, onBack, backLabel = "Back to exercises" }) {
  return (
    <article className="exercise-detail">
      <button type="button" className="exercise-back" onClick={onBack}>← {backLabel}</button>
      <h1 className="exercise-title" tabIndex={-1} ref={headingRef}>{exercise.name}</h1>
      {exercise.description && <p className="exercise-intro">{exercise.description}</p>}
      <ExerciseVisual key={exercise.id} exercise={exercise} />
      {!exercise.images?.length && exercise.custom && <p className="exercise-intro">Your custom exercise. Your own notes appear above.</p>}
      {exercise.steps.length > 0 && <section>
        <h2>How to do it</h2>
        <ol>{exercise.steps.map((step) => <li key={step}>{step}</li>)}</ol>
      </section>}
      <dl className="exercise-facts">
        <div><dt>{["Cardio", "Mobility"].includes(exercise.muscle) ? "Activity type" : "Primary muscle"}</dt><dd>{exercise.muscle}</dd></div>
        {exercise.secondary.length > 0 && (
          <div><dt>Secondary muscles</dt><dd>{exercise.secondary.join(", ")}</dd></div>
        )}
        <div><dt>Equipment</dt><dd>{exercise.equipment.join(", ")}</dd></div>
        <div><dt>Difficulty</dt><dd>{exercise.difficulty}</dd></div>
        {exercise.prescription && <div><dt>Suggested starting volume</dt><dd>{exercise.prescription}</dd></div>}
      </dl>
      {(exercise.form || exercise.safety) && <div className="exercise-guidance">
        {exercise.form && <section><h2>Form cues</h2><p>{exercise.form}</p></section>}
        {exercise.safety && <section><h2>Safety</h2><p>{exercise.safety}</p></section>}
      </div>}
      {exercise.variations.length > 0 && <section>
        <h2>Variations and alternatives</h2>
        <ul>
          {exercise.variations.map((variation) => (
            <li key={variation.name}>
              {variation.id ? (
                <button type="button" className="exercise-link" onClick={() => onOpen(variation.id)}>
                  {variation.name} →
                </button>
              ) : (
                <><strong>{variation.name}</strong><p>{variation.note}</p></>
              )}
            </li>
          ))}
        </ul>
      </section>}
    </article>
  );
}
