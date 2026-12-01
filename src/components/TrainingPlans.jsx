import { useState } from "react";
import { localDay, makeId, starterRoutines } from "../data/planner";
import { generateTrainingPlan, planSession, scheduleTrainingPlan, splits, workoutLevels } from "../data/workoutPlans";

export default function TrainingPlans({ data, update, gym, draft, setDraft, start, catalog }) {
  const [split, setSplit] = useState("Full body");
  const [message, setMessage] = useState("");
  const today = localDay();
  const plans = data.trainingPlans;
  const workouts = [...data.routines, ...starterRoutines];

  function generate(event) {
    event.preventDefault();
    const { name, days, level } = Object.fromEntries(new FormData(event.currentTarget));
    const plan = generateTrainingPlan({ name, split, count: Number(days), level, gym });
    if (!plan) {
      setMessage("This split needs workouts that match your equipment and level. Try Full body, update your equipment, or build a plan manually.");
      return;
    }
    setDraft(plan);
    requestAnimationFrame(() => document.getElementById("training-plan-draft")?.scrollIntoView({ block: "start" }));
    setMessage("Plan generated. Review the sessions and save it below.");
  }

  function save(event) {
    event.preventDefault();
    const name = draft.name.trim();
    if (!name || !draft.sessions.length || draft.sessions.some((session) => !session.label.trim())) return;
    const plan = { ...draft, name, sessions: draft.sessions.map((session) => ({ ...session, label: session.label.trim() })) };
    const next = plans.some((item) => item.id === plan.id)
      ? plans.map((item) => item.id === plan.id ? plan : item)
      : [plan, ...plans];
    if (update({ trainingPlans: next })) {
      setDraft(null);
      setMessage("Training plan saved.");
    }
  }

  function move(index, shift) {
    const sessions = [...draft.sessions];
    const next = index + shift;
    if (!sessions[next]) return;
    [sessions[index], sessions[next]] = [sessions[next], sessions[index]];
    setDraft({ ...draft, sessions });
  }

  function schedule(event, plan) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const entries = scheduleTrainingPlan({
      plan, startDay: fields.get("day"), weeks: Number(fields.get("weeks")), scheduled: data.scheduled,
    });
    if (!entries.length) {
      setMessage("No new entries. Check the start date or whether this plan is already on your calendar.");
      return;
    }
    if (update({ scheduled: [...data.scheduled, ...entries] })) {
      setMessage(`${entries.length} ${entries.length === 1 ? "workout" : "workouts"} added to Calendar.`);
    }
  }

  return <>
    <form className="panel" onSubmit={generate}>
      <h2>Generate a training plan</h2>
      <p>The generator picks saved presets in your split order and checks each exercise against the equipment at {gym.name} and your experience setting. It prefers different routines when available. You can change the sessions before saving.</p>
      <div className="planner-fields">
        <label>Plan name<input name="name" required maxLength={80} placeholder="My weekly plan" /></label>
        <label>Split<select value={split} onChange={(event) => setSplit(event.target.value)}>
          {Object.keys(splits).map((name) => <option key={name}>{name}</option>)}
        </select></label>
        <label>Workouts per week<select name="days" key={split} defaultValue="3">
          {(split === "Push / pull / legs" ? [3] : [2, 3, 4]).map((count) => <option key={count}>{count}</option>)}
        </select></label>
        <label>Experience<select name="level" defaultValue={data.preferences.experience}>
          {workoutLevels.map((level) => <option key={level}>{level}</option>)}
        </select></label>
      </div>
      <div className="actions">
        <button>Generate plan</button>
        <button className="secondary" type="button" onClick={() => {
          if (!draft || window.confirm("Replace the current plan draft?")) {
            setDraft({ id: makeId(), name: "", sessions: [] });
            setMessage("");
          }
        }}>Build a plan manually</button>
      </div>
    </form>
    <p role="status">{message}</p>
    {draft && <form id="training-plan-draft" className="panel" onSubmit={save}>
      <h2>Edit training plan</h2>
      <label>Training plan name<input value={draft.name} required maxLength={80} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></label>
      <label>Add a preset or saved workout<select value="" disabled={draft.sessions.length >= 7} onChange={(event) => {
        const routine = workouts.find((item) => item.id === event.target.value);
        if (routine) setDraft({ ...draft, sessions: [...draft.sessions, planSession(routine)] });
      }}>
        <option value="">Choose a workout…</option>
        {workouts.map((routine) => <option value={routine.id} key={routine.id}>{routine.name}</option>)}
      </select></label>
      {!draft.sessions.length && <p>Choose at least one workout to save a plan.</p>}
      {draft.sessions.length === 7 && <p>This plan has seven sessions.</p>}
      <ol className="training-plan-sessions">
        {draft.sessions.map((session, index) => <li key={session.id}>
          <label>Session {index + 1} label<input value={session.label} required maxLength={80} onChange={(event) => setDraft({
            ...draft, sessions: draft.sessions.map((item) => item.id === session.id ? { ...item, label: event.target.value } : item),
          })} /></label>
          <p>{session.routine.exercises.map((id) => catalog[id]?.name).filter(Boolean).join(" · ")}</p>
          <div className="actions">
            <button type="button" className="secondary" aria-label={`Move session ${index + 1} up`} disabled={index === 0} onClick={() => move(index, -1)}>Move up</button>
            <button type="button" className="secondary" aria-label={`Move session ${index + 1} down`} disabled={index === draft.sessions.length - 1} onClick={() => move(index, 1)}>Move down</button>
            <button type="button" className="secondary" aria-label={`Remove session ${index + 1}`} onClick={() => setDraft({ ...draft, sessions: draft.sessions.filter((item) => item.id !== session.id) })}>Remove</button>
          </div>
        </li>)}
      </ol>
      <div className="actions">
        <button disabled={!draft.sessions.length}>Save plan</button>
        <button type="button" className="secondary" onClick={() => setDraft(null)}>Cancel</button>
      </div>
    </form>}
    <section className="panel"><h2>My training plans</h2>
      {!plans.length && <p>Saved plans will appear here.</p>}
      {plans.map((plan) => <article className="routine" key={plan.id}>
        <h3>{plan.name}</h3>
        <ol className="training-plan-sessions">
          {plan.sessions.map(({ id, label, routine }) => <li key={id}><div className="planner-row">
            <div><strong>{label}</strong><p>{routine.exercises.map((exercise) => catalog[exercise]?.name).filter(Boolean).join(" · ")}</p></div>
            <button className="secondary" onClick={() => start({ ...routine, name: label })}>Start {label}</button>
          </div></li>)}
        </ol>
        <form className="actions" onSubmit={(event) => schedule(event, plan)}>
          <label>First workout date<input type="date" name="day" min={today} defaultValue={today} required /></label>
          <label>Weeks<select name="weeks">{[1, 2, 3, 4].map((weeks) => <option key={weeks}>{weeks}</option>)}</select></label>
          <button>Add to Calendar</button>
        </form>
        <div className="actions">
          <button className="secondary" onClick={() => setDraft(plan)}>Edit plan</button>
          <button className="secondary" onClick={() => {
            if (window.confirm("Remove this plan? Scheduled workouts will stay on your calendar.") &&
                update({ trainingPlans: plans.filter((item) => item.id !== plan.id) })) {
              if (draft?.id === plan.id) setDraft(null);
              setMessage("Plan removed.");
            }
          }}>Remove plan</button>
        </div>
      </article>)}
    </section>
  </>;
}
