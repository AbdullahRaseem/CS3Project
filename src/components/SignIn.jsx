import { useState } from "react";
import { sendPasswordResetEmail, signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebase";
import { authMessage } from "./authErrors";

function SignIn({ onLogin, onSwitch }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const result = await signInWithEmailAndPassword(auth, email.trim(), password);
      onLogin(result.user);
    } catch (failure) {
      console.error("Sign in error:", failure.code);
      setError(authMessage(failure));
    } finally {
      setLoading(false);
    }
  }

  async function resetPassword() {
    setError("");
    setNotice("");
    if (!email.trim()) {
      setError("Enter your email above, then tap Forgot password.");
      return;
    }
    const sent = "If that email has an account, a reset link is on its way.";
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setNotice(sent);
    } catch (failure) {
      if (failure.code === "auth/user-not-found") setNotice(sent);
      else setError(authMessage(failure));
    }
  }

  return <div className="auth-content">
    <h2>Welcome back</h2>
    <form onSubmit={handleSubmit}>
      <label htmlFor="signin-email">Email</label>
      <input id="signin-email" type="email" autoComplete="email" autoCapitalize="none" value={email} onChange={(event) => setEmail(event.target.value)} required />
      <label htmlFor="signin-password">Password</label>
      <input id="signin-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
      {error && <p className="auth-error" role="alert">{error}</p>}
      {notice && <p className="auth-notice" role="status">{notice}</p>}
      <button type="submit" disabled={loading}>{loading ? "Signing in…" : "Sign in"}</button>
    </form>
    <div className="auth-switch">
      <button type="button" className="auth-switch-btn" onClick={resetPassword}>Forgot password?</button>
      <button type="button" className="auth-switch-btn" onClick={onSwitch}>Create account</button>
    </div>
  </div>;
}

export default SignIn;
