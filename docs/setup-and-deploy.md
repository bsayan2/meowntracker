# Set up and deploy your own MeownTracker

Every installation uses a Firebase project you control. Choose the prebuilt package or build from source, then complete the shared Firebase setup and verification steps. Download [the latest prebuilt ZIP](https://github.com/bsayan2/meowntracker/releases/latest/download/meowntracker-prebuilt.zip).

For a custom domain on your own web server, use [the self-hosting guide](self-hosting.md). Both hosting options use your Firebase project for data and sign-in.

## Firebase setup for both paths

1. In the [Firebase console](https://console.firebase.google.com/), create a project and note its **project ID**.
2. In Project settings > General > Your apps, register a **Web app**. Copy the web app's `firebaseConfig` fields.
3. Enable **Google** in Authentication > Sign-in method. In Authentication > Settings > Authorized domains, add any custom Hosting domain you use. Add `localhost` if you will run locally and it is absent.
4. Create the `(default)` Cloud Firestore database in production mode. Choose its region deliberately.

The web config is public browser configuration. Keep service account credentials and CLI tokens separate.

## Install and configure access

Install Node.js 26 and the Firebase CLI with `npm install -g firebase-tools@16`. Run `firebase login` and `firebase projects:list` as a trusted project operator. The wizard uses the npm-installed CLI session to look up a verified Google identity and write administrative records. It requires permission to read Firebase Authentication users and read and write Firestore. Never put admin credentials in the browser or repository.

Use the same project ID for setup, build and deployment. Run commands from the installation root. Replace `YOUR_PROJECT_ID` with your Firebase project ID. The wizard defaults to **Private**. For a new installation, the active Firebase CLI Google account becomes the permanent owner. Check it with `firebase login:list` and select the correct account with `firebase login:use EMAIL` before setup. Sign in to the app with that same account. Later deployments cannot replace the recorded UID. If there is exactly one registered Web app, setup can generate the missing web config. With multiple apps, copy `firebase-config.example.json` to the path below and fill it manually. An existing file with a different project ID stops setup.

## Path A: install the prebuilt app

Extract the package containing `dist/index.html`, `scripts/setup.mjs`, `firebase.json` and the Firestore rules. The web config belongs in `dist/firebase-config.json`. No source build is required.

```powershell
node scripts/setup.mjs setup --project YOUR_PROJECT_ID
```

## Path B: build from source

Clone the repository and run the following. The web config belongs in `public/firebase-config.json` and is copied to `dist` at build time.

```powershell
npm ci
npm run setup -- --project YOUR_PROJECT_ID
```

## First sign-in and deployment

When the verified Google identity is missing, the interactive wizard offers a loopback preview. Authorize localhost in Firebase Authentication, accept the preview, open the printed URL and sign in with the same account you used for the CLI. Once **Setup required** appears, return to the terminal and press Enter. The wizard closes the preview, verifies the account and prepares the ownership records. It never promotes the first visitor automatically.

For a manual first sign-in, run `node scripts/setup.mjs setup --project YOUR_PROJECT_ID --prepare` to prepare just the local web config. Run `npm run build` for source only. Run `node scripts/preview.mjs` and open http://localhost:4173. For a remote terminal, forward port 4173 to your own computer through SSH first. Sign in, stop the preview with Ctrl+C and run setup again. Keep the same project and UID.

Use `node scripts/setup.mjs --help` for installer options. In PowerShell use `npm.cmd` and `firebase.cmd` if your execution policy blocks the default wrappers.

When prompted, type the project ID to confirm initialization. The wizard writes `system/configuration`, the server-only owner UID in `system/owner`, and the protected `access/{uid}` Super Admin record atomically. Existing installations keep their settings. The wizard offers to build source and deploy. If deploying manually, run `npm run check` in source installations first, then use these commands for either path.

```powershell
firebase deploy --only firestore:rules,firestore:indexes --project YOUR_PROJECT_ID
firebase deploy --only hosting --project YOUR_PROJECT_ID
```

Reload the app after setup. Open **Settings → User management → Application settings** as Super Admin.

| Mode | Access |
| --- | --- |
| Private (default) | New and existing users without approval request access or accept a verified email invitation. |
| Personal | Only the permanent owner can open the ledger. Other users retain their data and roles. |
| Public | Verified Google users can start an independent ledger without approval. Existing role restrictions and blocks remain in force. |

Switching from Public to Private requires approval for public-only accounts. Existing explicit grants remain. Keep Google sign-in available for access requests. Users can authenticate before approval but Firestore denies financial data and workspace creation. Missing installation settings deny ledger access.

Requests and invitations can be disabled separately. The default approval role controls the initial selection when approving. Read can inspect the user's own accounts and transactions. Write can manage that ledger. Admins can manage Read and Write accounts. The owner and additional Super Admins can grant Admin or change installation settings. Only the owner can select Personal mode. No app role grants access to another UID's ledger. Share the site link separately after adding an invitation. Restore rejected or blocked users through Users.

## Protect ownership and delegate administration

In **Settings → User management**, the owner can select **Super Admin** when approving a request or editing a verified user's role in **Users**. At most three additional Super Admins can serve at once. Invite a new email with a regular role first, then promote after acceptance. Demote or block an additional Super Admin to free a spot. The role and its numbered slot change together. Additional Super Admins cannot grant this role, demote peers or revoke the owner.

The owner has no self-demotion or delete action. The app and its Firestore rules protect the pinned UID. To prevent Firebase Authentication self-deletion too, answer yes to the separate setup prompt or pass `--protect-accounts` during setup. This applies to **all users** of the Firebase project. It leaves sign-up unchanged. Trusted cloud operators with privileged IAM access can still change the project or its users. Keep access to the deployment Google account secure.

## Recover Super Admin access

Keep your existing Firebase project, Authentication user and original Google account. Run these commands from a trusted source checkout with the matching web config and a signed-in Firebase CLI.

```powershell
npm run admin:verify -- --project YOUR_PROJECT_ID
npm run admin:recover -- --project YOUR_PROJECT_ID
npm run admin:verify -- --project YOUR_PROJECT_ID
```

For prebuilt packages use `node scripts/setup.mjs verify --project YOUR_PROJECT_ID` and `node scripts/setup.mjs recover --project YOUR_PROJECT_ID`. The CLI account is used by default. To verify or repair an existing installation from an authorized alternate operator session, supply the original owner's email with `--email`. Recovery checks the recorded owner UID and repairs only that UID's access record. It cannot bypass Google login, transfer ownership or restore deleted financial data. If setup has never run, run setup first. For a missing ownership record or UID mismatch, stop and verify the original project and restore trusted administrative backups. Do not recreate the Authentication user or reset the ledger. Sign out and sign in again after repair.

For automation, `--email` must match the CLI identity on first setup, `--dry-run` previews without writing, `--apply` confirms administrative writes and skips the deployment prompt, and `--deploy` requests deployment during setup. Never log personal identifiers or credentials in public output.

Run `npm run test:setup`, `npm run test:access`, `npm run test:access-ui` and `npm run test:iphone-ui` in source with the local Firestore emulator and Playwright WebKit. These checks use synthetic users.


## Verify the installation

Check that `https://YOUR_PROJECT_ID.web.app/firebase-config.json` returns the expected `projectId`. Sign in, add an account and expense, and confirm they appear in a second browser profile signed in with the same Google account. Approve a second test identity when appropriate and confirm its ledger is separate. Test a transfer and balance adjustment. Validate Firestore rules with the Emulator before storing important data.

Accounts, transactions, schedules, and preferences sync under the signed-in Google account. Due schedules are processed when the app opens, regains focus, or Sync now is pressed; no transfer runs while every device is closed. Existing browser bills are copied as paused expense schedules so they cannot unexpectedly deduct money. Review each copied schedule before resuming it. Old browser-only ledger data is discarded. Export a JSON backup before a major upgrade. JSON backup import is not yet supported.

Spending events also sync to the same Google account. Create and close them in Settings > Categories & Events. Quick Add offers only open events for new expenses; leave Amount for event blank to allocate the full expense, or enter a positive partial amount. Closing an event preserves its historical total. Allocations organize spending without adding a second account debit. Include the updated Firestore rules when upgrading to this feature.

For local event persistence and UID-isolation checks, use Node 26, the Firebase CLI, and Java 25 or later, then run `npm run test:firestore`. It starts an isolated Firestore Emulator with project ID `demo-meowntracker-rules`; the test script refuses to run without the local emulator. `npm run check` also covers allocation limits, full-amount defaults, historical totals, and unchanged account balance effects.

For desktop and mobile browser checks, install the test browser with `npx playwright install chromium`, then run `npm run test:events-ui`. This uses the same isolated emulator and a test-only sign-in fixture; it never signs in to Google or writes production data. It exercises actual app adapters for event creation, partial/full allocation, closed history, balance reversal, backup, reset, and sync to a second browser. Screenshots are written under the ignored `.local/event-ui-checks` directory. An installed browser channel can be selected with `PLAYWRIGHT_CHANNEL` (for example, `msedge`).

`npm run test:transaction-order-ui` checks same-day entry order across Home, Activity, Analytics, reloads, and a second browser using the same emulator. New transactions, balance adjustments, and scheduled entries record a server creation timestamp. Entries sort by transaction day, then newest creation time; editing preserves that time. Older entries without a creation timestamp retain a deterministic fallback order, since their original entry sequence was not recorded.

`npm run test:mobile-navigation-ui` checks shared header controls, main tabs, filter and scroll restoration, nested Settings, transaction create/edit, and Home-to-Analytics return paths against the isolated emulator. Set `PLAYWRIGHT_EXECUTABLE_PATH` to an installed browser executable (for example Brave) and `HEADFUL=1` to see the browser while it runs. These checks never sign in to Google or use production ledger data.

## Update an installation

For a prebuilt installation, extract the new package and copy your existing `firebase-config.json` into its `dist` directory. For a source installation, update the checkout, retain your ignored `public/firebase-config.json`, and run `npm ci` and `npm run check`. For a first upgrade from a release without access controls, initialize the original verified owner before activating the new rules. On later upgrades verify the owner and preserve existing settings. Review changed rules and deploy them before Hosting. Use the same `--project` value for both deployments.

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
