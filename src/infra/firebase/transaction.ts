import { collection, doc, onSnapshot, orderBy, query, runTransaction, serverTimestamp, type Unsubscribe } from "firebase/firestore";
import { auth, db } from "./firebase";
import type { AccountRecord } from "../../domain/accounts";
import type { TransactionRecord, TransactionType } from "../../domain/transactions";

export function subscribeToTransactions(workspaceId: string, onChange: (items: TransactionRecord[]) => void): Unsubscribe {
  return onSnapshot(query(collection(db, "workspaces", workspaceId, "transactions"), orderBy("transactionDate", "desc")), (snapshot) => onChange(snapshot.docs.map((item) => { const data = item.data(); return { id: item.id, type: data.type as TransactionType, amountMinor: data.amountMinor as number, sourceAccountId: data.sourceAccountId as string | undefined, destinationAccountId: data.destinationAccountId as string | undefined, category: data.category as string | undefined, note: (data.note as string) || "", transactionDate: data.transactionDate?.toDate?.() || new Date(), scope: (data.scope as "personal" | "family") || "personal" }; })));
}

export async function postTransaction(workspaceId: string, input: Omit<TransactionRecord, "id" | "transactionDate"> & { transactionDate: Date }) {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("You must be signed in.");
  await runTransaction(db, async (tx) => {
    const ids = [input.sourceAccountId, input.destinationAccountId].filter((id): id is string => Boolean(id));
    const snapshots = await Promise.all(ids.map((id) => tx.get(doc(db, "workspaces", workspaceId, "accounts", id))));
    const accounts = new Map(snapshots.map((snapshot) => [snapshot.id, { id: snapshot.id, ...snapshot.data() } as AccountRecord]));
    const source = input.sourceAccountId ? accounts.get(input.sourceAccountId) : undefined;
    const destination = input.destinationAccountId ? accounts.get(input.destinationAccountId) : undefined;
    if (input.type !== "INCOME" && !source) throw new Error("Choose a source account.");
    if (input.type !== "EXPENSE" && !destination) throw new Error("Choose a destination account.");
    if (source) tx.update(doc(db, "workspaces", workspaceId, "accounts", source.id), { currentBalanceMinor: source.currentBalanceMinor - input.amountMinor, updatedAt: serverTimestamp() });
    if (destination) tx.update(doc(db, "workspaces", workspaceId, "accounts", destination.id), { currentBalanceMinor: destination.currentBalanceMinor + input.amountMinor, updatedAt: serverTimestamp() });
    const ref = doc(collection(db, "workspaces", workspaceId, "transactions"));
    tx.set(ref, { type: input.type, amountMinor: input.amountMinor, sourceAccountId: input.sourceAccountId || null, destinationAccountId: input.destinationAccountId || null, category: input.category || null, note: input.note, transactionDate: input.transactionDate, scope: input.scope, createdBy: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  });
}
