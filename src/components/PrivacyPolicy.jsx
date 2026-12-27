import Sheet from "./Sheet";
// The sign-in screen can open this before the planner loads its styles. Keep the same order as Home.
import "./Home.css";
import "./Planner.css";
import "./PrivacyPolicy.css";

const contact = import.meta.env.VITE_SUPPORT_EMAIL;

export default function PrivacyPolicy({ onClose }) {
  return <Sheet title="Privacy policy" onClose={onClose} className="policy">
    <p className="muted">Last updated December 26, 2026</p>
    <h3>What GymFit saves</h3>
    <p>Your email, name, and password sign you in. Google Firebase handles sign-in, and GymFit never sees your saved password. Your workouts, routines, goals, calendar, food diary, daily check-ins (sleep, energy, and sore muscles), and settings are saved to your account in Firebase so they work on more than one device.</p>
    <p>Private gym locations and a workout in progress stay on your device.</p>
    <h3>What other people can see</h3>
    <ul>
      <li>Community posts, photos, and scores you publish: any signed-in member.</li>
      <li>Your nickname: people with your invite link, username, or contact code, and members of gyms you join.</li>
      <li>Group chat: members of that gym’s list.</li>
      <li>Activity posts: friends who follow you back.</li>
      <li>Challenges: your name and one total, shown to friends of the person who started it. This includes people you don’t follow. Only if you join.</li>
      <li>Train with friends: that you’re working out and how many sets you’ve done, shown to friends who follow you back while the workout is open. Only if you turn it on.</li>
      <li>Direct messages: you and the other person. They aren’t end-to-end encrypted, so the people who run GymFit’s Firebase project could access them.</li>
    </ul>
    <p>Workout history, check-ins, and your food diary aren’t shared with other members unless you post something from them.</p>
    <h3>Services GymFit contacts</h3>
    <ul>
      <li><strong>Google Firebase</strong> stores accounts and data.</li>
      <li><strong>Google Gemini</strong> gets your questions and a training summary if you agree to use the AI coach. If you use meal photos, it gets the photo and any note you add. Google may use what is sent to improve its products, and people may review it. Google reCAPTCHA checks that these requests come from the app.</li>
      <li><strong>Apple or Google speech recognition</strong> may get the audio when you say a set out loud, depending on your phone or browser. GymFit doesn’t record it.</li>
      <li><strong>Open Food Facts</strong> gets the barcode number you look up.</li>
      <li><strong>OpenStreetMap and Photon</strong> get the map area you view and the places you search for.</li>
      <li><strong>jsDelivr, GitHub, and Google</strong> deliver exercise pictures and the rep counter’s tracking model.</li>
    </ul>
    <p>Like any website, these services can see your device’s internet address.</p>
    <h3>Camera and photos</h3>
    <p>Barcode scanning, rep counting, and form checks happen on your device. Video is never uploaded or saved. A photo is uploaded only when you attach it to a post or ask for a meal estimate. GymFit doesn’t save meal photos.</p>
    <h3>Ads and tracking</h3>
    <p>GymFit has no ads, doesn’t track you across other apps, and doesn’t sell your data.</p>
    <h3>Deleting your data</h3>
    <p>You can delete posts and group messages one at a time, or delete everything with Delete account in Profile. Messages other people sent you, public gyms you added, and reports you filed are kept.</p>
    {contact && <><h3>Contact</h3><p><a href={"mailto:" + contact}>{contact}</a></p></>}
  </Sheet>;
}
