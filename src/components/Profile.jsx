import { useState } from "react";
import CloudSyncOutlined from "@mui/icons-material/CloudSyncOutlined";
import LogoutRounded from "@mui/icons-material/LogoutRounded";
import PersonAddAlt1Rounded from "@mui/icons-material/PersonAddAlt1Rounded";
import { useMemberProfile, useUsername } from "../data/social";
import DeleteAccount from "./DeleteAccount";
import PrivacyPolicy from "./PrivacyPolicy";
import "./Social.css";

export default function Profile({ user, displayName, data, syncStatus, retrySync, onLogout, navigate }) {
  const { profile } = useMemberProfile(user.uid);
  const handle = useUsername(user.uid);
  const [open, setOpen] = useState("");
  const synced = syncStatus === "Synced to Firebase";

  return <main className="profile-page">
    <section className="panel profile-hero">
      <span className="social-avatar social-avatar-large" aria-hidden="true">{Array.from(displayName)[0].toLocaleUpperCase()}</span>
      <div><h1>{displayName}</h1><p>{handle ? "@" + handle : user.email}</p></div>
    </section>
    <div className="planner-stats">
      <article><span>Workouts</span><strong>{data.history.length}</strong></article>
      <article><span>Routines</span><strong>{data.routines.length}</strong></article>
      <article><span>Goals met</span><strong>{data.goals.filter((goal) => goal.done).length}</strong></article>
    </div>
    <section className="panel">
      <h2>Account</h2>
      <dl className="detail-list">
        <div><dt>Email</dt><dd>{user.email}</dd></div>
        <div><dt>Social nickname</dt><dd>{profile?.name ?? "Not set"}</dd></div>
        <div><dt>Username</dt><dd>{handle ? "@" + handle : "Not set"}</dd></div>
        <div><dt>Contact code</dt><dd className="code-text">{user.uid}</dd></div>
      </dl>
      <button type="button" className="secondary with-icon" onClick={() => navigate("People")}><PersonAddAlt1Rounded aria-hidden="true" />Edit social profile</button>
    </section>
    <section className="panel">
      <h2>Data and sync</h2>
      <p role="status">{syncStatus}</p>
      <p>Changes save on this device first, then sync to your account. Private map coordinates stay on this device.</p>
      {!synced && <button type="button" className="secondary with-icon" onClick={retrySync}><CloudSyncOutlined aria-hidden="true" />Retry sync</button>}
    </section>
    <section className="panel">
      <h2>Credits</h2>
      <p>Exercise data by <a href="https://repdb.co/" target="_blank" rel="noreferrer">RepDB</a>. Photos from <a href="https://github.com/yuhonas/free-exercise-db" target="_blank" rel="noreferrer">Free Exercise DB</a>. Maps and places © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors, searched with <a href="https://github.com/komoot/photon" target="_blank" rel="noreferrer">Photon</a>.</p>
    </section>
    <section className="panel">
      <h2>Privacy</h2>
      <div className="actions">
        <button type="button" className="secondary" onClick={() => setOpen("privacy")}>Privacy policy</button>
        <button type="button" className="ghost is-danger" onClick={() => setOpen("delete")}>Delete account</button>
      </div>
    </section>
    <button type="button" className="secondary with-icon profile-logout" onClick={onLogout}><LogoutRounded aria-hidden="true" />Log out</button>
    {open === "privacy" && <PrivacyPolicy onClose={() => setOpen("")} />}
    {open === "delete" && <DeleteAccount user={user} onClose={() => setOpen("")} />}
  </main>;
}
