
import { useState } from "react";
import "./Login.css";

import SignIn from "./SignIn";
import SignUp from "./SignUp";

function Login({ onLogin, hasInvite }) {
  const [activeScreen, setActiveScreen] = useState("signin");

  return (
    <div className="login-page">

      <div className="login-card">

        {/* LOGO */}
        <div className="login-logo">💪</div>

        <h1>GymFit Planner</h1>

        <p className="login-subtitle">
          {hasInvite ? "Sign in or create an account to open your friend invite." : "Your gym. Your goals. Your workout."}
        </p>

        {/* AUTHENTICATION SCREENS */}
        {activeScreen === "signin" ? (
          <SignIn
            onLogin={onLogin}
            onSwitch={() => setActiveScreen("signup")}
          />
        ) : (
          <SignUp
            onLogin={onLogin}
            onSwitch={() => setActiveScreen("signin")}
          />
        )}

      </div>

    </div>
  );
}

export default Login;
