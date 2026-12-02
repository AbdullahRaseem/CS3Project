
import { useState, useEffect } from "react";

import { auth } from "./firebase";
import { onAuthStateChanged, signOut } from "firebase/auth";

import Login from "./components/Login";
import Home from "./components/Home";
import { incomingInviteToken, isInviteToken } from "./data/friendInvites";

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  async function handleLogout() {
    try {
      await signOut(auth);
      setUser(null);
    } catch (error) {
      console.error("Logout error:", error);
    }
  }

  if (loading) {
    return <p>Loading GymFit Planner...</p>;
  }

  if (user) {
    return (
      <Home
        key={user.uid}
        user={user}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <Login onLogin={setUser} hasInvite={isInviteToken(incomingInviteToken())} />
  );
}

export default App;
