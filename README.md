# MeownTracker

A personal finance tracker built with React, TypeScript, Vite, Firebase Authentication and Cloud Firestore. Each installation uses its owner's Firebase project.

Licensed under Apache-2.0. See [LICENSE](LICENSE).

[Download the prebuilt ZIP](https://github.com/bsayan2/meowntracker/releases/latest/download/meowntracker-prebuilt.zip) · [Release notes](https://github.com/bsayan2/meowntracker/releases/latest)

## Run your own installation

Choose where to serve the static frontend. Each installation uses its own Firebase Authentication and Firestore backend. You need Node.js 26, npm and a Firebase project. No central MeownTracker account is involved.

| Start here | Best for |
| --- | --- |
| [Build from source](docs/setup-and-deploy.md#path-b-build-from-source) | Development and customizations |
| [Prebuilt installation](PREBUILT-README.md) | An extracted package without a frontend build |
| [Host on your own HTTPS server](docs/self-hosting.md) | Your own domain and static server, with a Caddy example |
| [Manage access and recover the owner](docs/setup-and-deploy.md#recover-super-admin-access) | Administration and upgrades |

### Quick start from source

Create a dedicated Firebase project, register one Web app, enable Google sign-in and create the default Firestore database in production mode. Add localhost and your site hostname to Authentication → Settings → Authorized domains. Use your intended owner account for the CLI.

```sh
npm install -g firebase-tools@16
firebase login
firebase login:list
npm ci
npm run setup -- --project YOUR_PROJECT_ID
```

The wizard prepares the web config and offers a local first sign-in. **Private mode is the default.** The original verified CLI identity owns the installation and can appoint up to three additional Super Admins. Confirm the project before deploying. See the [full setup guide](docs/setup-and-deploy.md) for required services, permissions and first sign-in.

## What syncs

Accounts, transactions, recurring schedules, and preferences live under `users/{uid}` in Firestore. The same Google account sees them on multiple devices; different Google accounts have separate data. `Personal` and `Family` are transaction tags. Due schedules are processed when the app opens or the user presses Sync now, so they do not run while all devices are closed.

Balances use integer paise. Opening balances can be arbitrary; later manual balance changes create an income or expense adjustment. Transfers move money between accounts. JSON and CSV export are available, while JSON backup import is not implemented. Old browser-only ledger data is discarded when the app loads.

Investment accounts are shown separately from bank and cash balances. They have no payment modes and cannot pay expenses; scheduled transfers can move money into or out of them.

## Development

See [source setup](docs/setup-and-deploy.md#path-b-build-from-source). `npm run check` runs lint, tests and a production build. `npm run package:prebuilt` prepares a reusable distribution in `prebuilt/meowntracker`. Bundled dependency notices are in `dist/THIRD_PARTY_LICENSES.md`.
