# GymFit Planner

GymFit is a Vite and React workout planner that runs on the web, installs as a home-screen app, and builds for iPhone and Android with Capacitor. It uses Firebase Authentication for sign-in and Cloud Firestore for account data and the shared gym directory.

## Run locally

1. Use the existing Firebase project or create one in the [Firebase Console](https://console.firebase.google.com/). Enable Email/Password sign-in and create a Firestore database.
2. From the Firebase web app configuration, set `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, and `VITE_FIREBASE_APP_ID` in a local `.env` file.
3. Run `npm ci` and `npm run dev`. Restart Vite after changing `.env`.

## Install on a phone

**From the website (no developer account).** Publish the site over HTTPS, then open it on the phone. On iPhone, use Safari’s **Share → Add to Home Screen**. On Android, use Chrome’s **Install app**. The app shell opens without a connection. Friends, messages, communities, exercise images, and maps still need one.

**iPhone app.** Needs a Mac with Xcode, its iOS platform download, and a completed first launch.

1. Run `npm ci`, then `npm run ios`. This builds the site, copies it into `ios/`, and opens Xcode.
2. Under **Signing & Capabilities**, choose your team. Change the bundle ID if `com.gymfit.planner` is taken. Change `appId` in `capacitor.config.json` to match.
3. Pick a simulator or a connected iPhone and press Run. A free Apple ID can run it on your own phone for seven days at a time. TestFlight and the App Store need the paid Apple Developer Program.

**Android app.** Needs Android Studio, which includes Java and the Android SDK.

1. Run `npm ci`, then `npm run android`.
2. Let Gradle sync, pick an emulator or a connected phone, and press Run. Publishing needs a Google Play developer account and a signing key. Keep that key out of the repository.

The iPhone app updates itself: every Xcode build runs `ios/App/build-web.sh`, which builds `src/` and puts it in the app. Save your change, then press Run. For Android, run `npm run mobile` after every web change. Run it for iPhone too after adding or updating a Capacitor plugin. The web configuration in `.env` is built into the app.

Native notes:

- Set `VITE_PUBLIC_APP_URL` in `.env` to your published address (with a trailing `/`). Invite links made in the native app use it. Without it they use `https://<authDomain>/`.
- An invite link opens the website, not the native app, until you set up universal links (iOS) and app links (Android). Both need a developer account and files hosted on your domain. Until then, paste an invite link into the search box in **People**.
- If your Firebase API key is restricted to certain websites, the native apps can be refused. Test sign-in on a device.
- When a rest ends, iPhone and Android show a notification, even with the phone locked. The app asks for permission at the first rest. Android can deliver it late to save battery. In a browser, the timer only alerts while the page is open.
- The privacy policy, account deletion, and reporting that app stores ask for are built in (see below). Store listings also need the policy at a public web address.

## Privacy, reports, and account deletion

- **Reports:** members can report posts, communities, group messages, and other members. Reports are saved to the `reports` collection, which the app can't read. Review them in the Firebase console under **Firestore Database**. Nobody is notified, so check it regularly. To remove something, delete the document named in the report's `path`.
- **Account deletion:** **Profile > Delete account** asks for the password, removes the member's data (`src/data/account.js`), then removes the sign-in. Messages others sent them, public gyms they added, and reports they filed are kept.
- **Privacy policy:** `src/components/PrivacyPolicy.jsx`, linked from the sign-in screen and Profile. Set `VITE_SUPPORT_EMAIL` to show a contact address. Update the text when the app starts using a new service.
- Reports, account deletion, and friend challenges need the current `firestore.rules` to be published.

## Workouts and exercise guides

The 50-preset workout library supplies the sessions used by the multi-session generator. It picks labeled presets in split order, filters by confirmed gym equipment and the selected experience level, and prefers different routines when available. The single-workout generator builds a routine from GymFit's original exercises using muscle, goal, equipment, experience, and session duration. In both cases you can edit the result before saving. The exercise picker can add entries from the expanded catalog to any routine or active workout.

Tap an exercise name in the logger to view its form positions and instructions. The stopwatch has start, pause, resume, and reset controls. The workout elapsed timer and automatic or manual rest countdown run independently. Completed sessions appear in Progress.

[Exercise data by RepDB (repdb.co)](https://repdb.co/), used in-app under the [RepDB data license](https://github.com/RepDB/exercise-dataset/blob/main/LICENSE-DATA.md). The expanded catalog is based on a pinned RepDB revision. Illustrations load over HTTPS, and text instructions remain available if an image fails. Additional movements and form photos come from [Free Exercise DB](https://github.com/yuhonas/free-exercise-db) under the [Unlicense](https://github.com/yuhonas/free-exercise-db/blob/main/LICENSE.md). GymFit also includes machine-specific guides with written steps and links to related illustrated exercises. Custom exercises can include your own form notes.

## Coach

The **Coach** card on Home suggests a workout from your history, gym equipment, and generator preferences. **Details** shows muscle recovery, lifts that stopped improving, and next targets. The logger shows a target for each exercise you have done before. **Check in** records sleep, energy, and sore muscles for the day. Short sleep, low energy, or a sore muscle takes off a set or some weight (`src/data/readiness.js`), and **Use full plan** undoes it. The coach also changes the weight mid-workout after a set that was far too heavy or light, and asks how each exercise felt to pick the next step.

This is a fixed set of training rules in `src/data/coach.js` and `src/data/readiness.js`, not an AI model. It runs on the device and sends nothing.

### Fast logging

Sets open with the coach's target filled in. The bar at the bottom of a workout always holds the next set: tap the check to log it, or the microphone to say or type something like "135 for 8, hard" (`src/data/spokenSet.js`). Speech uses the browser's or phone's own recognition when it has one. Otherwise the member types, or uses the keyboard's microphone.

### AI chat

**Ask the AI coach** on the same card opens a chat with Google Gemini through Firebase AI Logic (`src/data/aiCoach.js`). The button appears only when `VITE_RECAPTCHA_SITE_KEY` is set.

- **What is sent:** the member's questions and a summary built in `src/data/coachContext.js`: goal, experience, workout length, equipment, up to eight recent workouts, recovery, and targets. Names, email, messages, food, notes, gym name, exact dates, and custom exercises are left out. Members see the summary and agree before the first chat. GymFit doesn't save the chat.
- **Limits:** this uses Gemini's free tier. Google may use what is sent to improve its products, and people may review it. Users must be 18 or older and outside the EEA, Switzerland, and the UK. When the free quota runs out, the chat says so.
- **Setup:** in Firebase, open **AI Logic**, choose **Gemini Developer API**, and leave AI monitoring off. Create a score-based web key in Google Cloud under **Fraud Defense** (formerly reCAPTCHA Enterprise), register it for the web app under **App Check > Apps**, and set it as `VITE_RECAPTCHA_SITE_KEY`. The site key is public. App Check is enforced for AI Logic only.
- **Domains:** the current key allows `localhost`, which covers local development and the native web views. Add your domain to the key before publishing the website.

## Camera

- **Food barcodes.** In the food picker, choose **Scan**. You can also type the number or use a photo. GymFit reads the barcode on the device with [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) (MIT), then sends only the barcode number to [Open Food Facts](https://world.openfoodfacts.org) (Open Database License). Volunteers write that data, so check it against the package.
- **Meal photos.** In the food picker, choose **Photo**. The photo is made smaller, stripped of its location, and sent to Google Gemini with any note, after the member agrees. They correct the estimate before it is saved. The photo isn’t kept by GymFit (`src/components/MealPhoto.jsx`). The same free limits and age and region rules as the AI chat apply.
- **Form check.** The rep counter also estimates range of motion, lowering speed, how much the last reps slowed, and left-right balance (`src/data/formCheck.js`). These are estimates from one camera, not safety advice.
- **Rep counter.** Squats, lunges, push-ups, overhead presses, and curls have **Count reps and check form** in the logger. It runs [MediaPipe](https://github.com/google-ai-edge/mediapipe) pose tracking (Apache 2.0) on the device. The first use downloads a 6 MB model from Google. Video is never uploaded or saved. Keep `@mediapipe/tasks-vision` at `0.10.21`: newer releases send usage logs to Google.

The camera needs HTTPS or `localhost` on the web. The iPhone simulator only shows a test pattern, so use a real phone to test it.

## Sharing, people, and food diary

Use the **•••** menu on a routine to send a saved workout to a friend or open the gym community composer with the workout attached. Shared routines include the exercises and set targets. The owner’s location settings and workout history stay private. Use **Save to my routines** to copy a shared routine.

In **Social → People**, set a nickname, create an invite link, and share it with someone you know. The recipient signs in and can follow you from the invite. Follow them back to appear in each other’s **Friends** lists and unlock direct messages and workout shares. A link expires after seven days. Replacing or turning off a link makes the old one unusable. Generate links from your published site to share them with other people. Contact codes also work.

You can also choose a username, so friends can find you by typing it exactly. Nobody can browse a list of members. Usernames need the `usernames` rules in `firestore.rules` to be published first.

Open **Social → Messages** to search for a friend or reopen a conversation. Unread markers are kept on each device. Blocking stops new messages, direct workout shares, and follows in both directions.

Open **Activity** to read recent posts from mutual friends. **New post** shares a caption, a saved workout, or both with those friends. A shared workout can be saved as a separate copy. Access ends when either friend unfollows or blocks the other. Activity posts are separate from your private workout history and from public gym posts.

**Challenges** on the same page let mutual friends race to a number of workouts, sets, or pounds lifted. Joining shares one total, which the member can remove by leaving. Everyone in a challenge can see each other's name and total, even when they only share a friend. **Train with friends**, under **Timers and notes** in a workout, is off by default. It shows friends that the member is training and how many sets are done. Both live under `friendActivity/{uid}` in Firestore (`src/data/challenges.js`). Totals come from each member's own log and aren't verified.

Open **Communities** to choose a public gym and see its General feed or named groups. **View on map** jumps back to that location. You can post an update, share a saved workout or recipe, or share a one-day meal plan. A shared meal plan is a copy of the meal ideas you wrote. It contains no diary entries or history, and saving a copy does not log meals.

Use **Add a photo** to attach a JPG, PNG, or WebP up to 10 MB. GymFit resizes it and saves it with the post. URLs in older posts still open as links. Shared workouts show each exercise’s set and rep or time targets. Shared meals show the protein, carbohydrate, and fat amounts provided by the author or available on saved ingredient labels.

Open **Communities → Chat** for the selected gym and group. The chat shows the latest 50 messages and is available to people on that gym’s member list. Join from **Members**.

At a public gym, choose **Join member list** to display a nickname to other members who joined that same gym. Leaving removes the listing. Joining has no attendance or live-location feature. Existing public gym posts are visible to signed-in members.

**Food** opens the meal log. It totals calories and macros for the day from the label values you entered. It groups entries into breakfast, lunch, dinner, and snacks. Older entries are kept under **Other entries**.

## Data and privacy

GymFit saves routines, plans, exercise definitions, completed workouts, calendar entries, tasks, goals, nutrition logs, recipes, meal plans, saved food labels, gym settings, and favorites under `users/{uid}/plannerRecords`. Profile and account setup continue to use Firebase Auth and the existing user profile document. The app caches changes and retries them after a connection returns. Its first successful sync imports local records that have no corresponding cloud record. An active workout is saved only on the current device until you finish it. Check **Profile** for sync status. Private gym coordinates stay on the device where they were entered.

Shared gym locations, communities, routine and recipe posts, leaderboards, followers, and direct messages use separate Firestore collections with their own access rules. Only post public gym locations in the shared directory. The map uses online OpenStreetMap tiles. Worldwide discovery lets users search by place or gym name through [Photon](https://github.com/komoot/photon), or search the visible map at city scale. Results depend on OpenStreetMap coverage and provider availability. For higher traffic, point `VITE_GYM_PHOTON_URL` to your own Photon endpoint. You can set `VITE_GYM_OVERPASS_URL` to use an Overpass interpreter for area searches with Photon as fallback. Configure `VITE_GYM_TILE_URL` with `VITE_GYM_TILE_ATTRIBUTION` when changing tile providers.

## Photos and cost

Community photos are resized in the browser and stored inside the Firestore post (up to about 350 KB of text). This needs no extra service, but each photo counts toward Firestore storage and downloads. Firebase Storage suits larger photos. It needs a storage bucket, its own access rules, and may need a billing plan, so check the current [Firebase pricing](https://firebase.google.com/pricing) first.

## Publish

1. Confirm the existing production Firebase project and its Authentication sign-in settings. Build with its web configuration in `.env`.
2. Review and merge `firestore.rules` with any rules already deployed to that project. In particular, remove any overlapping permissive rule that would grant other accounts access to private records or messages. Check the merged rules with two test accounts or the Local Emulator Suite. See the [Firestore rules guide](https://firebase.google.com/docs/firestore/security/get-started).
3. From the project root, run `npm run lint` and `npm run build`.
4. As an authorized Firebase project maintainer, publish the reviewed rules in Firebase Console or run `firebase deploy --only firestore:rules --project YOUR_PROJECT_ID`.
5. Deploy the build with `firebase deploy --only hosting --project YOUR_PROJECT_ID`. The provided `firebase.json` serves the Vite `dist` directory. Test the returned HTTPS URL with a separate account before sharing it. See the [Firebase Hosting setup guide](https://firebase.google.com/docs/hosting/quickstart).
