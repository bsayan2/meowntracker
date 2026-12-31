import { useEffect, useState } from "react";
import { onSnapshot } from "firebase/firestore";
import { configuration } from "../../shared/firebase/queries";

export type Policy = {
  accessMode: "personal" | "private" | "public";
  allowAccessRequests: boolean;
  allowInvitations: boolean;
  defaultRole: "write" | "read";
};

export function usePolicy() {
  const [policy,setPolicy] = useState<Policy|null>();
  useEffect(()=>onSnapshot(configuration,{includeMetadataChanges:true},snapshot=>{
    if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return;
    const data = snapshot.data();
    setPolicy(data?.setupCompleted === true && ["personal","private","public"].includes(data.accessMode)
      ? data as Policy : null);
  },()=>setPolicy(null)),[]);
  return policy;
}
