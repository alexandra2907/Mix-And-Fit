import { useEffect } from "react";
import { collection, doc, getDocs, query, updateDoc, where } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../AuthContext";
import { sendReminderEmail } from "../email";

function todayString() {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return d.getFullYear() + "-" + month + "-" + day;
}

function ReminderRunner() {
  const { user } = useAuth();

  useEffect(() => {
    if (!user || !user.email) return;
    let cancelled = false;

    async function run() {
      const today = todayString();
      const plannedSnap = await getDocs(
        query(collection(db, "plannedOutfits"), where("ownerId", "==", user.uid))
      );
      const due = plannedSnap.docs.filter(
        (d) => d.data().date === today && !d.data().reminderSent
      );
      if (due.length === 0) return;

      const outfitSnap = await getDocs(
        query(collection(db, "outfits"), where("ownerId", "==", user.uid))
      );
      const outfits = {};
      outfitSnap.docs.forEach((d) => {
        outfits[d.id] = d.data();
      });

      for (const planned of due) {
        if (cancelled) return;
        const data = planned.data();
        const outfit = outfits[data.outfitId];
        try {
          // mark it first, so the same reminder can never be sent twice
          await updateDoc(doc(db, "plannedOutfits", planned.id), { reminderSent: true });
          await sendReminderEmail(
            user.displayName || "there",
            user.email,
            outfit && outfit.name ? outfit.name : "your outfit",
            data.date,
            data.note || ""
          );
        } catch (err) {
          console.error("Reminder failed:", err);
        }
      }
    }

    run().catch((err) => console.error("Reminder check failed:", err));
    return () => {
      cancelled = true;
    };
  }, [user]);

  return null;
}

export default ReminderRunner;