# Workout Planner

## Firebase / Firestore setup

This project uses Firebase Firestore to store app data.

1. Create a project in the [Firebase Console](https://console.firebase.google.com/).
2. Add a Web app to the project and copy its Firebase configuration values.
3. In the Firebase Console, create a Firestore database.
4. Copy `.env.example` to `.env` and replace the example values with the values from your Firebase Web app configuration. Keep `.env` local; it is ignored by Git.
5. Restart the Vite development server after changing `.env`.

The initialized Firestore database is exported as `db` from `src/firebase.js`. Import it in the code that reads or writes data, for example:

```js
import { collection, addDoc } from "firebase/firestore";
import { db } from "./firebase";

await addDoc(collection(db, "workouts"), { name: "Upper body" });
```

Configure Firestore Security Rules in the Firebase Console before storing real user data. Firebase web configuration values identify the project; they are not a substitute for database security rules.
