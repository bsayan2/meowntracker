import { collection, doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import type { User } from "firebase/auth";
import { db } from "./firebase";

export async function ensureMainWorkspace(user: User) {
  const userRef = doc(db, "users", user.uid);
  const userSnapshot = await getDoc(userRef);
  const existing = userSnapshot.data()?.defaultWorkspaceId as string | undefined;
  if (existing) {
    try {
      const workspaceSnapshot = await getDoc(doc(db, "workspaces", existing));
      if (workspaceSnapshot.exists()) return existing;
    } catch {
      // The old workspace may have been deleted or its membership reset. Recreate it below.
    }
  }
  const workspaceRef = doc(collection(db, "workspaces"));
  const now = serverTimestamp();
  await setDoc(workspaceRef, { name: "Main", type: "main", ownerUid: user.uid, baseCurrency: "INR", archived: false, createdAt: now, updatedAt: now });
  await setDoc(doc(workspaceRef, "members", user.uid), { uid: user.uid, role: "owner", displayName: user.displayName || "Google user", email: user.email || "", joinedAt: now });
  await setDoc(doc(collection(workspaceRef, "accounts")), { name: "Cash Wallet", type: "cash", currency: "INR", openingBalanceMinor: 0, currentBalanceMinor: 0, visibility: "private", ownerUid: user.uid, includeInNetWorth: true, paymentModes: [], createdAt: now, updatedAt: now });
  await setDoc(userRef, { displayName: user.displayName || "Google user", email: user.email || "", photoUrl: user.photoURL || null, defaultWorkspaceId: workspaceRef.id, createdAt: now, updatedAt: now }, { merge: true });
  return workspaceRef.id;
}
