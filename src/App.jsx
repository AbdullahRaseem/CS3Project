
import { useState } from "react";
import Login from "./components/Login";
import Home from "./components/Home";
import "./App.css";

function App() {
    const [username, setUsername] = useState(null);

    function handleLogin(user) {
        setUsername(user);
    }

    function handleLogout() {
        setUsername(null);
    }

    return (
        <div>
            {username ? (
                <Home
                    username={username}
                    onLogout={handleLogout}
                />
            ) : (
                <Login onLogin={handleLogin} />
            )}
        </div>
    );
}

export default App;
