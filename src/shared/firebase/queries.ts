import { collection, doc, limit, orderBy, query, startAfter, where, type QueryDocumentSnapshot } from "firebase/firestore";
import { db } from "./firebase";

export const userAccountCollection = (uid: string) => collection(db, "users", uid, "accounts");
export const userAccount = (uid: string, id: string) => doc(userAccountCollection(uid), id);
export const newUserAccount = (uid: string) => doc(userAccountCollection(uid));
export const userTransactionCollection = (uid: string) => collection(db, "users", uid, "transactions");
export const userTransaction = (uid: string, id: string) => doc(userTransactionCollection(uid), id);
export const newUserTransaction = (uid: string) => doc(userTransactionCollection(uid));
export const userEventCollection = (uid: string) => collection(db, "users", uid, "events");
export const userEvent = (uid: string, id: string) => doc(userEventCollection(uid), id);
export const newUserEvent = (uid: string) => doc(userEventCollection(uid));
export const userScheduleCollection = (uid: string) => collection(db, "users", uid, "schedules");
export const userSchedule = (uid: string, id: string) => doc(userScheduleCollection(uid), id);
export const newUserSchedule = (uid: string) => doc(userScheduleCollection(uid));
export const userPreferences = (uid: string) => doc(db, "users", uid, "data", "preferences");
export const userProfile = (uid: string) => doc(db, "users", uid);
export const newWorkspace = () => doc(collection(db, "workspaces"));
export const workspace = (id: string) => doc(db, "workspaces", id);
export const workspaceMember = (id: string, uid: string) => doc(workspace(id), "members", uid);
export const newWorkspaceAccount = (id: string) => doc(collection(workspace(id), "accounts"));

export function dueScheduleQuery(uid: string, cutoff: string, cursor?: QueryDocumentSnapshot) {
  const base = [where("active", "==", true), where("nextDueDate", "<=", cutoff), orderBy("nextDueDate"), limit(25)];
  return query(userScheduleCollection(uid), ...base, ...(cursor ? [startAfter(cursor)] : []));
}
export const accessCollection = collection(db, "access");
export const accessRecord = (uid: string) => doc(accessCollection, uid);
export const invitations = collection(db, "invitations");
export const invitation = (email: string) => doc(invitations, email);
export const configuration = doc(db, "system", "configuration");

export const superAdminSlot = (slot: string) => doc(db, "superAdminSlots", slot);
