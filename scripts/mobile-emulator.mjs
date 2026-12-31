import { seedAccess } from "./access-fixture.mjs";
import { createServer } from "vite";
if (process.env.FIRESTORE_EMULATOR_HOST !== "127.0.0.1:8085") throw new Error("Run this check against the isolated Firestore Emulator only.");
const uid = "mobile-navigation-owner";
await seedAccess(uid);
const server = await createServer({
  devtools: false,
  server: { host: "127.0.0.1", port: 5197, strictPort: true },
  plugins: [{
    name: "mobile-navigation-emulator-fixture", enforce: "pre",
    resolveId(id) { if (id === "/mobile-navigation-tools") return "\0mobile-navigation-tools"; },
    load(id) {
      if (id === "\0mobile-navigation-tools") return `
        export * from 'firebase/firestore';
        export * from '/src/shared/firebase/queries.ts';
        export * from '/src/shared/firebase/ledger.ts';
        export * from '/src/features/schedules/api.ts';
        export * from '/src/features/schedules/scheduleProcessor.ts';
      `;
      const path = id.split("?")[0].replaceAll("\\", "/");
      if (path.endsWith("/src/shared/firebase/firebase.ts")) return `
        import { initializeApp } from 'firebase/app';
        import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
        export const app = initializeApp({projectId:'demo-meowntracker-rules',apiKey:'emulator-only',appId:'emulator-only'});
        export const db = getFirestore(app);
        const id = new URLSearchParams(location.search).get('fixture') || '${uid}';
        connectFirestoreEmulator(db,'127.0.0.1',8085,{mockUserToken:{email:id+'@example.test',email_verified:true,firebase:{sign_in_provider:'google.com'},sub:id,user_id:id}});
        export const auth = null;
      `;
      if (path.endsWith("/src/shared/firebase/auth.ts")) return `
        export function subscribeToAuthChanges(callback) { const id = new URLSearchParams(location.search).get('fixture') || '${uid}'; callback({uid:id,displayName:'Order check',email:id+'@example.test',photoURL:null}); return () => {}; }
        export async function signInWithGoogle() { throw new Error('This test never signs in to Google'); }
        export async function signOutUser() {}
      `;
    },
  }],
});

await server.listen();
export { server, uid };
