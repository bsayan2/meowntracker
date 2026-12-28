# Set up and deploy your own MeownTracker

Every installation uses a Firebase project you control. Choose the prebuilt package or build from source, then complete the shared Firebase setup and verification steps. No prebuilt release has been published yet.

## Firebase setup for both paths

1. In the [Firebase console](https://console.firebase.google.com/), create a project and note its **project ID**.
2. In Project settings > General > Your apps, register a **Web app**. Copy the web app's `firebaseConfig` fields.
3. Enable **Google** in Authentication > Sign-in method. In Authentication > Settings > Authorized domains, add any custom Hosting domain you use. Add `localhost` if you will run locally and it is absent.
4. Create the `(default)` Cloud Firestore database in production mode. Choose its region deliberately.

The web config is public browser configuration. Keep service account credentials and CLI tokens separate.

## Path A: install the prebuilt app

1. Download and extract a published MeownTracker prebuilt package. Its root should contain `PREBUILT-README.md`, `firebase.json`, `firestore.rules`, `firestore.indexes.json`, `firebase-config.example.json`, and `dist/index.html`.
2. Copy `firebase-config.example.json` to `dist/firebase-config.json`. Fill it with values from **your** registered Firebase web app. At minimum, `apiKey`, `authDomain`, `projectId`, and `appId` must be nonempty. Include `storageBucket`, `messagingSenderId`, and `measurementId` if supplied. Confirm `projectId` equals the ID you intend to deploy to.
3. Open a terminal in the extracted package root. Install [Firebase CLI](https://firebase.google.com/docs/cli) if needed, then run `firebase login` and `firebase projects:list`. No source build is required.
4. Deploy rules first, then Hosting:

```powershell
firebase deploy --only firestore:rules,firestore:indexes --project YOUR_PROJECT_ID
firebase deploy --only hosting --project YOUR_PROJECT_ID
```

Open the reported Hosting URL and verify sign-in and a test transaction. Keep your filled config file with your private installation files for upgrades. The values are visible to visitors of your site.

## Path B: build from source

1. Install Git and Node.js (CI uses Node 26). Clone or fork the repository, then run `npm ci`.
2. Copy `firebase-config.example.json` to `public/firebase-config.json` and fill it with your Firebase web app values. The file is ignored by Git. Confirm its `projectId` matches your project.
3. Run `npm run dev` for local use. Run `npm run check` to lint, test, and create `dist`. Vite copies `public/firebase-config.json` to `dist/firebase-config.json`; you can change the latter without rebuilding JavaScript.
4. Run `firebase login` and `firebase projects:list`. Deploy the rules and Hosting with the same two commands shown in Path A. Always pass `--project YOUR_PROJECT_ID`.

Keep `public/firebase-config.json` and deployment credentials out of Git. The repository has no default Firebase project.

## Verify the installation

Check that `https://YOUR_PROJECT_ID.web.app/firebase-config.json` returns the expected `projectId`. Sign in, add an account and expense, and confirm they appear in a second browser profile signed in with the same Google account. Check that another account has a separate ledger. Test a transfer and balance adjustment. Validate Firestore rules with the Emulator before storing important data.

Accounts, transactions, schedules, and preferences sync under the signed-in Google account. Due schedules are processed when the app opens, regains focus, or Sync now is pressed; no transfer runs while every device is closed. Existing browser bills are copied as paused expense schedules so they cannot unexpectedly deduct money. Review each copied schedule before resuming it. Old browser-only ledger data is discarded. Export a JSON backup before a major upgrade. JSON backup import is not yet supported.

Spending events also sync to the same Google account. Create and close them in Settings > Categories & Events. Quick Add offers only open events for new expenses; leave Amount for event blank to allocate the full expense, or enter a positive partial amount. Closing an event preserves its historical total. Allocations organize spending without adding a second account debit. Include the updated Firestore rules when upgrading to this feature.

For local event persistence and UID-isolation checks, use Node 26, the Firebase CLI, and Java 25 or later, then run `npm run test:firestore`. It starts an isolated Firestore Emulator with project ID `demo-meowntracker-rules`; the test script refuses to run without the local emulator. `npm run check` also covers allocation limits, full-amount defaults, historical totals, and unchanged account balance effects.

For desktop and mobile browser checks, install the test browser with `npx playwright install chromium`, then run `npm run test:events-ui`. This uses the same isolated emulator and a test-only sign-in fixture; it never signs in to Google or writes production data. It exercises actual app adapters for event creation, partial/full allocation, closed history, balance reversal, backup, reset, and sync to a second browser. Screenshots are written under the ignored `.local/event-ui-checks` directory. An installed browser channel can be selected with `PLAYWRIGHT_CHANNEL` (for example, `msedge`).

`npm run test:transaction-order-ui` checks same-day entry order across Home, Activity, Analytics, reloads, and a second browser using the same emulator. New transactions, balance adjustments, and scheduled entries record a server creation timestamp. Entries sort by transaction day, then newest creation time; editing preserves that time. Older entries without a creation timestamp retain a deterministic fallback order, since their original entry sequence was not recorded.

`npm run test:mobile-navigation-ui` checks shared header controls, main tabs, filter and scroll restoration, nested Settings, transaction create/edit, and Home-to-Analytics return paths against the isolated emulator. Set `PLAYWRIGHT_EXECUTABLE_PATH` to an installed browser executable (for example Brave) and `HEADFUL=1` to see the browser while it runs. These checks never sign in to Google or use production ledger data.

## Update an installation

For a prebuilt installation, extract the new package and copy your existing `firebase-config.json` into its `dist` directory. For a source installation, update the checkout, retain your ignored `public/firebase-config.json`, and run `npm ci` and `npm run check`. Review changed rules and deploy them before Hosting. Use the same `--project` value for both deployments.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| “MeownTracker setup needed” | Open `/firebase-config.json` directly. It must return valid JSON, not `index.html`; check the file's location and required fields. |
| `auth/unauthorized-domain` | Add the exact site hostname in Authentication > Settings > Authorized domains. |
| Workspace setup or `permission-denied` | Confirm `projectId`, the Firestore database, the signed-in Google account, and that `firestore.rules` was deployed to the same project. |
| Site shows another project's ledger | Check the deployed `/firebase-config.json` and redeploy the correct file to your project. |
| Same account does not sync on two devices | Confirm both use the same Google UID and Firebase project, and that the updated Firestore rules and indexes were deployed. |
| Firebase CLI cannot access the project | Run `firebase projects:list`, verify your CLI login account, and use `--project YOUR_PROJECT_ID`. |

Official references: [Firebase Hosting](https://firebase.google.com/docs/hosting/quickstart), [Firebase web configuration](https://firebase.google.com/docs/projects/learn-more), and [Firestore rules](https://firebase.google.com/docs/firestore/security/get-started).
