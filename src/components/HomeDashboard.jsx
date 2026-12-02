import { useState } from "react";
import ArrowForwardRounded from "@mui/icons-material/ArrowForwardRounded";
import CalendarTodayOutlined from "@mui/icons-material/CalendarTodayOutlined";
import CheckRounded from "@mui/icons-material/CheckRounded";
import DynamicFeedRounded from "@mui/icons-material/DynamicFeedRounded";
import FitnessCenterRounded from "@mui/icons-material/FitnessCenterRounded";
import InsightsRounded from "@mui/icons-material/InsightsRounded";
import MenuBookRounded from "@mui/icons-material/MenuBookRounded";
import PlaceOutlined from "@mui/icons-material/PlaceOutlined";
import PlayArrowRounded from "@mui/icons-material/PlayArrowRounded";
import { dateLabel, localDay, starterRoutines } from "../data/planner";
import { NutritionHome } from "./Nutrition";

const muscles = ["Chest", "Back", "Legs", "Shoulders", "Biceps", "Triceps", "Abs"];
const weekday = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const monthYear = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });
const fullDate = new Intl.DateTimeFormat(undefined, { dateStyle: "full" });

function weekOf(day) {
  const first = new Date(day + "T12:00:00");
  first.setDate(first.getDate() - (first.getDay() + 6) % 7);
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(first);
    date.setDate(first.getDate() + index);
    return date;
  });
}

export default function HomeDashboard({ data, today, displayName, gym, gyms, session, navigate, start, startEmpty, openWorkout, selectGym }) {
  const [selectedDay, setSelectedDay] = useState(null);
  const day = selectedDay ?? today;
  const week = weekOf(day);
  const routines = new Map([...starterRoutines, ...data.routines].map((routine) => [routine.id, routine]));
  const schedule = data.scheduled.flatMap((item) => {
    const routine = item.routineSnapshot ?? routines.get(item.routine);
    return routine ? [{ ...item, workout: routine }] : [];
  });
  const loggedDays = new Set(data.history.map((item) => item.day));
  const plannedDays = new Set(schedule.map((item) => item.day));
  const weekDays = week.map(localDay);
  const trainingDays = weekDays.filter((date) => loggedDays.has(date)).length;
  const dayWorkouts = schedule.filter((item) => item.day === day);
  const planned = dayWorkouts[0];
  const plannedToday = schedule.find((item) => item.day === today);
  const logged = data.history.filter((item) => item.day === day);
  const next = day === today && !planned
    ? schedule.filter((item) => item.day > today).toSorted((a, b) => a.day.localeCompare(b.day))[0]
    : null;

  const title = planned?.workout.name ?? (logged.length ? "Workout logged" : "Schedule a workout");
  const description = planned
    ? [planned.planName, planned.workout.exercises.length + " exercises", dayWorkouts.length > 1 ? `${dayWorkouts.length} workouts planned` : ""].filter(Boolean).join(" · ")
    : logged.length ? logged.map((item) => item.name).join(" · ") : "Pick a routine and give your next session a spot on the calendar.";

  function startFromHome() {
    if (session) navigate("Workouts");
    else if (plannedToday) start(plannedToday.workout, plannedToday.id);
    else startEmpty();
  }

  return <main className="gym-dashboard">
    <section className="dashboard-overview" aria-labelledby="dashboard-title">
      <div className="dashboard-overview-heading">
        <div className="dashboard-identity">
          <span className="dashboard-brand-icon"><FitnessCenterRounded aria-hidden="true" /></span>
          <div><p>GymFit Planner</p><h1 id="dashboard-title">Hi, {displayName}</h1></div>
        </div>
        <button type="button" className="dashboard-calendar-link" aria-label="Open calendar" onClick={() => navigate("Calendar", day)}>
          <CalendarTodayOutlined aria-hidden="true" /><span>Calendar</span>
        </button>
      </div>
      <div className="dashboard-week-heading">
        <h2>{monthYear.format(new Date(day + "T12:00:00"))}</h2>
        <span>{trainingDays} {trainingDays === 1 ? "training day" : "training days"}</span>
      </div>
      <div className="dashboard-week" role="group" aria-label="Training week">
        {week.map((date, index) => {
          const key = weekDays[index];
          const logged = loggedDays.has(key);
          const scheduled = plannedDays.has(key);
          const state = [key === today ? "Today" : "", logged ? "Workout logged" : "", scheduled ? "Workout scheduled" : ""].filter(Boolean);
          return <button type="button" key={key} aria-pressed={day === key} aria-current={today === key ? "date" : undefined}
            aria-label={[fullDate.format(date), ...state].join(", ")} onClick={() => setSelectedDay(key)}>
            <span>{weekday.format(date)}</span>
            <strong>{date.getDate()}</strong>
            <span className="dashboard-day-status" aria-hidden="true">
              {logged ? <CheckRounded /> : scheduled ? <span className="dashboard-day-dot" /> : null}
            </span>
          </button>;
        })}
      </div>
      {day !== today && <button type="button" className="dashboard-text-button" onClick={() => setSelectedDay(null)}>Back to today</button>}
    </section>

    <div className="dashboard-columns">
      <section aria-labelledby="dashboard-session-title">
        <h2 id="dashboard-session-title" className="dashboard-section-title">{day === today ? "Today’s workout" : `Workout for ${dateLabel(day)}`}</h2>
        <div className="dashboard-workout">
          <div className="dashboard-workout-content">
            <div className="dashboard-workout-copy" aria-live="polite">
              <h3>{title}</h3>
              <p>{description}</p>
            </div>
            <span className="dashboard-workout-icon" aria-hidden="true">
              {planned ? <FitnessCenterRounded /> : logged.length ? <CheckRounded /> : <CalendarTodayOutlined />}
            </span>
          </div>
          <button type="button" className="dashboard-card-button" onClick={() => navigate(!planned && logged.length ? "Progress" : "Calendar", day)}>
            {planned ? "View schedule" : logged.length ? "View progress" : "Open workout schedule"}<ArrowForwardRounded aria-hidden="true" />
          </button>
          {next && <button type="button" className="dashboard-text-button" onClick={() => setSelectedDay(next.day)}>
            Next up {dateLabel(next.day)} · {next.workout.name}
          </button>}
        </div>
      </section>

      <section aria-labelledby="dashboard-tools-title">
        <h2 id="dashboard-tools-title" className="dashboard-section-title">Training tools</h2>
        <div className="dashboard-tool-list">
          <button type="button" className="dashboard-tool" onClick={() => navigate("Exercises")}>
            <span className="dashboard-tool-icon"><MenuBookRounded aria-hidden="true" /></span>
            <strong>Exercise library</strong><ArrowForwardRounded aria-hidden="true" />
          </button>
          <button type="button" className="dashboard-tool" onClick={() => navigate("Progress")}>
            <span className="dashboard-tool-icon"><InsightsRounded aria-hidden="true" /></span>
            <strong>Training progress</strong><ArrowForwardRounded aria-hidden="true" />
          </button>
          <button type="button" className="dashboard-tool" onClick={() => navigate("Activity")}>
            <span className="dashboard-tool-icon"><DynamicFeedRounded aria-hidden="true" /></span>
            <strong>Friends activity</strong><ArrowForwardRounded aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>

    <NutritionHome data={data} today={today} onOpen={() => navigate("Nutrition")} />

    <details className="dashboard-setup">
      <summary><PlaceOutlined aria-hidden="true" /><span>Training setup</span><small>{gym.name}</small></summary>
      <div className="dashboard-setup-content">
        <label htmlFor="dashboard-gym">Training location</label>
        <div className="dashboard-gym-controls">
          <select id="dashboard-gym" value={gym.id} onChange={(event) => selectGym(event.target.value)}>
            {gyms.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <button type="button" className="logout-btn" onClick={() => navigate("Gyms")}>Find gyms</button>
        </div>
        <p>Build a workout by muscle group</p>
        <div className="dashboard-muscles">
          {muscles.map((muscle) => <button type="button" className="logout-btn" key={muscle} onClick={() => openWorkout(muscle)}>{muscle}</button>)}
        </div>
      </div>
    </details>

    <div className="dashboard-action">
      <div>
        {session && <span>{session.routine.name} in progress</span>}
        <button type="button" className="dashboard-primary" onClick={startFromHome}>
          <PlayArrowRounded aria-hidden="true" />{session ? "Resume workout" : plannedToday ? "Start today’s workout" : "Start a quick workout"}
        </button>
      </div>
    </div>
  </main>;
}
