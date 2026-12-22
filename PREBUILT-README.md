# Install the prebuilt MeownTracker app

1. Create your own Firebase project. Register a Web app, enable Google in Authentication, and create the `(default)` Firestore database in production mode. Add your site hostname under Authentication > Settings > Authorized domains if needed.
2. Copy `firebase-config.example.json` to `dist/firebase-config.json`. Fill its fields using Project settings > General > Your apps > Web app. `projectId` must match your Firebase project ID. This is public web app configuration; never put a private key in this file.
3. Install Firebase CLI, run `firebase login`, then from this folder run:

```powershell
firebase deploy --only firestore:rules,firestore:indexes --project YOUR_PROJECT_ID
firebase deploy --only hosting --project YOUR_PROJECT_ID
```

4. Open the Hosting URL. Confirm Google sign-in, account creation, and a transaction. If setup fails, open `/firebase-config.json` on that site and check that it shows the intended JSON. See the repository's full setup guide for troubleshooting and security checks.

Keep a copy of your filled config for upgrades. Accounts, transactions, schedules, and preferences sync for the same Google account. Due schedules are processed when the app opens or Sync now is pressed.
