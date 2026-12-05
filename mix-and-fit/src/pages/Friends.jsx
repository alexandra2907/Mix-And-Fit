import { useEffect, useState } from "react";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../AuthContext";

function Friends() {
  const { user } = useAuth();
  const [incoming, setIncoming] = useState([]);
  const [outgoing, setOutgoing] = useState([]);
  const [term, setTerm] = useState("");
  const [results, setResults] = useState(null);
  const [error, setError] = useState("");

  // Keep my own public profile up to date (username only, never the e-mail)
  useEffect(() => {
    if (!user.displayName) return;
    setDoc(
      doc(db, "publicProfiles", user.uid),
      {
        displayName: user.displayName,
        displayNameLower: user.displayName.toLowerCase(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    ).catch(() => {});
  }, [user.uid, user.displayName]);

  // Requests sent to me
  useEffect(() => {
    const q = query(collection(db, "friendRequests"), where("toUid", "==", user.uid));
    return onSnapshot(
      q,
      (snap) => setIncoming(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      () => setError("Could not load your friend requests.")
    );
  }, [user.uid]);

  // Requests I sent
  useEffect(() => {
    const q = query(collection(db, "friendRequests"), where("fromUid", "==", user.uid));
    return onSnapshot(
      q,
      (snap) => setOutgoing(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      () => setError("Could not load your friend requests.")
    );
  }, [user.uid]);

  const all = [...incoming, ...outgoing];
  const friends = all.filter((r) => r.status === "accepted");
  const pendingIn = incoming.filter((r) => r.status === "pending");
  const pendingOut = outgoing.filter((r) => r.status === "pending");

  function otherName(r) {
    return r.fromUid === user.uid ? r.toName : r.fromName;
  }

  function relationWith(uid) {
    const found = all.find((r) => r.fromUid === uid || r.toUid === uid);
    if (!found) return null;
    return found.status === "accepted" ? "friend" : "pending";
  }

  async function handleSearch(event) {
    event.preventDefault();
    setError("");
    const t = term.trim().toLowerCase();
    if (t.length < 2) {
      setError("Type at least 2 letters.");
      return;
    }
    try {
      const q = query(
        collection(db, "publicProfiles"),
        where("displayNameLower", ">=", t),
        where("displayNameLower", "<=", t + "\uf8ff"),
        limit(10)
      );
      const snap = await getDocs(q);
      setResults(
        snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((p) => p.id !== user.uid)
      );
    } catch (err) {
      setError("Search failed (" + err.code + ").");
    }
  }

  async function sendRequest(profile) {
    setError("");
    try {
      await setDoc(doc(db, "friendRequests", user.uid + "_" + profile.id), {
        fromUid: user.uid,
        toUid: profile.id,
        fromName: user.displayName || "Someone",
        toName: profile.displayName,
        status: "pending",
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      setError("Could not send the request (" + err.code + ").");
    }
  }

  async function accept(r) {
    try {
      await updateDoc(doc(db, "friendRequests", r.id), { status: "accepted" });
    } catch (err) {
      setError("Could not accept (" + err.code + ").");
    }
  }

  async function remove(r) {
    try {
      await deleteDoc(doc(db, "friendRequests", r.id));
    } catch (err) {
      setError("Could not remove (" + err.code + ").");
    }
  }

  return (
    <div>
      <h1>Friends</h1>

      <div className="card">
        <h3>Find people</h3>
        <form onSubmit={handleSearch}>
          <div className="form-row">
            <input
              type="text"
              placeholder="Search by username"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
            />
            <button type="submit">Search</button>
          </div>
        </form>
        {results && results.length === 0 && (
          <p className="muted spaced">No one found with that username.</p>
        )}
        {results &&
          results.map((p) => {
            const relation = relationWith(p.id);
            return (
              <div className="spaced" key={p.id}>
                <strong>{p.displayName}</strong>{" "}
                {relation === "friend" && <span className="tag">Friends</span>}
                {relation === "pending" && <span className="tag">Request pending</span>}
                {!relation && (
                  <button className="btn-ghost btn-small" onClick={() => sendRequest(p)}>
                    Add friend
                  </button>
                )}
              </div>
            );
          })}
      </div>

      {error && <p className="error">{error}</p>}

      {pendingIn.length > 0 && (
        <>
          <h2>Requests for you</h2>
          <div className="grid">
            {pendingIn.map((r) => (
              <div className="card" key={r.id}>
                <h3>{r.fromName}</h3>
                <div className="item-actions">
                  <button className="btn-small" onClick={() => accept(r)}>
                    Accept
                  </button>
                  <button className="btn-ghost btn-small" onClick={() => remove(r)}>
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {pendingOut.length > 0 && (
        <>
          <h2>Requests you sent</h2>
          <div className="grid">
            {pendingOut.map((r) => (
              <div className="card" key={r.id}>
                <h3>{r.toName}</h3>
                <p className="muted">Waiting for an answer</p>
                <div className="item-actions">
                  <button className="btn-ghost btn-small" onClick={() => remove(r)}>
                    Cancel
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <h2>My friends</h2>
      {friends.length === 0 ? (
        <p className="empty">No friends yet. Search for a username above.</p>
      ) : (
        <div className="grid">
          {friends.map((r) => (
            <div className="card" key={r.id}>
              <h3>{otherName(r)}</h3>
              <div className="item-actions">
                <button className="btn-ghost btn-small" onClick={() => remove(r)}>
                  Remove friend
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default Friends;