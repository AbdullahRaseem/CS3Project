import Navbar from "./components/Navbar";
import "./App.css";

function App() {
  return (
    <div className="app">
      <Navbar />

      <section id="home" className="hero">
        <h1>Build Your Perfect Workout</h1>

        <p>
          Create personalized workout plans based on your goals and your gym's
          equipment.
        </p>

        
        <button
          onClick={() => {
            document.getElementById("planner").scrollIntoView({
            behavior: "smooth"
            });
          }}
        >
  Get Started
</button>

      </section>

      <section id="exercises" className="section">
        <h2>Explore Exercises</h2>

        <div className="cards">
          <div className="card">
            <h3>Chest</h3>
            <p>Exercises for your chest muscles.</p>
          </div>

          <div className="card">
            <h3>Back</h3>
            <p>Exercises for your back muscles.</p>
          </div>

          <div className="card">
            <h3>Legs</h3>
            <p>Exercises for your leg muscles.</p>
          </div>
        </div>
      </section>

      <section id="planner" className="section">
        <h2>Workout Planner</h2>
        <p>Your custom workout plans will appear here.</p>
      </section>
    </div>
  );
}

export default App;
