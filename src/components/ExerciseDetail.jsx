export default function ExerciseDetail({ exercise, headingRef, onOpen, onBack }) {
  return (
    <article className="exercise-detail">
      <button type="button" className="exercise-back" onClick={onBack}>← Back to exercises</button>
      <h1 tabIndex={-1} ref={headingRef}>{exercise.name}</h1>
      <p className="exercise-intro">{exercise.description}</p>
      <dl className="exercise-facts">
        <div><dt>Primary muscle</dt><dd>{exercise.muscle}</dd></div>
        {exercise.secondary.length > 0 && (
          <div><dt>Secondary muscles</dt><dd>{exercise.secondary.join(", ")}</dd></div>
        )}
        <div><dt>Equipment</dt><dd>{exercise.equipment.join(", ")}</dd></div>
        <div><dt>Difficulty</dt><dd>{exercise.difficulty}</dd></div>
        <div><dt>Suggested starting volume</dt><dd>{exercise.prescription}</dd></div>
      </dl>
      <section>
        <h2>How to do it</h2>
        <ol>{exercise.steps.map((step) => <li key={step}>{step}</li>)}</ol>
      </section>
      <div className="exercise-guidance">
        <section><h2>Form and common mistakes</h2><p>{exercise.form}</p></section>
        <section><h2>Safety</h2><p>{exercise.safety}</p></section>
      </div>
      <section>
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
      </section>
    </article>
  );
}
