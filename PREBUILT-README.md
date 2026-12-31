# MeownTracker prebuilt installation

Start here after extracting the archive. Keep this directory on your installation machine. Only the contents of `dist/` are web files.

1. Install Node.js 26 and npm. Create a Firebase project, register one Web app, enable Google Authentication and create the default Firestore database in production mode. Add `localhost` and the site hostname to Authentication → Settings → Authorized domains.
2. From this directory run the commands below. Replace `YOUR_PROJECT_ID` with your own project ID.

```sh
npm install -g firebase-tools@16
firebase login
firebase login:list
node scripts/setup.mjs setup --project YOUR_PROJECT_ID
```

3. Use the intended owner's Google account for the CLI and first browser sign-in. Open the localhost link if prompted and return to the terminal when Setup required appears. The first verified deployment account becomes the permanent owner. Private mode requires approval for other users. Disabling account self-deletion applies to the whole project.
4. Choose Firebase Hosting when prompted, or decline and follow [the self-hosting guide](docs/self-hosting.md) for a custom web server. Both paths require Firestore rules and indexes.
5. Run `node scripts/setup.mjs verify --project YOUR_PROJECT_ID`. Open your site and check Settings → User management. Export a backup before upgrades.

The wizard creates `dist/firebase-config.json` for a single registered Web app. For multiple Web apps use the example file and enter the desired public web configuration manually. Keep credentials out of this directory.

See [full setup, upgrades and recovery](docs/setup-and-deploy.md). This distribution uses your Firebase project for authentication and data even when the frontend runs on your own web server.
