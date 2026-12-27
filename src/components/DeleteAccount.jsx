import { useState } from "react";
import { deleteAccount } from "../data/account";
import Sheet from "./Sheet";

export default function DeleteAccount({ user, onClose }) {
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState("");

  async function submit(event) {
    event.preventDefault();
    if (working) return;
    const password = new FormData(event.currentTarget).get("password");
    setWorking(true);
    setProblem("");
    try {
      // The app returns to the sign-in screen by itself once the account is gone.
      await deleteAccount(user, password);
    } catch (error) {
      console.error("Account deletion error:", error.code);
      setProblem(["auth/invalid-credential", "auth/wrong-password"].includes(error.code) ? "That password isn’t right. Nothing was deleted."
        : error.code === "auth/too-many-requests" ? "Too many attempts. Wait a few minutes, then try again."
          : error.code === "permission-denied" ? "Account deletion isn’t switched on for this project yet."
          : "Your account wasn’t fully deleted. Check your connection and try again to finish.");
      setWorking(false);
    }
  }

  return <Sheet title="Delete account" onClose={() => { if (!working) onClose(); }}>
    <form className="stack" onSubmit={submit}>
      <p>This permanently deletes your workouts, routines, food diary, goals, posts, and the messages you sent. It can’t be undone.</p>
      <p className="muted">Messages other people sent you stay with them. Public gyms you added stay on the map.</p>
      <input type="email" autoComplete="username" value={user.email} readOnly hidden />
      <label>Password<input type="password" name="password" autoComplete="current-password" required disabled={working} /></label>
      {problem && <p role="alert">{problem}</p>}
      <button type="submit" className="secondary is-danger" disabled={working}>{working ? "Deleting… keep the app open" : "Delete my account"}</button>
    </form>
  </Sheet>;
}
