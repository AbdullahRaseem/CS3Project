
import { useState } from "react";
import "./Home.css";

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

function Home({ username, onLogout }) {

  // Stores the selected gym
  const [selectedGym, setSelectedGym] = useState("lakeway");

  // Stores the selected muscle group
  const [selectedMuscle, setSelectedMuscle] = useState("Chest");

  // Controls which page is displayed
  const [activePage, setActivePage] = useState("Home");

  // Display name from login
  const displayName =
    typeof username === "string"
      ? username
      : username?.displayName || username?.email || "Athlete";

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
              value={selectedGym}
              onChange={(event) => setSelectedGym(event.target.value)}
            >
              <option value="lakeway">
                Crunch Fitness - Lakeway
              </option>
              <option value="custom">
                My Custom Gym
              </option>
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
              onClick={() => setActivePage("Workouts")}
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
                  onClick={() =>
                    setSelectedMuscle(muscle.name)
                  }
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

      {/* WORKOUT PAGE */}
      {activePage === "Workouts" && (
        <main className="gym-page">
          <h1>Your Workout</h1>

          <div className="gym-selector">
            <h3>{selectedMuscle} Workout</h3>

            <p>
              Selected Gym:{" "}
              {selectedGym === "lakeway"
                ? "Crunch Fitness - Lakeway"
                : "My Custom Gym"}
            </p>

            <p>
              Your personalized workout exercises
              will appear here.
            </p>

            <button
              onClick={() => setActivePage("Home")}
            >
              Choose Another Muscle
            </button>
          </div>
        </main>
      )}

      {/* PROGRESS PAGE */}
      {activePage === "Progress" && (
        <main className="gym-page">
          <h1>Your Progress</h1>

          <div className="gym-selector">
            <h3>Workout Statistics</h3>
            <p>
              Your completed workouts and progress
              will appear here.
            </p>
          </div>
        </main>
      )}

      {/* PROFILE PAGE */}
      {activePage === "Profile" && (
        <main className="gym-page">
          <h1>Your Profile</h1>

          <div className="gym-selector">
            <h3>Account Information</h3>
            <p>Username: {displayName}</p>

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
          onClick={() => setActivePage("Home")}
        >
          🏠
          <span>Home</span>
        </button>

        <button
          className={activePage === "Workouts" ? "active" : ""}
          onClick={() => setActivePage("Workouts")}
        >
          🏋️
          <span>Workouts</span>
        </button>

        <button
          className={activePage === "Progress" ? "active" : ""}
          onClick={() => setActivePage("Progress")}
        >
          📊
          <span>Progress</span>
        </button>

        <button
          className={activePage === "Profile" ? "active" : ""}
          onClick={() => setActivePage("Profile")}
        >
          👤
          <span>Profile</span>
        </button>

      </nav>

    </div>
  );
}

export default Home;
