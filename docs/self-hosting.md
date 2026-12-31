# Host MeownTracker on your own domain

You can run the web client on any HTTPS static host at the root of a domain, for example `https://money.example.com/`. Google sign-in, Firestore and its security rules still run in **your Firebase project**. The browser connects to Firebase directly. This is not an offline or fully local database installation. The app also loads fonts from Google Fonts.

Use [Firebase Hosting](setup-and-deploy.md) for a managed web endpoint, or follow this guide for a server you operate. You need Node.js 26, npm, Firebase CLI 16, access to your Firebase project and an HTTPS host. The web server itself only needs the contents of `dist/`.

## 1. Prepare Firebase

1. Create a dedicated Firebase project, register a Web app and enable Google under Authentication → Sign-in method. Create the default Firestore database in production mode. Keep the initial rules restrictive.
2. Under Authentication → Settings → Authorized domains add `localhost` for first sign-in and your exact production hostname without a scheme or path. Keep the Firebase-provided `authDomain` unless you have separately configured a custom Firebase Auth domain.
3. On your trusted installation machine run the following. Select the Google account that should permanently own this installation.

```sh
npm install -g firebase-tools@16
firebase login
firebase login:list
firebase projects:list
```

The CLI operator needs project access to look up Auth users, manage Firestore and deploy rules and indexes. Changing Firebase account self-deletion also needs Authentication configuration permissions. Never copy a service account key, CLI credential, or private key into the site.

## 2. Initialize the owner

Replace `YOUR_PROJECT_ID` throughout. Run **one** of the two paths from the directory containing `firebase.json`.

**Source checkout**

```sh
npm ci
npm run setup -- --project YOUR_PROJECT_ID
```

**Extracted prebuilt package**

```sh
node scripts/setup.mjs setup --project YOUR_PROJECT_ID
```

With one registered Web app, setup generates the public config automatically. With multiple apps, copy `firebase-config.example.json` to `public/firebase-config.json` for source or `dist/firebase-config.json` for prebuilt, fill in the selected Web app values, then rerun setup.

- Accept **Private** to require approval for other users. When prompted for first sign-in, open the printed localhost URL on this same computer. Use the same Google account as the Firebase CLI. A setup-required screen is expected. Return to the terminal and press Enter.
- Confirm the project ID. The verified owner UID is pinned. Optional self-deletion protection affects every Firebase Auth user in the project.
- **Answer no to Firebase Hosting deployment** when using your own server. You still need the rules and indexes below. For unattended or headless setups, use the [manual first sign-in steps](setup-and-deploy.md#first-sign-in-and-deployment).

## 3. Build and deploy the database rules

For source installations run `npm run check` to build the web client. Prebuilt installations skip the build. In either case run:

```sh
node scripts/setup.mjs verify --project YOUR_PROJECT_ID
firebase deploy --only firestore:rules,firestore:indexes --project YOUR_PROJECT_ID
```

Check that `dist/firebase-config.json` points to your intended project. Run `node scripts/preview.mjs` for a loopback-only preview on port 4173. This uses the real project. Stop it with Ctrl+C. Do not use the preview as your internet-facing server.

## 4. Publish only the static files

Copy the **contents of dist** to your site's document root. Never publish the whole source or installer directory. The HTML references root-relative assets. Use a dedicated hostname instead of a path such as `/finance/`. Avoid caching the HTML and configuration across upgrades. Serve JSON files as JSON, and return a real 404 if a file is missing.

### Example with Caddy on Linux

Point your DNS record at your server. Install [Caddy](https://caddyserver.com/docs/install) using its supported package for your operating system. For public automatic HTTPS, make the hostname reachable on ports 80 and 443. Copy the complete built directory to `/srv/meowntracker/dist` and grant the Caddy service read access.

Copy the site block in [Caddyfile.example](../Caddyfile.example) into your Caddy configuration. Replace `money.example.com` and the absolute root path. Preserve other sites already in your configuration. On a systemd installation:

```sh
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

See [Caddy static file hosting](https://caddyserver.com/docs/quick-starts/static-files) for other server layouts. For an existing Nginx, Apache or managed static host, the same document root and HTTPS requirements apply.

## 5. Verify and maintain

1. Open `https://money.example.com/firebase-config.json`. Confirm the project ID and application ID match the Web app. Check that `/assets/` requests succeed in the browser.
2. Sign in as the original owner and open Settings → User management. In Private mode, a separate Google account should see Request access. Approve it and confirm it has a separate ledger.
3. On iPhone, open the HTTPS site in Safari and use Share → Add to Home Screen. If the Google popup is blocked, open the site directly in Safari and allow sign-in.
4. Before upgrading, export a JSON copy for reference and take a Firestore backup appropriate for your project. The app does not import JSON. Keep the original project, Firebase Authentication UIDs and access records. Deploy reviewed rules and replace the static build together. Retain the previous build for rollback. Avoid restoring obsolete rules that weaken access control.

For owner verification, role repair and troubleshooting, see [the installation guide](setup-and-deploy.md#recover-super-admin-access). A change of web host does not require transferring ledger data when the Firebase project and Google identity stay the same.
