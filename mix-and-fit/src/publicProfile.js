import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "./firebase";

// Same three fields that the security rules allow
export async function savePublicProfile(uid, displayName) {
  const name = (displayName || "").trim();
  if (!name) return;
  await setDoc(doc(db, "publicProfiles", uid), {
    displayName: name,
    displayNameLower: name.toLowerCase(),
    updatedAt: serverTimestamp(),
  });
}