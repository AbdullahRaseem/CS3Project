
import { useState } from "react";

import { auth, db } from "../firebase";

import {
  createUserWithEmailAndPassword,
  updateProfile
} from "firebase/auth";

import {
  doc,
  setDoc,
  serverTimestamp
} from "firebase/firestore";

function SignUp({ onLogin, onSwitch }) {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();

    const cleanUsername = username.trim();
    const cleanEmail = email.trim();

    if (cleanUsername.length < 3) {
      alert("Username must be at least 3 characters.");
      return;
    }

    if (password.length < 6) {
      alert("Password must be at least 6 characters.");
      return;
    }

    try {
      setLoading(true);

      // Create Firebase account
      const result = await createUserWithEmailAndPassword(
        auth,
        cleanEmail,
        password
      );

      const user = result.user;

      // Set Firebase display name
      await updateProfile(user, {
        displayName: cleanUsername
      });

      // Save profile information to Firestore
      await setDoc(doc(db, "users", user.uid), {
        username: cleanUsername,
        email: cleanEmail,
        createdAt: serverTimestamp()
      });

      // Continue into GymFit Planner
      onLogin(user);

    } catch (error) {
      console.error("Sign up error:", error);

      if (error.code === "auth/email-already-in-use") {
        alert("An account with this email already exists.");
      } else if (error.code === "auth/weak-password") {
        alert("Please choose a stronger password.");
      } else {
        alert(error.message);
      }

    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-content">

      <h2>Create Your Account</h2>

      <p className="auth-description">
        Start building your fitness journey today.
      </p>

      <form onSubmit={handleSubmit}>

        <label htmlFor="signup-username">
          Username
        </label>

        <input
          id="signup-username"
          type="text"
          placeholder="Choose a username"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          minLength={3}
          required
        />

        <label htmlFor="signup-email">
          Email
        </label>

        <input
          id="signup-email"
          type="email"
          placeholder="Enter your email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />

        <label htmlFor="signup-password">
          Password
        </label>

        <input
          id="signup-password"
          type="password"
          placeholder="Create a password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          minLength={6}
          required
        />

        <button type="submit" disabled={loading}>
          {loading ? "Creating Account..." : "Create Account →"}
        </button>

      </form>

      <div className="auth-switch">
        <p>Already have an account?</p>

        <button
          type="button"
          className="auth-switch-btn"
          onClick={onSwitch}
        >
          Sign In
        </button>
      </div>

    </div>
  );
}

export default SignUp;
