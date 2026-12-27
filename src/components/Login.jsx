import { useState } from "react";
import "./Login.css";
import SignIn from "./SignIn";
import SignUp from "./SignUp";

function Login({ onLogin, hasInvite }) {
  const [activeScreen, setActiveScreen] = useState("signin");

  return <main className="login-page">
    <div className="login-intro">
      <img src="/icon.svg" alt="" width="76" height="76" />
      <h1>GymFit</h1>
      <p>{hasInvite ? "Sign in or create an account to open your friend’s invite." : "Plan it. Lift it. Share it."}</p>
    </div>
    <div className="login-card">
      {activeScreen === "signin"
        ? <SignIn onLogin={onLogin} onSwitch={() => setActiveScreen("signup")} />
        : <SignUp onLogin={onLogin} onSwitch={() => setActiveScreen("signin")} />}
    </div>
  </main>;
}

export default Login;
