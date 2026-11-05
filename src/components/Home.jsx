
function Home({ username, onLogout }) {
    return (
        <div className="home-container">
            <nav className="navbar">
                <h2>My Website</h2>

                <button onClick={onLogout}>
                    Logout
                </button>
            </nav>

            <main className="home-content">
                <h1>Welcome, {username}!</h1>
                <p>You have successfully logged in.</p>

                <div className="home-card">
                    <h2>Home Dashboard</h2>
                    <p>This is your home screen.</p>
                </div>
            </main>
        </div>
    );
}

export default Home;
