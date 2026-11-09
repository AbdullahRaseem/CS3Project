
import { useState } from "react";

import { auth } from "../firebase";
import { signInWithEmailAndPassword } from "firebase/auth";

function SignIn({ onLogin, onSwitch }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();

    try {
      setLoading(true);

      const result = await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );

      onLogin(result.user);

    } catch (error) {
      console.error("Sign in error:", error);

      if (
        error.code === "auth/invalid-credential" ||
        error.code === "auth/wrong-password" ||
        error.code === "auth/user-not-found"
      ) {
        alert("Incorrect email or password.");
      } else {
        alert(error.message);
      }

    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-content">

      <h2>Welcome Back!</h2>

      <p className="auth-description">
        Sign in to continue your fitness journey.
      </p>

      <form onSubmit={handleSubmit}>

        <label htmlFor="signin-email">
          Email
        </label>

        <input
          id="signin-email"
          type="email"
          placeholder="Enter your email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />

        <label htmlFor="signin-password">
          Password
        </label>

        <input
          id="signin-password"
          type="password"
          placeholder="Enter your password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />

        <button type="submit" disabled={loading}>
          {loading ? "Signing In..." : "Sign In →"}
        </button>

      </form>

      <div className="auth-switch">
        <p>Don't have an account?</p>

        <button
          type="button"
          className="auth-switch-btn"
          onClick={onSwitch}
        >
          Create Account
        </button>
      </div>

    </div>
  );
}

export default SignIn;
