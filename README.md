# MeownTracker

A personal finance tracker built with React, TypeScript, Vite, Firebase Authentication and Cloud Firestore. Each installation uses its owner's Firebase project.

Licensed under Apache-2.0. See [LICENSE](LICENSE).

## Choose an installation path

| Path | For whom | What is needed |
| --- | --- | --- |
| [Prebuilt app](docs/setup-and-deploy.md#path-a-install-the-prebuilt-app) | Quick installation | Prebuilt package, Firebase project, Firebase CLI |
| [Source build](docs/setup-and-deploy.md#path-b-build-from-source) | Customization and development | Git, Node.js, Firebase project, Firebase CLI |

Both paths load `firebase-config.json` at startup. Each installer enables Google sign-in, creates Firestore, and deploys the app and `firestore.rules` to their Firebase project. Follow the [setup guide](docs/setup-and-deploy.md).

The Firebase web config contains public client identifiers. Authentication and Firestore rules protect ledger data.

## What syncs

Accounts, transactions, recurring schedules, and preferences live under `users/{uid}` in Firestore. The same Google account sees them on multiple devices; different Google accounts have separate data. `Personal` and `Family` are transaction tags. Due schedules are processed when the app opens or the user presses Sync now, so they do not run while all devices are closed.

Balances use integer paise. Opening balances can be arbitrary; later manual balance changes create an income or expense adjustment. Transfers move money between accounts. JSON and CSV export are available, while JSON backup import is not implemented. Old browser-only ledger data is discarded when the app loads.

Investment accounts are shown separately from bank and cash balances. They have no payment modes and cannot pay expenses; scheduled transfers can move money into or out of them.

## Development

See [source setup](docs/setup-and-deploy.md#path-b-build-from-source). `npm run check` runs lint, tests and a production build. `npm run package:prebuilt` prepares a reusable distribution in `prebuilt/meowntracker`. No prebuilt release has been published yet.
