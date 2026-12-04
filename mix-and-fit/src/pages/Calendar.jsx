import { useEffect, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  where,
} from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../AuthContext";

// Today as 'YYYY-MM-DD' in the user's own time zone
function todayText() {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return d.getFullYear() + "-" + month + "-" + day;
}

function Calendar() {
  const { user } = useAuth();
  const [outfits, setOutfits] = useState([]);
  const [planned, setPlanned] = useState([]);
  const [date, setDate] = useState(todayText());
  const [outfitId, setOutfitId] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Live list of the user's outfits (created on the Outfits page)
  useEffect(() => {
    const q = query(collection(db, "outfits"), where("ownerId", "==", user.uid));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
        setOutfits(list);
      },
      () => setError("Could not load your outfits.")
    );
    return unsubscribe;
  }, [user.uid]);

  // Live list of the planned outfits
  useEffect(() => {
    const q = query(collection(db, "plannedOutfits"), where("ownerId", "==", user.uid));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => (a.date || "").localeCompare(b.date || ""));
        setPlanned(list);
      },
      () => setError("Could not load your calendar.")
    );
    return unsubscribe;
  }, [user.uid]);

  const outfitsById = {};
  outfits.forEach((o) => {
    outfitsById[o.id] = o;
  });

  const today = todayText();
  const upcoming = planned.filter((p) => (p.date || "") >= today);
  const past = planned.filter((p) => (p.date || "") < today).reverse();

  async function handleAdd(event) {
    event.preventDefault();
    setError("");
    if (!outfitId) {
      setError("Choose an outfit first.");
      return;
    }
    setSaving(true);
    try {
      await addDoc(collection(db, "plannedOutfits"), {
        ownerId: user.uid,
        outfitId: outfitId,
        date: date,
        note: note.trim(),
        createdAt: serverTimestamp(),
      });
      setNote("");
      setOutfitId("");
    } catch (err) {
      setError("Could not save: " + (err.message || err.code));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    try {
      await deleteDoc(doc(db, "plannedOutfits", id));
    } catch (err) {
      setError("Could not delete (" + err.code + ").");
    }
  }

  function renderEntry(entry) {
    const outfit = outfitsById[entry.outfitId];
    return (
      <div className="card" key={entry.id}>
        <span className="tag">{entry.date}</span>
        <h3>{outfit ? outfit.name : "Outfit removed"}</h3>
        {outfit && outfit.category && <p className="muted">{outfit.category}</p>}
        {entry.note && <p>{entry.note}</p>}
        <div className="item-actions">
          <button className="btn-ghost btn-small" onClick={() => handleDelete(entry.id)}>
            Remove
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h1>My calendar</h1>

      <div className="card">
        <h3>Plan an outfit</h3>
        {outfits.length === 0 ? (
          <p className="empty">
            You have no outfits yet. Create one on the Outfits page first.
          </p>
        ) : (
          <form onSubmit={handleAdd}>
            <div className="form-row">
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
              <select
                value={outfitId}
                onChange={(e) => setOutfitId(e.target.value)}
                required
              >
                <option value="">Choose an outfit</option>
                {outfits.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Note (optional, e.g. job interview)"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Add to calendar"}
              </button>
            </div>
          </form>
        )}
      </div>

      {error && <p className="error">{error}</p>}

      <h2>Upcoming</h2>
      {upcoming.length === 0 ? (
        <p className="empty">Nothing planned yet.</p>
      ) : (
        <div className="grid">{upcoming.map(renderEntry)}</div>
      )}

      {past.length > 0 && (
        <>
          <h2>Past</h2>
          <div className="grid">{past.map(renderEntry)}</div>
        </>
      )}
    </div>
  );
}

export default Calendar;