
import { useState } from "react";
import "./Login.css";

function Login({ onLogin }) {
  const [username, setUsername] = useState("");

  function handleSubmit(event) {
    event.preventDefault();

    if (username.trim() === "") {
      alert("Please enter your username.");
      return;
    }

    onLogin(username.trim());
  }

  return (
    <div className="login-page">
      <div className="login-card">

        <div className="login-logo">💪</div>

        <h1>GymFit Planner</h1>

        <p>
          Your gym. Your goals. Your workout.
        </p>

        <form onSubmit={handleSubmit}>
          <label htmlFor="username">
            Username
          </label>

          <input
            id="username"
            type="text"
            placeholder="Enter your username"
            value={username}
            onChange={(event) =>
              setUsername(event.target.value)
            }
          />

          <button type="submit">
            Get Started →
          </button>
        </form>

      </div>
    </div>
  );
}

export default Login;
