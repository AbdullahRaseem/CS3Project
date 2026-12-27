import { useState } from "react";
import BoltRounded from "@mui/icons-material/BoltRounded";
import CheckRounded from "@mui/icons-material/CheckRounded";
import GroupsRounded from "@mui/icons-material/GroupsRounded";
import PlaceOutlined from "@mui/icons-material/PlaceOutlined";
import PlayArrowRounded from "@mui/icons-material/PlayArrowRounded";
import { dateLabel, localDay, starterRoutines, volume } from "../data/planner";
import { diaryFields, diaryTotals } from "../data/mealPlans";
import { useFriendActivity } from "../data/friendActivity";
import { useConnections } from "../data/social";
import { weekOf, weekStreak } from "../data/training";
import { workoutMetadata } from "../data/workoutPlans";
import CoachCard from "./CoachCard";
import { Elapsed } from "./Timers";
import { ExerciseStack } from "./ExerciseVisual";

const muscles = ["Chest", "Back", "Legs", "Shoulders", "Biceps", "Triceps", "Abs"];
const weekday = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const longDay = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" });
const fullDate = new Intl.DateTimeFormat(undefined, { dateStyle: "full" });
const plural = (count, word, many = word + "s") => `${count} ${count === 1 ? word : many}`;

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

export default function HomeDashboard({ user, data, catalog, today, displayName, gym, gyms, session, update, navigate, start, startEmpty, openWorkout, selectGym }) {
  const [selectedDay, setSelectedDay] = useState(null);
  const [friendsOpen, setFriendsOpen] = useState(false);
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
  const weekEntries = data.history.filter((item) => weekDays.includes(item.day));
  const meals = data.meals.filter((entry) => entry.day === today);
  const totals = diaryTotals(meals);
  const last = data.history[0];
  const weeklyGoal = data.preferences.weeklyGoal ?? 3;
  const streak = weekStreak(data.history, today, weeklyGoal);

  return <main className="gym-dashboard">
    <section aria-labelledby="dashboard-title">
      <div className="dashboard-greeting">
        <p>{longDay.format(new Date(today + "T12:00:00"))}</p>
        <h1 id="dashboard-title">{greeting()}, {displayName}</h1>
      </div>
      <div className="dashboard-week" role="group" aria-label="Training week">
        {week.map((date, index) => {
          const key = weekDays[index];
          const logged = loggedDays.has(key);
          const scheduled = plannedDays.has(key);
          const state = [key === today ? "Today" : "", logged ? "Workout logged" : "", scheduled ? "Workout scheduled" : ""].filter(Boolean);
          return <button type="button" key={key} aria-pressed={day === key} aria-current={today === key ? "date" : undefined}
            aria-label={[fullDate.format(date), ...state].join(", ")} onClick={() => setSelectedDay(key === today ? null : key)}>
            <span>{weekday.format(date)}</span>
            <strong>{date.getDate()}</strong>
            <span className="dashboard-day-status" aria-hidden="true">
              {logged ? <CheckRounded /> : scheduled ? <span className="dashboard-day-dot" /> : null}
            </span>
          </button>;
        })}
      </div>
    </section>

    <DayWorkout day={day} today={today} session={session} schedule={schedule} logged={data.history.filter((item) => item.day === day)}
      catalog={catalog} navigate={navigate} start={start} startEmpty={startEmpty} />

    <CoachCard uid={user.uid} data={data} update={update} today={today} gym={gym} catalog={catalog} busy={Boolean(session)} start={start} />

    <section className="dashboard-section" aria-labelledby="dashboard-routines-title">
      <div className="dashboard-section-heading">
        <h2 id="dashboard-routines-title">{data.routines.length ? "Your routines" : "Start with a routine"}</h2>
        <button type="button" className="dashboard-link" onClick={() => navigate("Workouts")}>See all</button>
      </div>
      <div className="dashboard-routines">
        {(data.routines.length ? data.routines : starterRoutines).slice(0, 6).map((routine) =>
          <button type="button" className="dashboard-routine" key={routine.id} disabled={Boolean(session)} onClick={() => start(routine)} aria-label={"Start " + routine.name}>
            <ExerciseStack ids={routine.exercises} catalog={catalog} />
            <strong>{routine.name}</strong>
            <small>{plural(routine.exercises.length, "exercise")} · ~{workoutMetadata(routine).minutes} min</small>
          </button>)}
      </div>
    </section>

    <div className="dashboard-columns">
      <section className="dashboard-section" aria-labelledby="dashboard-progress-title">
        <div className="dashboard-section-heading"><h2 id="dashboard-progress-title">{weekDays.includes(today) ? "This week" : "Week of " + dateLabel(weekDays[0])}</h2>
          <button type="button" className="dashboard-link" onClick={() => navigate("Progress")}>Progress</button></div>
        <div className="dashboard-card">
          <dl className="dashboard-figures">
            <div><dt>Workouts</dt><dd>{weekEntries.length}</dd></div>
            <div><dt>Sets</dt><dd>{weekEntries.reduce((sum, item) => sum + item.sets.length, 0)}</dd></div>
            <div><dt>Volume</dt><dd>{Math.round(weekEntries.reduce((sum, item) => sum + volume(item.sets), 0)).toLocaleString()} <small>lb</small></dd></div>
          </dl>
          <div className="dashboard-streak">
            <strong>{streak ? `${streak}-week streak` : "Start a streak"}</strong>
            <label>Weekly goal<select value={weeklyGoal} onChange={(event) => update({ preferences: { ...data.preferences, weeklyGoal: Number(event.target.value) } })}>
              {[1, 2, 3, 4, 5, 6, 7].map((count) => <option key={count} value={count}>{plural(count, "workout")}</option>)}
            </select></label>
          </div>
          <p>{last ? `Last workout: ${last.name}, ${dateLabel(last.day)}` : "Your totals appear after your first workout."}</p>
        </div>
      </section>

      <section className="dashboard-section" aria-labelledby="dashboard-food-title">
        <div className="dashboard-section-heading"><h2 id="dashboard-food-title">Food diary</h2>
          <button type="button" className="dashboard-link" onClick={() => navigate("Nutrition")}>{meals.length ? "Open diary" : "Log food"}</button></div>
        <div className="dashboard-card">
          <dl className="dashboard-figures is-four">
            {diaryFields.map(([key, label, unit]) => <div key={key}><dt>{label}</dt><dd>{Math.round(totals[key]).toLocaleString()} <small>{unit}</small></dd></div>)}
          </dl>
          <p>{!meals.length ? "Nothing logged today." : totals.unlabeled
            ? `${plural(meals.length, "entry", "entries")} today, ${totals.unlabeled} without full label values.`
            : `${plural(meals.length, "entry", "entries")} today.`}</p>
        </div>
      </section>
    </div>

    <section aria-label="More on Home">
      <details className="dashboard-card dashboard-more" onToggle={(event) => setFriendsOpen(event.currentTarget.open)}>
        <summary><GroupsRounded aria-hidden="true" />Friend activity</summary>
        {friendsOpen && <FriendPreview user={user} navigate={navigate} />}
      </details>
      <details className="dashboard-card dashboard-more">
        <summary><PlaceOutlined aria-hidden="true" />Training at<small>{gym.name}</small></summary>
        <div className="dashboard-more-body planner">
          <label>Training location
            <select value={gym.id} onChange={(event) => selectGym(event.target.value)}>
              {gyms.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select></label>
          <div className="actions"><button type="button" className="secondary" onClick={() => navigate("Gyms")}>Find gyms</button></div>
          <p>Generate a workout for a muscle group</p>
          <div className="actions">
            {muscles.map((muscle) => <button type="button" className="secondary" key={muscle} onClick={() => openWorkout(muscle)}>{muscle}</button>)}
          </div>
        </div>
      </details>
    </section>
  </main>;
}

function DayWorkout({ day, today, session, schedule, logged, catalog, navigate, start, startEmpty }) {
  const planned = schedule.filter((item) => item.day === day);
  const next = schedule.filter((item) => item.day > today).toSorted((a, b) => a.day.localeCompare(b.day))[0];
  const isToday = day === today;

  if (session && isToday) return <section className="dashboard-hero" aria-label="Workout in progress">
    <p>In progress · <Elapsed since={session.started} /></p>
    <h2>{session.routine.name}</h2>
    <div className="dashboard-hero-actions">
      <button type="button" className="dashboard-primary" onClick={() => navigate("Workouts")}><PlayArrowRounded aria-hidden="true" />Resume workout</button>
    </div>
  </section>;

  if (planned.length) {
    const { workout, id, planName } = planned[0];
    return <section className="dashboard-hero" aria-label="Planned workout">
      <p>{[isToday ? "Today’s workout" : dateLabel(day), planName, planned.length > 1 ? `${planned.length} planned` : ""].filter(Boolean).join(" · ")}</p>
      <h2>{workout.name}</h2>
      <div className="dashboard-hero-exercises"><ExerciseStack ids={workout.exercises} catalog={catalog} />
        <span>{plural(workout.exercises.length, "exercise")} · ~{workoutMetadata(workout).minutes} min</span></div>
      <div className="dashboard-hero-actions">
        {isToday && <button type="button" className="dashboard-primary" onClick={() => start(workout, id)}><PlayArrowRounded aria-hidden="true" />Start workout</button>}
        <button type="button" className="dashboard-quiet" onClick={() => navigate("Calendar", day)}>{isToday ? "Change" : "View schedule"}</button>
      </div>
    </section>;
  }

  if (logged.length) return <section className="dashboard-hero" aria-label="Logged workout">
    <p>{isToday ? "Done for today" : dateLabel(day)}</p>
    <h2>{logged.map((item) => item.name).join(", ")}</h2>
    <p>{plural(logged.reduce((sum, item) => sum + item.sets.length, 0), "set")} logged</p>
    <div className="dashboard-hero-actions">
      <button type="button" className="dashboard-quiet" onClick={() => navigate("Progress")}>View progress</button>
      {isToday && <button type="button" className="dashboard-quiet" onClick={startEmpty}>Start another</button>}
    </div>
  </section>;

  return <section className="dashboard-hero" aria-label="Workout">
    <p>{isToday ? "Nothing planned today" : dateLabel(day)}</p>
    <h2>{isToday ? "Ready to train?" : day < today ? "No workout logged" : "Nothing planned"}</h2>
    {isToday && <p>{next ? `Next up: ${next.workout.name}, ${dateLabel(next.day)}` : "Start now and add exercises as you go."}</p>}
    <div className="dashboard-hero-actions">
      {isToday && <button type="button" className="dashboard-primary" onClick={startEmpty}><BoltRounded aria-hidden="true" />Start workout</button>}
      <button type="button" className="dashboard-quiet" onClick={() => navigate("Calendar", day)}>{day < today ? "Open calendar" : "Schedule one"}</button>
    </div>
  </section>;
}

function FriendPreview({ user, navigate }) {
  const { friends, loading: loadingFriends } = useConnections(user);
  const activity = useFriendActivity(user.uid, friends);
  const names = new Map(friends.map(({ id, name }) => [id, name]));
  const posts = activity.posts.filter((post) => post.author !== user.uid).slice(0, 3);
  return <div className="dashboard-more-body">
    {posts.map((post) => <div className="dashboard-friend" key={post.author + post.id}>
      <div><strong>{names.get(post.author) ?? "Gym member"}</strong>
        <p>{post.text || "Shared a workout"}</p>
        {post.routine && <small>{post.routine.name} · {plural(post.routine.exercises?.length ?? 0, "exercise")}</small>}</div>
    </div>)}
    {!posts.length && <p>{loadingFriends || activity.loading ? "Loading posts…" : friends.length ? "Your friends haven’t posted yet." : "Add friends to see their workouts here."}</p>}
    <button type="button" className="dashboard-link" onClick={() => navigate(friends.length || loadingFriends ? "Activity" : "People")}>
      {friends.length || loadingFriends ? "See all activity" : "Find friends"}</button>
  </div>;
}
