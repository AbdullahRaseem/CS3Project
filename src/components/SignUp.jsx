import { useState } from "react";
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db } from "../firebase";
import { authMessage } from "./authErrors";

function SignUp({ onLogin, onSwitch }) {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    const cleanUsername = username.trim();
    const cleanEmail = email.trim();
    if (cleanUsername.length < 3) {
      setError("Your name needs at least 3 characters.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const { user } = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      // The account exists from here on, so a failed profile write shouldn't block signing in.
      try {
        await updateProfile(user, { displayName: cleanUsername });
        onLogin(user);
        await setDoc(doc(db, "users", user.uid), { username: cleanUsername, email: cleanEmail, createdAt: serverTimestamp() }, { merge: true });
      } catch (failure) {
        console.error("Profile setup error:", failure.code);
        onLogin(user);
      }
    } catch (failure) {
      console.error("Sign up error:", failure.code);
      setError(authMessage(failure));
      setLoading(false);
    }
  }

  return <div className="auth-content">
    <h2>Create your account</h2>
    <form onSubmit={handleSubmit}>
      <label htmlFor="signup-username">Name</label>
      <input id="signup-username" type="text" autoComplete="nickname" value={username} onChange={(event) => setUsername(event.target.value)} minLength={3} maxLength={40} required />
      <label htmlFor="signup-email">Email</label>
      <input id="signup-email" type="email" autoComplete="email" autoCapitalize="none" value={email} onChange={(event) => setEmail(event.target.value)} required />
      <label htmlFor="signup-password">Password</label>
      <input id="signup-password" type="password" autoComplete="new-password" aria-describedby="signup-hint" value={password} onChange={(event) => setPassword(event.target.value)} minLength={6} required />
      <small id="signup-hint">At least 6 characters</small>
      {error && <p className="auth-error" role="alert">{error}</p>}
      <button type="submit" disabled={loading}>{loading ? "Creating account…" : "Create account"}</button>
    </form>
    <div className="auth-switch">
      <span>Already have an account?</span>
      <button type="button" className="auth-switch-btn" onClick={onSwitch}>Sign in</button>
    </div>
  </div>;
}

export default SignUp;
