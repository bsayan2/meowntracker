import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import {
  initializeFirestore,
  memoryLocalCache,
} from "firebase/firestore";
import { loadFirebaseConfig } from "./runtimeConfig";

const firebaseConfig = await loadFirebaseConfig();

// Remove Firestore's old persistent cache from this origin. Ledger data now
// lives in Firestore and the in-memory cache used for the current tab only.
if (typeof indexedDB !== "undefined" && indexedDB.databases) {
  try {
    const databases = await indexedDB.databases();
    for (const database of databases) {
      if (database.name?.startsWith("firestore/") && database.name.includes(`/${firebaseConfig.projectId}/`)) {
        indexedDB.deleteDatabase(database.name);
      }
    }
  } catch {
    // Private browsing or browser policy may disallow database enumeration.
  }
}

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = initializeFirestore(app, {
  localCache: memoryLocalCache(),
});
