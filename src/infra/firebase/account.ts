import { collection, doc, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc, type Unsubscribe } from "firebase/firestore";
import { auth, db } from "./firebase";
import type { AccountRecord, AccountType, AccountVisibility, PaymentMode } from "../../domain/accounts";

const defaultModes: PaymentMode[] = ["UPI", "Debit Card", "Credit Card"].map((name) => ({ id: crypto.randomUUID(), name, enabled: true }));

export function subscribeToAccounts(workspaceId: string, onChange: (accounts: AccountRecord[]) => void): Unsubscribe {
  const q = query(collection(db, "workspaces", workspaceId, "accounts"), orderBy("name"));
  return onSnapshot(q, (snapshot) => onChange(snapshot.docs.map((item) => ({ id: item.id, ...item.data(), paymentModes: (item.data().paymentModes || []) as PaymentMode[] }) as AccountRecord)));
}

export async function createAccount(workspaceId: string, input: { name: string; type: AccountType; openingBalanceMinor: number; visibility: AccountVisibility; paymentModes?: PaymentMode[] }) {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("You must be signed in.");
  const accountRef = doc(collection(db, "workspaces", workspaceId, "accounts"));
  await setDoc(accountRef, { name: input.name.trim(), type: input.type, currency: "INR", openingBalanceMinor: input.openingBalanceMinor, currentBalanceMinor: input.openingBalanceMinor, visibility: input.visibility, ownerUid: uid, includeInNetWorth: true, paymentModes: input.type === "bank" ? input.paymentModes || defaultModes : [], createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}

export async function updateAccount(workspaceId: string, accountId: string, changes: Partial<Pick<AccountRecord, "name" | "visibility" | "paymentModes" | "includeInNetWorth">>) {
  await updateDoc(doc(db, "workspaces", workspaceId, "accounts", accountId), { ...changes, updatedAt: serverTimestamp() });
}

export function getDefaultPaymentModes() { return defaultModes.map((mode) => ({ ...mode, id: crypto.randomUUID() })); }
