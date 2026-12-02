import { useMemo, useRef, useState } from "react";
import CloseRounded from "@mui/icons-material/CloseRounded";
import ForumOutlined from "@mui/icons-material/ForumOutlined";
import DynamicFeedRounded from "@mui/icons-material/DynamicFeedRounded";
import MoreHorizRounded from "@mui/icons-material/MoreHorizRounded";
import CalendarTodayOutlined from "@mui/icons-material/CalendarTodayOutlined";
import FitnessCenterRounded from "@mui/icons-material/FitnessCenterRounded";
import HomeRounded from "@mui/icons-material/HomeRounded";
import InsightsRounded from "@mui/icons-material/InsightsRounded";
import MenuBookRounded from "@mui/icons-material/MenuBookRounded";
import PersonRounded from "@mui/icons-material/PersonRounded";
import PlaceOutlined from "@mui/icons-material/PlaceOutlined";
import ChatBubbleOutlineRounded from "@mui/icons-material/ChatBubbleOutlineRounded";
import PeopleAltOutlined from "@mui/icons-material/PeopleAltOutlined";
import RestaurantRounded from "@mui/icons-material/RestaurantRounded";
import "./Home.css";
import usePlannerData from "./usePlannerData";
import Gyms from "./Gyms";
import GymCommunities from "./GymCommunities";
import ExerciseLibrary from "./ExerciseLibrary";
import Training from "./Training";
import Tracker from "./Tracker";
import Nutrition from "./Nutrition";
import { catalog as builtInCatalog, defaultGyms, newRoutine } from "../data/planner";
import HomeDashboard from "./HomeDashboard";
import Social from "./Social";
import FriendInvite from "./FriendInvite";
import { clearInviteUrl, incomingInviteToken } from "../data/friendInvites";
import FriendActivity from "./FriendActivity";
import { makeRoutineCopy } from "../data/sharedRoutines";
import "./Planner.css";

const navigation = [
  ["Home", HomeRounded],
  ["Workouts", FitnessCenterRounded],
  ["Activity", DynamicFeedRounded],
  ["Communities", ForumOutlined],
  ["People", PeopleAltOutlined],
];

const additionalPages = [
  ["Messages", ChatBubbleOutlineRounded],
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

  const [inviteToken, setInviteToken] = useState(incomingInviteToken);
  const [activePage, setActivePage] = useState(() => inviteToken ? "People" : "Home");
  const [calendarDay, setCalendarDay] = useState(null);
  const [socialEntry, setSocialEntry] = useState({});
  const [communityPlace, setCommunityPlace] = useState(null);
  const [communityShare, setCommunityShare] = useState(null);
  const [mapPlace, setMapPlace] = useState(null);
  const [activityRoutine, setActivityRoutine] = useState("");
  const morePages = useRef(null);

  function navigate(page, day = null) {
    if (page === "Calendar") setCalendarDay(day);
    if (page === "People" || page === "Messages") setSocialEntry({});
    if (page === "Gyms") setMapPlace(null);
    if (page === "Communities") setCommunityShare(null);
    if (page === "Activity") setActivityRoutine("");
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function openWorkout(muscle) {
    setFocus((previous) => ({ muscle, revision: (previous?.revision ?? 0) + 1 }));
    navigate("Workouts");
  }

  function startWorkout(routine, scheduledId) {
    if (!session) setSession({ routine, gym: routine.gym || gym.id, started: new Date().getTime(), scheduledId });
    navigate("Workouts");
  }

  function openPeople(contact = null, routine = "") {
    navigate(contact || routine ? "Messages" : "People");
    setSocialEntry({ contact, routine });
  }

  function dismissInvite() {
    clearInviteUrl();
    setInviteToken("");
  }

  function postToActivity(routine) {
    navigate("Activity");
    setActivityRoutine(routine.id);
  }

  function openCommunity(place) {
    navigate("Communities");
    setCommunityPlace(place);
  }

  function openMap(place = null) {
    navigate("Gyms");
    setMapPlace(place);
    if (place) setCommunityPlace(place);
  }

  function shareToCommunity(kind, id, gymId) {
    navigate("Communities");
    setCommunityShare({ kind, id, gymId });
  }

  function importRoutine(item, options = {}) {
    if (options.source && data.routines.some((routine) => routine.sharedSource === options.source)) {
      return "That workout is already in My workouts.";
    }
    const routine = makeRoutineCopy(item, options);
    if (!update({ routines: [routine, ...data.routines] })) throw new Error("Your browser couldn’t save the workout.");
    return routine.name + " added to My workouts.";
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
          <button type="button" className="gym-brand" onClick={() => navigate("Home")}>
            <span><FitnessCenterRounded aria-hidden="true" /></span>GymFit
          </button>
          <button type="button" className="gym-header-profile logout-btn" onClick={() => navigate("Profile")}>
            <PersonRounded aria-hidden="true" />Profile
          </button>
        </header>
      )}

      {session && !["Workouts", "Home"].includes(activePage) && <aside className="gym-active-workout">
        <span>{session.routine.name} is in progress</span>
        <button type="button" className="logout-btn" onClick={() => navigate("Workouts")}>Resume workout</button>
      </aside>}
      {storageError && <p role="alert">Browser storage is unavailable. Keep this tab open until your changes sync to Firebase.</p>}
      <div className="planner tracking-pages" hidden={activePage !== "Workouts"}>
        <Training catalog={catalog} minimize={() => navigate("Home")} openCalendar={() => navigate("Calendar")} data={{ ...data, gyms }} update={update} gym={gym} focus={focus}
          session={session} openPeople={openPeople} postToActivity={postToActivity} postToGym={(routine) => shareToCommunity("routine", routine.id, routine.gym)} start={startWorkout} finish={finishWorkout} cancel={() => setSession(null)} />
      </div>
      {activePage === "Exercises" && <ExerciseLibrary items={Object.values(catalog)} />}
      {activePage === "Gyms" && (
        <div className="planner tracking-pages">
          <Gyms gym={gym} data={{ ...data, gyms }} update={update} user={user}
            openCommunity={openCommunity} initialPreview={mapPlace} />
        </div>
      )}
      {activePage === "Communities" && <div className="planner tracking-pages">
        <GymCommunities key={(communityPlace?.id ?? gym.id) + ":" + (communityShare?.id ?? "")}
          user={user} gym={communityPlace ?? gym} gyms={[...gyms, ...data.favoriteGyms, ...(communityPlace ? [communityPlace] : [])]}
          data={data} update={update} initialShare={communityShare}
          openPeople={openPeople} importRoutine={importRoutine} openMap={openMap} />
      </div>}
      {["People", "Messages"].includes(activePage) && <div className="planner tracking-pages">
        <Social key={activePage} user={user} routines={data.routines} initialView={activePage === "Messages" ? "messages" : "people"}
          initialContact={socialEntry.contact} initialRoutine={socialEntry.routine} importRoutine={importRoutine}
          openActivity={() => navigate("Activity")} inviteTools={(props) => <FriendInvite {...props}
            user={user} incoming={inviteToken} dismiss={dismissInvite} />} />
      </div>}
      {activePage === "Activity" && <div className="planner tracking-pages">
        <FriendActivity user={user} routines={data.routines} openPeople={openPeople}
          importRoutine={importRoutine} initialRoutine={activityRoutine} />
      </div>}
      {["Progress", "Calendar", "Nutrition"].includes(activePage) && (
        <div className="planner tracking-pages">
          {activePage === "Nutrition" ? (
            <Nutrition data={data} update={update} today={today} shareToCommunity={shareToCommunity} />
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
            aria-current={activePage === page ? "page" : undefined} aria-label={page}
            onClick={() => navigate(page)}>
            <Icon aria-hidden="true" />
            {page === "Communities" ? <><span className="gym-nav-wide">Communities</span><span className="gym-nav-compact">Groups</span></> : <span>{page}</span>}
          </button>
        ))}
        <button type="button" aria-haspopup="dialog" aria-controls="gym-more-pages"
          className={additionalPages.some(([page]) => page === activePage) ? "gym-more-current" : ""}
          onClick={() => morePages.current?.showModal()}>
          <MoreHorizRounded aria-hidden="true" /><span>More</span>
        </button>
      </nav>
      <dialog ref={morePages} className="planner gym-more-pages" id="gym-more-pages" aria-labelledby="gym-more-title">
        <header>
          <h2 id="gym-more-title">More pages</h2>
          <button type="button" className="secondary" aria-label="Close more pages" onClick={() => morePages.current?.close()}>
            <CloseRounded aria-hidden="true" />
          </button>
        </header>
        <div className="gym-more-grid">
          {additionalPages.map(([page, Icon]) => <button type="button" className="secondary" key={page}
            aria-current={page === activePage ? "page" : undefined} onClick={() => { morePages.current?.close(); navigate(page); }}>
            <Icon aria-hidden="true" />{page}
          </button>)}
        </div>
      </dialog>

    </div>
  );
}

export default Home;
