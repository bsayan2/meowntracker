import { getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import type { User } from "firebase/auth";
import { newWorkspace, newWorkspaceAccount, userProfile, workspace, workspaceMember } from "./queries";

export async function ensureMainWorkspace(user: User) {
  const userRef = userProfile(user.uid);
  const userSnapshot = await getDoc(userRef);
  const existing = userSnapshot.data()?.defaultWorkspaceId as string | undefined;
  if (existing) {
    try {
      const workspaceSnapshot = await getDoc(workspace(existing));
      if (workspaceSnapshot.exists()) return existing;
    } catch {
      // The old workspace may have been deleted or its membership reset. Recreate it below.
    }
  }
  const workspaceRef = newWorkspace();
  const now = serverTimestamp();
  await setDoc(workspaceRef, { name: "Main", type: "main", ownerUid: user.uid, baseCurrency: "INR", archived: false, createdAt: now, updatedAt: now });
  await setDoc(workspaceMember(workspaceRef.id, user.uid), { uid: user.uid, role: "owner", displayName: user.displayName || "Google user", email: user.email || "", joinedAt: now });
  await setDoc(newWorkspaceAccount(workspaceRef.id), { name: "Cash Wallet", type: "cash", currency: "INR", openingBalanceMinor: 0, currentBalanceMinor: 0, visibility: "private", ownerUid: user.uid, includeInNetWorth: true, paymentModes: [], createdAt: now, updatedAt: now });
  await setDoc(userRef, { displayName: user.displayName || "Google user", email: user.email || "", photoUrl: user.photoURL || null, defaultWorkspaceId: workspaceRef.id, createdAt: now, updatedAt: now }, { merge: true });
  return workspaceRef.id;
}
