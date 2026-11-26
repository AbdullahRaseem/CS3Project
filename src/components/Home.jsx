
import { useState } from "react";
import "./Home.css";
import usePlannerData from "./usePlannerData";
import ExerciseLibrary from "./ExerciseLibrary";
import Training from "./Training";
import Tracker from "./Tracker";
import Nutrition from "./Nutrition";
import { defaultGyms } from "../data/planner";
import "./Planner.css";

// Muscle groups shown on the homepage
const muscleGroups = [
  { name: "Chest", emoji: "💪" },
  { name: "Back", emoji: "🏋️" },
  { name: "Legs", emoji: "🦵" },
  { name: "Shoulders", emoji: "🔥" },
  { name: "Biceps", emoji: "💪" },
  { name: "Triceps", emoji: "🏋️" },
  { name: "Abs", emoji: "⚡" }
];

function Home({ user, onLogout }) {

  const { data, update, storageError, today } = usePlannerData(user);
  const gyms = data.gyms.some((gym) => gym.id === "home") ? data.gyms : [...data.gyms, defaultGyms[1]];
  const gym = gyms.find((item) => item.id === data.selectedGym) ?? gyms[0];
  const [session, setSession] = useState(null);
  const [focus, setFocus] = useState(null);

  // Stores the selected muscle group
  const [selectedMuscle, setSelectedMuscle] = useState("Chest");

  // Controls which page is displayed
  const [activePage, setActivePage] = useState("Home");

  function navigate(page) {
    setActivePage(page);
    window.scrollTo(0, 0);
  }

  function openWorkout(muscle) {
    setFocus((previous) => ({ muscle, revision: (previous?.revision ?? 0) + 1 }));
    navigate("Workouts");
  }

  function startWorkout(routine, scheduledId) {
    if (!session) setSession({ routine, gym: routine.gym || gym.id, started: new Date().getTime(), scheduledId });
    navigate("Workouts");
  }

  function finishWorkout(entry) {
    const saved = update({
      history: [entry, ...data.history],
      scheduled: data.scheduled.filter((item) => item.id !== session.scheduledId),
    });
    if (saved) {
      setSession(null);
      navigate("Progress");
    }
  }

  // Display name from login
  const displayName =
  user?.displayName ||
  user?.email?.split("@")[0] ||
  "Athlete";

  return (
    <div className="gym-home">

      {/* HEADER */}
      <header className="gym-header">
        <div>
          <h2>💪 GymFit</h2>
          <p>Welcome, {displayName}!</p>
        </div>

        <button className="logout-btn" onClick={onLogout}>
          Log Out
        </button>
      </header>

      {/* HOME PAGE */}
      {activePage === "Home" && (
        <main>

          <section className="gym-welcome">
            <p>YOUR FITNESS JOURNEY</p>
            <h1>Ready to train?</h1>
            <span>
              Build your next workout based on your gym.
            </span>
          </section>

          {/* GYM SELECTOR */}
          <section className="gym-selector">
            <h3>📍 Your Gym</h3>

            <select
              aria-label="Your gym"
              value={gym.id}
              onChange={(event) => update({ selectedGym: event.target.value, gyms })}
            >
              {gyms.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>

            <p>
              Workouts will be designed around
              your gym's equipment.
            </p>
          </section>

          {/* FEATURED WORKOUT */}
          <section className="gym-featured">
            <p>FEATURED WORKOUT</p>

            <h2>{selectedMuscle} Day</h2>

            <span>
              Train smarter with exercises selected
              for your gym and muscle group.
            </span>

            <button
              onClick={() => openWorkout(selectedMuscle)}
            >
              View Workout →
            </button>
          </section>

          {/* MUSCLE GROUPS */}
          <section className="gym-muscles">
            <h2>Choose Your Focus</h2>

            <p>
              Select the muscle group you want to train.
            </p>

            <div className="muscle-grid">
              {muscleGroups.map((muscle) => (
                <button
                  key={muscle.name}
                  className={
                    selectedMuscle === muscle.name
                      ? "muscle-card selected"
                      : "muscle-card"
                  }
                  onClick={() => {
                    setSelectedMuscle(muscle.name);
                    openWorkout(muscle.name);
                  }}
                >
                  <span>{muscle.emoji}</span>
                  <h3>{muscle.name}</h3>
                  <p>Explore workouts →</p>
                </button>
              ))}
            </div>
          </section>

        </main>
      )}

      {storageError && <p role="alert">Changes could not be saved in this browser.</p>}
      <div className="planner tracking-pages" hidden={activePage !== "Workouts"}>
        <Training data={{ ...data, gyms }} update={update} gym={gym} focus={focus}
          session={session} start={startWorkout} finish={finishWorkout} cancel={() => setSession(null)} />
      </div>
      {activePage === "Exercises" && <ExerciseLibrary />}
      {["Progress", "Calendar", "Nutrition"].includes(activePage) && (
        <div className="planner tracking-pages">
          {activePage === "Nutrition" ? (
            <Nutrition data={data} update={update} today={today} />
          ) : (
            <Tracker key={activePage} page={activePage} data={data} update={update} today={today} start={startWorkout} />
          )}
        </div>
      )}

{/* PROFILE PAGE */}
{activePage === "Profile" && (
  <main className="gym-page">
    <h1>Your Profile</h1>

    <div className="gym-selector">
      <h3>Account Information</h3>

      <p>Username: {displayName}</p>
      <p>Email: {user?.email}</p>
      <p>User ID: {user?.uid}</p>

      <button onClick={onLogout}>
        Log Out
      </button>
    </div>
  </main>
)}

      {/* BOTTOM NAVIGATION */}
      <nav className="gym-bottom-nav">

        <button
          className={activePage === "Home" ? "active" : ""}
          aria-current={activePage === "Home" ? "page" : undefined}
          onClick={() => navigate("Home")}
        >
          🏠
          <span>Home</span>
        </button>

        <button
          className={activePage === "Workouts" ? "active" : ""}
          aria-current={activePage === "Workouts" ? "page" : undefined}
          onClick={() => navigate("Workouts")}
        >
          🏋️
          <span>Workouts</span>
        </button>

        <button
          className={activePage === "Exercises" ? "active" : ""}
          aria-current={activePage === "Exercises" ? "page" : undefined}
          onClick={() => navigate("Exercises")}
        >
          📚
          <span>Exercises</span>
        </button>

        <button
          className={activePage === "Progress" ? "active" : ""}
          aria-current={activePage === "Progress" ? "page" : undefined}
          onClick={() => navigate("Progress")}
        >
          📊
          <span>Progress</span>
        </button>

        <button
          className={activePage === "Calendar" ? "active" : ""}
          aria-current={activePage === "Calendar" ? "page" : undefined}
          onClick={() => navigate("Calendar")}
        >
          📅
          <span>Calendar</span>
        </button>

        <button
          className={activePage === "Nutrition" ? "active" : ""}
          aria-current={activePage === "Nutrition" ? "page" : undefined}
          onClick={() => navigate("Nutrition")}
        >
          🍎
          <span>Nutrition</span>
        </button>

        <button
          className={activePage === "Profile" ? "active" : ""}
          aria-current={activePage === "Profile" ? "page" : undefined}
          onClick={() => navigate("Profile")}
        >
          👤
          <span>Profile</span>
        </button>

      </nav>

    </div>
  );
}

export default Home;
