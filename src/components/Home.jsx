import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import CloudDoneOutlined from "@mui/icons-material/CloudDoneOutlined";
import CloudOffOutlined from "@mui/icons-material/CloudOffOutlined";
import CloudSyncOutlined from "@mui/icons-material/CloudSyncOutlined";
import FitnessCenterRounded from "@mui/icons-material/FitnessCenterRounded";
import GroupsRounded from "@mui/icons-material/GroupsRounded";
import HomeRounded from "@mui/icons-material/HomeRounded";
import PlaceRounded from "@mui/icons-material/PlaceRounded";
import PlayArrowRounded from "@mui/icons-material/PlayArrowRounded";
import RestaurantRounded from "@mui/icons-material/RestaurantRounded";
import "./Home.css";
import "./Planner.css";
import usePlannerData from "./usePlannerData";
import HomeDashboard from "./HomeDashboard";
import Training from "./Training";
import { Elapsed } from "./Timers";
import { catalog as builtInCatalog, defaultGyms, localDay, newRoutine } from "../data/planner";
import { clearActiveWorkout, readActiveWorkout, saveActiveWorkout } from "../data/activeWorkout";
import { clearInviteUrl, incomingInviteToken, inviteTokenFrom } from "../data/friendInvites";
import { todaysCheckin } from "../data/readiness";
import { useChallengeSync } from "../data/challenges";
import { makeRoutineCopy } from "../data/sharedRoutines";
import { cancelRestAlert, listenForBackButton, listenForLinks } from "../native";

const Gyms = lazy(() => import("./Gyms"));
const GymCommunities = lazy(() => import("./GymCommunities"));
const ExerciseLibrary = lazy(() => import("./ExerciseLibrary"));
const Tracker = lazy(() => import("./Tracker"));
const Nutrition = lazy(() => import("./Nutrition"));
const Social = lazy(() => import("./Social"));
const FriendActivity = lazy(() => import("./FriendActivity"));
const Profile = lazy(() => import("./Profile"));

// Five tabs. Pages that belong together share a switcher at the top.
const sections = [
  { label: "Home", icon: HomeRounded, pages: [["Home", "Home"]] },
  { label: "Train", icon: FitnessCenterRounded, pages: [["Workouts", "Workouts"], ["Exercises", "Exercises"], ["Progress", "Progress"], ["Calendar", "Calendar"]] },
  { label: "Food", icon: RestaurantRounded, pages: [["Nutrition", "Food diary"]] },
  { label: "Social", icon: GroupsRounded, pages: [["Activity", "Activity"], ["Messages", "Messages"], ["People", "People"]] },
  { label: "Gyms", icon: PlaceRounded, pages: [["Gyms", "Map"], ["Communities", "Communities"]] },
];
const pageNames = new Set([...sections.flatMap(({ pages }) => pages.map(([page]) => page)), "Profile"]);

function savedPage() {
  const page = window.history.state?.gymPage;
  return pageNames.has(page) ? page : "Home";
}

function SyncBadge({ status, onClick }) {
  const state = status === "Synced to Firebase" ? "synced" : /failed|unavailable/.test(status) ? "failed"
    : /connection/.test(status) ? "offline" : /^Connecting/.test(status) ? "connecting" : "syncing";
  const [Icon, label] = {
    synced: [CloudDoneOutlined, "Saved"], failed: [CloudOffOutlined, "Not saved"],
    offline: [CloudOffOutlined, "Offline"], syncing: [CloudSyncOutlined, "Saving…"],
    connecting: [CloudSyncOutlined, "Connecting…"],
  }[state];
  return <button type="button" className={"sync-badge is-" + state} onClick={onClick} title={status} aria-label={"Sync status: " + status}>
    <Icon aria-hidden="true" /><span>{label}</span>
  </button>;
}

function Home({ user, onLogout }) {
  const { data, update, storageError, today, syncStatus, retrySync, loaded } = usePlannerData(user);
  useChallengeSync(user.uid, data, loaded);
  const catalog = useMemo(() => ({
    ...builtInCatalog, ...Object.fromEntries(data.customExercises.map((item) => [item.id, item])),
  }), [data.customExercises]);
  const gyms = data.gyms.some((gym) => gym.id === "home") ? data.gyms : [...data.gyms, defaultGyms[1]];
  const gym = gyms.find((item) => item.id === data.selectedGym) ?? gyms[0];
  const [session, setSession] = useState(() => readActiveWorkout(user.uid));
  const [focus, setFocus] = useState(null);

  const [inviteToken, setInviteToken] = useState(incomingInviteToken);
  const [activePage, setActivePage] = useState(() => inviteToken ? "People" : savedPage());
  const [calendarDay, setCalendarDay] = useState(null);
  const [socialEntry, setSocialEntry] = useState({});
  const [communityPlace, setCommunityPlace] = useState(null);
  const [communityShare, setCommunityShare] = useState(null);
  const [mapPlace, setMapPlace] = useState(null);
  const [activityRoutine, setActivityRoutine] = useState("");

  useEffect(() => {
    function restore() {
      setActivePage(savedPage());
      window.scrollTo({ top: 0, behavior: "instant" });
    }
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);

  useEffect(() => listenForBackButton(), []);
  useEffect(() => listenForLinks((url) => {
    const token = inviteTokenFrom(url);
    if (!token) return;
    setInviteToken(token);
    setActivePage("People");
  }), []);

  function navigate(page, day = null) {
    if (page === "Calendar") setCalendarDay(day);
    if (page === "People" || page === "Messages") setSocialEntry({});
    if (page === "Gyms") setMapPlace(null);
    if (page === "Communities") setCommunityShare(null);
    if (page === "Activity") setActivityRoutine("");
    if (page !== activePage) window.history.pushState({ gymPage: page }, "");
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function openWorkout(muscle) {
    setFocus((previous) => ({ muscle, revision: (previous?.revision ?? 0) + 1 }));
    navigate("Workouts");
  }

  function startWorkout(routine, scheduledId) {
    if (!session) {
      const next = { routine, gym: routine.gym || gym.id, started: new Date().getTime(), scheduledId, checkin: todaysCheckin(data.preferences, localDay()) };
      saveActiveWorkout(user.uid, next);
      setSession(next);
    }
    navigate("Workouts");
  }

  function endWorkout() {
    clearActiveWorkout(user.uid);
    cancelRestAlert();
    setSession(null);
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

  function finishWorkout(entry, routine) {
    const saved = update({
      history: [entry, ...data.history],
      scheduled: data.scheduled.filter((item) => item.id !== session.scheduledId),
      ...(routine && { routines: [routine, ...data.routines] }),
    });
    if (saved) {
      endWorkout();
      navigate("Progress");
    }
  }

  const displayName = user?.displayName || user?.email?.split("@")[0] || "Athlete";
  const section = sections.find(({ pages }) => pages.some(([page]) => page === activePage));
  const logging = Boolean(session) && activePage === "Workouts";

  return (
    <div className={"gym-home" + (logging ? " is-logging" : "") + (session && !logging ? " has-session" : "")}>
      {!logging && <header className="gym-header">
        <div className="gym-header-inner">
          <button type="button" className="gym-brand" onClick={() => navigate("Home")} aria-label="GymFit home">
            <img src="/icon.svg" alt="" width="34" height="34" /><span>GymFit</span>
          </button>
          <div className="gym-header-tools">
            <SyncBadge status={syncStatus} onClick={() => navigate("Profile")} />
            <button type="button" className="gym-avatar" aria-label="Your profile" aria-current={activePage === "Profile" ? "page" : undefined}
              onClick={() => navigate("Profile")}>{Array.from(displayName)[0].toLocaleUpperCase()}</button>
          </div>
        </div>
      </header>}

      {!logging && section?.pages.length > 1 && <nav className="gym-segments" aria-label={section.label + " pages"}>
        <div>{section.pages.map(([page, label]) => <button type="button" key={page}
          aria-current={page === activePage ? "page" : undefined} onClick={() => navigate(page)}>{label}</button>)}</div>
      </nav>}

      {storageError && <p role="alert" className="gym-alert">Browser storage is unavailable. Keep this tab open until your changes sync to Firebase.</p>}
      {!loaded && activePage !== "Profile" && <p role="status" className="gym-alert">
        {/unavailable/.test(syncStatus) ? "Your saved data couldn’t be loaded. Open Profile to retry."
          : <><span className="app-spinner" aria-hidden="true" />Loading your saved data…</>}</p>}

      {activePage === "Home" && <HomeDashboard user={user} data={data} catalog={catalog} today={today} displayName={displayName} gym={gym} gyms={gyms} session={session} update={update}
        navigate={navigate} start={startWorkout} startEmpty={() => startWorkout({ ...newRoutine(), name: "Quick workout" })}
        openWorkout={openWorkout} selectGym={(id) => update({ selectedGym: id, gyms })} />}

      <div className="planner tracking-pages" hidden={activePage !== "Workouts"}>
        <Training uid={user.uid} catalog={catalog} minimize={() => navigate("Home")} data={{ ...data, gyms }} update={update} gym={gym} focus={focus}
          session={session} openPeople={openPeople} postToActivity={postToActivity} postToGym={(routine) => shareToCommunity("routine", routine.id, routine.gym)}
          start={startWorkout} finish={finishWorkout} cancel={endWorkout} />
      </div>

      <Suspense fallback={<div className="gym-page-loading" role="status"><span className="app-spinner" aria-hidden="true" />Loading…</div>}>
        {activePage === "Exercises" && <ExerciseLibrary items={Object.values(catalog)} />}
        {activePage === "Gyms" && <div className="planner tracking-pages">
          <Gyms gym={gym} data={{ ...data, gyms }} update={update} user={user} openCommunity={openCommunity} initialPreview={mapPlace} />
        </div>}
        {activePage === "Communities" && <div className="planner tracking-pages">
          <GymCommunities key={(communityPlace?.id ?? gym.id) + ":" + (communityShare?.id ?? "")}
            user={user} gym={communityPlace ?? gym} gyms={[...gyms, ...data.favoriteGyms, ...(communityPlace ? [communityPlace] : [])]}
            data={data} update={update} initialShare={communityShare}
            openPeople={openPeople} importRoutine={importRoutine} openMap={openMap} />
        </div>}
        {["People", "Messages"].includes(activePage) && <div className="planner tracking-pages">
          <Social key={activePage + (socialEntry.contact?.id ?? "")} user={user} routines={data.routines} view={activePage === "Messages" ? "messages" : "people"}
            initialContact={socialEntry.contact} initialRoutine={socialEntry.routine} importRoutine={importRoutine}
            openMessages={openPeople} openPeople={() => navigate("People")} inviteToken={inviteToken} dismissInvite={dismissInvite} />
        </div>}
        {activePage === "Activity" && <div className="planner tracking-pages">
          <FriendActivity user={user} data={data} update={update} today={today} routines={data.routines} openPeople={openPeople}
            importRoutine={importRoutine} initialRoutine={activityRoutine} />
        </div>}
        {activePage === "Nutrition" && <div className="planner tracking-pages">
          <Nutrition uid={user.uid} data={data} update={update} today={today} shareToCommunity={shareToCommunity} />
        </div>}
        {["Progress", "Calendar"].includes(activePage) && <div className="planner tracking-pages">
          <Tracker catalog={catalog} gym={gym} key={activePage === "Calendar" ? calendarDay ?? "Calendar" : activePage} page={activePage} data={{ ...data, gyms }} update={update} today={today}
            initialDay={activePage === "Calendar" ? calendarDay ?? today : today} start={startWorkout} />
        </div>}
        {activePage === "Profile" && <div className="planner tracking-pages">
          <Profile user={user} displayName={displayName} data={data} syncStatus={syncStatus} retrySync={retrySync} onLogout={onLogout} navigate={navigate} />
        </div>}
      </Suspense>

      {!logging && <div className="gym-dock">
        {session && <button type="button" className="gym-active-workout" onClick={() => navigate("Workouts")}>
          <span className="gym-active-pulse" aria-hidden="true" />
          <span className="gym-active-copy"><strong>{session.routine.name}</strong><small>In progress · <Elapsed since={session.started} /></small></span>
          <span className="gym-active-resume"><PlayArrowRounded aria-hidden="true" />Resume</span>
        </button>}
        <nav className="gym-bottom-nav" aria-label="Main navigation">
          {sections.map((item) => <button type="button" key={item.label} aria-current={item === section ? "page" : undefined}
            onClick={() => navigate(item.pages[0][0])}>
            <item.icon aria-hidden="true" /><span>{item.label}</span>
          </button>)}
        </nav>
      </div>}
    </div>
  );
}

export default Home;
