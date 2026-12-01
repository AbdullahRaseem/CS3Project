
import { useMemo, useState } from "react";
import CalendarTodayOutlined from "@mui/icons-material/CalendarTodayOutlined";
import FitnessCenterRounded from "@mui/icons-material/FitnessCenterRounded";
import HomeRounded from "@mui/icons-material/HomeRounded";
import InsightsRounded from "@mui/icons-material/InsightsRounded";
import MenuBookRounded from "@mui/icons-material/MenuBookRounded";
import PersonRounded from "@mui/icons-material/PersonRounded";
import PlaceOutlined from "@mui/icons-material/PlaceOutlined";
import RestaurantRounded from "@mui/icons-material/RestaurantRounded";
import "./Home.css";
import usePlannerData from "./usePlannerData";
import Gyms from "./Gyms";
import { publishGymItem } from "../data/gymSharing";
import ExerciseLibrary from "./ExerciseLibrary";
import Training from "./Training";
import Tracker from "./Tracker";
import Nutrition from "./Nutrition";
import { catalog as builtInCatalog, defaultGyms, newRoutine } from "../data/planner";
import HomeDashboard from "./HomeDashboard";
import "./Planner.css";

const navigation = [
  ["Home", HomeRounded],
  ["Workouts", FitnessCenterRounded],
  ["Exercises", MenuBookRounded],
  ["Progress", InsightsRounded],
  ["Calendar", CalendarTodayOutlined],
  ["Nutrition", RestaurantRounded],
  ["Gyms", PlaceOutlined],
  ["Profile", PersonRounded],
];

function Home({ user, onLogout }) {

  const { data, update, storageError, today, syncStatus, retrySync } = usePlannerData(user);
  const catalog = useMemo(() => ({
    ...builtInCatalog, ...Object.fromEntries(data.customExercises.map((item) => [item.id, item])),
  }), [data.customExercises]);
  const gyms = data.gyms.some((gym) => gym.id === "home") ? data.gyms : [...data.gyms, defaultGyms[1]];
  const gym = gyms.find((item) => item.id === data.selectedGym) ?? gyms[0];
  const [session, setSession] = useState(null);
  const [focus, setFocus] = useState(null);

  const [activePage, setActivePage] = useState("Home");
  const [calendarDay, setCalendarDay] = useState(null);

  function navigate(page, day = null) {
    if (page === "Calendar") setCalendarDay(day);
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

  function share(kind, item, gymId = gym.id) {
    return publishGymItem(user, gyms.find((entry) => entry.id === gymId), kind, item);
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

  const displayName = user?.displayName || user?.email?.split("@")[0] || "Athlete";

  return (
    <div className={activePage === "Home" ? "gym-home gym-home-dashboard" : "gym-home"}>
      {activePage === "Home" ? (
        <HomeDashboard data={data} today={today} displayName={displayName} gym={gym} gyms={gyms} session={session}
          navigate={navigate} start={startWorkout} startEmpty={() => startWorkout({ ...newRoutine(), name: "Quick workout" })}
          openWorkout={openWorkout} selectGym={(id) => update({ selectedGym: id, gyms })} />
      ) : (
        <header className="gym-header">
          <div>
            <h2>💪 GymFit</h2>
            <p>Welcome, {displayName}!</p>
          </div>
          <button type="button" className="logout-btn" onClick={onLogout}>Log Out</button>
        </header>
      )}

      {session && !["Workouts", "Home"].includes(activePage) && <aside className="gym-active-workout">
        <span>{session.routine.name} is in progress</span>
        <button type="button" className="logout-btn" onClick={() => navigate("Workouts")}>Resume workout</button>
      </aside>}
      {storageError && <p role="alert">Changes could not be saved in this browser.</p>}
      <div className="planner tracking-pages" hidden={activePage !== "Workouts"}>
        <Training catalog={catalog} minimize={() => navigate("Home")} openCalendar={() => navigate("Calendar")} data={{ ...data, gyms }} update={update} gym={gym} focus={focus}
          session={session} share={share} start={startWorkout} finish={finishWorkout} cancel={() => setSession(null)} />
      </div>
      {activePage === "Exercises" && <ExerciseLibrary items={Object.values(catalog)} />}
      {activePage === "Gyms" && (
        <div className="planner tracking-pages">
          <Gyms gym={gym} data={{ ...data, gyms }} update={update} user={user} share={share} name={(user.displayName || "Gym member").slice(0, 200)} />
        </div>
      )}
      {["Progress", "Calendar", "Nutrition"].includes(activePage) && (
        <div className="planner tracking-pages">
          {activePage === "Nutrition" ? (
            <Nutrition data={data} update={update} today={today} gym={gym} share={share} />
          ) : (
            <Tracker catalog={catalog} gym={gym} key={activePage === "Calendar" ? calendarDay ?? "Calendar" : activePage} page={activePage} data={data} update={update} today={today}
              initialDay={activePage === "Calendar" ? calendarDay ?? today : today} start={startWorkout} />
          )}
        </div>
      )}

      {activePage === "Profile" && (
        <main className="gym-page">
          <h1>Your Profile</h1>
          <div className="gym-selector">
            <h3>Account Information</h3>
            <p>Username: {displayName}</p>
            <p>Email: {user?.email}</p>
            <p>User ID: {user?.uid}</p>
            <p role="status">{syncStatus}</p>
            <p>Private map coordinates stay on this device.</p>
            <button type="button" onClick={retrySync}>Retry Firebase sync</button>
            <button type="button" onClick={onLogout}>Log Out</button>
          </div>
        </main>
      )}

      <nav className="gym-bottom-nav" aria-label="Main navigation">
        {navigation.map(([page, Icon]) => (
          <button type="button" key={page}
            aria-current={activePage === page ? "page" : undefined}
            onClick={() => navigate(page)}>
            <Icon aria-hidden="true" />
            <span>{page}</span>
          </button>
        ))}
      </nav>

    </div>
  );
}

export default Home;
