import { lazy, Suspense, useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "./firebase";
import Login from "./components/Login";
import { incomingInviteToken, isInviteToken } from "./data/friendInvites";
import { hideSplash } from "./native";

// The planner and its exercise catalog load after sign-in so the login screen opens quickly.
const Home = lazy(() => import("./components/Home"));

function Loading() {
  return <div className="app-loading" role="status">
    <img src="/icon.svg" alt="" />
    <span className="app-spinner" aria-hidden="true" />
    <span>Loading GymFit Planner…</span>
  </div>;
}

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [, setProfileVersion] = useState(0);

  useEffect(() => onAuthStateChanged(auth, (currentUser) => {
    setUser(currentUser);
    setLoading(false);
  }), []);

  // Give the first screen a moment to draw before the native splash goes away.
  useEffect(() => {
    if (loading) return;
    const timer = setTimeout(hideSplash, 80);
    return () => clearTimeout(timer);
  }, [loading]);

  // Firebase updates the same user object after sign-up, so ask React to read the new name.
  function handleLogin(nextUser) {
    setUser(nextUser);
    setProfileVersion((version) => version + 1);
  }

  async function handleLogout() {
    try {
      await signOut(auth);
      setUser(null);
    } catch (error) {
      console.error("Logout error:", error);
    }
  }

  if (loading) return <Loading />;

  if (user) {
    return <Suspense fallback={<Loading />}>
      <Home key={user.uid} user={user} onLogout={handleLogout} />
    </Suspense>;
  }

  return <Login onLogin={handleLogin} hasInvite={isInviteToken(incomingInviteToken())} />;
}

export default App;
