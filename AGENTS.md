# MeownTracker agent guide

This file gives coding assistants enough context to install, maintain, and troubleshoot MeownTracker. The public [README](README.md) describes the product; the [setup guide](docs/setup-and-deploy.md) contains commands for installers.

## How to use an assistant

Give the assistant this repository or an extracted prebuilt package and state which task you want:

> Set up MeownTracker in my Firebase project. Use the prebuilt package if available. Guide me through console steps you cannot perform, deploy the rules and site, and verify sign-in and an account transaction.

For source development, ask it to use the source path and describe the change. Provide the Firebase **project ID** and web app configuration if you already have them. The web configuration is public client data. Complete interactive Google or Firebase login yourself; do not share passwords, service account keys, or CLI tokens.

The assistant should work through the available steps before requesting missing information. It should report the project ID, deployed URL, completed checks, and any checks that still need a browser or Firebase console.

## Installation workflow

1. **Select the package.** Use a published prebuilt package for installation without a source build. Use a clone or fork for code changes. If no prebuilt release exists, use the source path or prepare a local package with `npm run package:prebuilt`.
2. **Confirm the target project.** Inspect the user's Firebase project ID and registered Web app. Obtain the web app's `firebaseConfig` values from Project settings > General. Keep the project ID explicit throughout the session.
3. **Configure Firebase services.** Enable Google in Authentication > Sign-in method. Add the deployed hostname under Authentication > Settings > Authorized domains when required. Create the `(default)` Firestore database in production mode. Ask the user to complete console steps that require their account.
4. **Create the runtime config.** Copy `firebase-config.example.json` to `dist/firebase-config.json` for a prebuilt install or `public/firebase-config.json` for a source build. Enter the user's web app values; `apiKey`, `authDomain`, `projectId`, and `appId` are required. Verify that `projectId` matches the deployment target. Keep filled config out of reusable packages and Git.
5. **Build source when applicable.** Run `npm ci` and `npm run check`. The build copies `public/firebase-config.json` into `dist`. A prebuilt install skips this step.
6. **Deploy rules and indexes.** Review `firestore.rules` and `firestore.indexes.json`. With the user's Firebase CLI session, run `firebase deploy --only firestore:rules,firestore:indexes --project YOUR_PROJECT_ID`. Validate UID isolation with the Firestore Emulator. Do not loosen rules to work around a configuration error.
7. **Deploy Hosting.** From the folder containing `firebase.json`, run `firebase deploy --only hosting --project YOUR_PROJECT_ID`. Check that the deployed `/firebase-config.json` returns JSON for the same project.
8. **Verify the app.** Sign in with Google, create an account and transaction, and check them in a second browser profile using the same Google account. Confirm that a different Google account has a separate ledger. Test a transfer and manual balance adjustment.
9. **Handoff.** Record the deployment URL, project ID, test results, and unresolved steps. Explain that scheduled transactions run when the app opens or Sync now is pressed. Recommend a JSON export before importing legacy data or upgrading.

No deployment has been verified merely because a build succeeds. If project access or web config is unavailable, complete local checks and ask for the missing project information.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Setup screen or JSON error | Open `/firebase-config.json`. It must be valid JSON in `dist`; Firebase Hosting may return `index.html` for a missing path. |
| `auth/unauthorized-domain` | Add the exact site hostname to Authentication authorized domains and confirm Google sign-in is enabled. |
| Workspace setup or `permission-denied` | Compare the config's `projectId`, CLI `--project`, Firestore database, signed-in UID, and deployed rules. Reproduce with the Emulator when possible. |
| Data appears under the wrong project | Inspect the deployed config and redeploy the correct file. Do not merge ledgers automatically. |
| Devices disagree | Confirm the same Google UID and Firebase project, and that current rules and indexes were deployed. Accounts, transactions, schedules, and preferences sync. |
| CLI cannot access the project | Run `firebase projects:list` and check which account completed `firebase login`. |

## Architecture and financial rules

- React, TypeScript and Vite serve a static client. `src/shared/firebase/runtimeConfig.ts` loads the public config before Firebase initializes. Google sign-in gates the app.
- Source is feature-first: `src/features` contains feature screens and related code; `src/shared` contains cross-feature models, finance rules, Firebase adapters, and `src/shared/firebase/queries.ts`; `src/app` composes features and coordinates sign-in and sync. See [source architecture](docs/source-architecture.md).
- `src/app/useAppController.ts` coordinates sign-in, the `Main` workspace, preferences, and sync. `src/shared/firebase/ledger.ts` is the active account and transaction adapter under `users/{uid}`. The old workspace-scoped account and transaction adapters were removed.
- The old `meowntracker-finance-v1` browser ledger is discarded on load. Firestore ledger data uses memory-only caching and waits for a server snapshot. Schedules and preferences now live under `users/{uid}` in Firestore. Old `meown-bills-<workspaceId>` entries migrate as paused expense schedules; old `meown-prefs-<uid>` preferences migrate to Firestore when no cloud preference exists.
- Money is stored as integer paise. Income credits an account, expense debits one, and transfer debits and credits two accounts. Edits and deletes reverse earlier balance effects atomically. Changing a current balance creates an income or expense adjustment.
- Investment accounts are separate from bank and cash totals. They have no payment modes, cannot fund ordinary expenses or scheduled bills, and can participate in transfers. Manual value changes still create balance adjustment entries.
- `personal` and `family` are transaction tags, not access boundaries. One Google UID syncs across devices; different UIDs have separate ledgers. Accounts, categories, and payment modes remain configurable. Do not seed sample transactions or real bank names as user data.

## Development practice

- Read the relevant source and [setup guide](docs/setup-and-deploy.md) before changing persistence or deployment. A local `.local/instruction.md`, if present, is an optional UI design reference; it is not a shipped feature list.
- Run `npm run check` after code changes. Add focused balance, migration, or Firestore Emulator tests when those boundaries change. `npm run package:prebuilt` prepares `prebuilt/meowntracker`; inspect its contents before distribution.
- Keep `.env`, `.firebaserc`, `.local`, `dist`, `prebuilt`, `node_modules`, `public/firebase-config.json`, and local design exports out of Git. Use `--project YOUR_PROJECT_ID` for every rules and Hosting deployment.
- Publish release assets only after the license, third-party assets, rules, source installation, and prebuilt installation have been reviewed. Record known limitations in release notes.
