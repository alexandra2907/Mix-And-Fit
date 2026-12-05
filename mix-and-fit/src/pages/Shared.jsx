import { useEffect, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../AuthContext";
import { thumbnail } from "../cloudinary";

function SharedCard({ share, user, onError }) {
  const [likes, setLikes] = useState([]);
  const [comments, setComments] = useState([]);
  const [text, setText] = useState("");

  useEffect(() => {
    return onSnapshot(
      collection(db, "sharedOutfits", share.id, "likes"),
      (snap) => setLikes(snap.docs.map((d) => d.id)),
      () => onError("Could not load likes.")
    );
  }, [share.id, onError]);

  useEffect(() => {
    return onSnapshot(
      collection(db, "sharedOutfits", share.id, "comments"),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        const now = Date.now() / 1000;
        list.sort((a, b) => (a.createdAt?.seconds || now) - (b.createdAt?.seconds || now));
        setComments(list);
      },
      () => onError("Could not load comments.")
    );
  }, [share.id, onError]);

  const liked = likes.includes(user.uid);
  const isOwner = share.ownerId === user.uid;

  async function toggleLike() {
    const ref = doc(db, "sharedOutfits", share.id, "likes", user.uid);
    try {
      if (liked) {
        await deleteDoc(ref);
      } else {
        await setDoc(ref, { createdAt: serverTimestamp() });
      }
    } catch (err) {
      onError("Could not update the like (" + err.code + ").");
    }
  }

  async function sendComment(event) {
    event.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    try {
      await addDoc(collection(db, "sharedOutfits", share.id, "comments"), {
        authorId: user.uid,
        authorName: user.displayName || "Someone",
        text: clean,
        createdAt: serverTimestamp(),
      });
      setText("");
    } catch (err) {
      onError("Could not post the comment (" + err.code + ").");
    }
  }

  async function removeComment(id) {
    try {
      await deleteDoc(doc(db, "sharedOutfits", share.id, "comments", id));
    } catch (err) {
      onError("Could not delete the comment (" + err.code + ").");
    }
  }

  async function unshare() {
    if (!window.confirm("Stop sharing this outfit?")) return;
    try {
      await deleteDoc(doc(db, "sharedOutfits", share.id));
    } catch (err) {
      onError("Could not unshare (" + err.code + ").");
    }
  }

  return (
    <div className="card">
      <h3>{share.name}</h3>
      <p className="muted">
        {isOwner ? "Shared by you" : "Shared by " + share.ownerName}
        {share.category ? " · " + share.category : ""}
      </p>

      <div className="spaced">
        {(share.items || []).map((item, index) => (
          <div key={index} style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            {item.imageURL ? (
              <img
                src={thumbnail(item.imageURL)}
                alt={item.name}
                style={{ width: 40, height: 40, objectFit: "cover", borderRadius: 6 }}
              />
            ) : (
              <div className="item-photo" style={{ width: 40, height: 40 }}>
                {item.name.charAt(0).toUpperCase()}
              </div>
            )}
            <span>{item.name}</span>
          </div>
        ))}
      </div>

      <div className="item-actions spaced">
        <button className="btn-ghost btn-small" onClick={toggleLike}>
          {liked ? "♥ Liked" : "♡ Like"} ({likes.length})
        </button>
        {isOwner && (
          <button className="btn-ghost btn-small" onClick={unshare}>
            Unshare
          </button>
        )}
      </div>

      <div className="spaced">
        {comments.map((c) => (
          <p key={c.id}>
            <strong>{c.authorName}:</strong> {c.text}{" "}
            {c.authorId === user.uid && (
              <button className="btn-ghost btn-small" onClick={() => removeComment(c.id)}>
                Delete
              </button>
            )}
          </p>
        ))}
        <form onSubmit={sendComment}>
          <div className="row">
            <input
              type="text"
              placeholder="Write a comment"
              value={text}
              maxLength={500}
              onChange={(e) => setText(e.target.value)}
            />
            <button type="submit" className="btn-small">
              Send
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Shared() {
  const { user } = useAuth();
  const [clothes, setClothes] = useState([]);
  const [outfits, setOutfits] = useState([]);
  const [incoming, setIncoming] = useState([]);
  const [outgoing, setOutgoing] = useState([]);
  const [shares, setShares] = useState([]);
  const [outfitId, setOutfitId] = useState("");
  const [selected, setSelected] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  useEffect(() => {
    const q = query(collection(db, "clothes"), where("ownerId", "==", user.uid));
    return onSnapshot(
      q,
      (snap) => setClothes(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      () => setError("Could not load your closet.")
    );
  }, [user.uid]);

  useEffect(() => {
    const q = query(collection(db, "outfits"), where("ownerId", "==", user.uid));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
        setOutfits(list);
      },
      () => setError("Could not load your outfits.")
    );
  }, [user.uid]);

  useEffect(() => {
    const q = query(collection(db, "friendRequests"), where("toUid", "==", user.uid));
    return onSnapshot(
      q,
      (snap) => setIncoming(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      () => setError("Could not load your friends.")
    );
  }, [user.uid]);

  useEffect(() => {
    const q = query(collection(db, "friendRequests"), where("fromUid", "==", user.uid));
    return onSnapshot(
      q,
      (snap) => setOutgoing(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      () => setError("Could not load your friends.")
    );
  }, [user.uid]);

  useEffect(() => {
    const q = query(
      collection(db, "sharedOutfits"),
      where("visibleTo", "array-contains", user.uid)
    );
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        const now = Date.now() / 1000;
        list.sort((a, b) => (b.createdAt?.seconds || now) - (a.createdAt?.seconds || now));
        setShares(list);
      },
      () => setError("Could not load shared outfits.")
    );
  }, [user.uid]);

  const friends = [...incoming, ...outgoing]
    .filter((r) => r.status === "accepted")
    .map((r) =>
      r.fromUid === user.uid
        ? { uid: r.toUid, name: r.toName }
        : { uid: r.fromUid, name: r.fromName }
    );

  const clothesById = {};
  clothes.forEach((c) => {
    clothesById[c.id] = c;
  });

  function toggleFriend(uid) {
    setSelected((current) =>
      current.includes(uid) ? current.filter((x) => x !== uid) : [...current, uid]
    );
  }

  async function handleShare(event) {
    event.preventDefault();
    setError("");
    setInfo("");
    const outfit = outfits.find((o) => o.id === outfitId);
    if (!outfit) {
      setError("Choose an outfit first.");
      return;
    }
    if (selected.length === 0) {
      setError("Choose at least one friend.");
      return;
    }
    const items = (outfit.itemIds || [])
      .map((id) => clothesById[id])
      .filter(Boolean)
      .map((i) => ({
        name: i.name,
        category: i.category || null,
        imageURL: i.imageURL || null,
      }));
    if (items.length === 0) {
      setError("This outfit has no items left.");
      return;
    }
    setSaving(true);
    try {
      await addDoc(collection(db, "sharedOutfits"), {
        ownerId: user.uid,
        ownerName: user.displayName || "Someone",
        outfitId: outfit.id,
        name: outfit.name,
        category: outfit.category || null,
        items: items,
        visibleTo: [user.uid, ...selected],
        createdAt: serverTimestamp(),
      });
      setOutfitId("");
      setSelected([]);
      setInfo("Outfit shared.");
    } catch (err) {
      setError("Could not share: " + (err.message || err.code));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <h1>Shared outfits</h1>

      <div className="card">
        <h3>Share an outfit with friends</h3>
        {outfits.length === 0 ? (
          <p className="empty">Create an outfit on the Outfits page first.</p>
        ) : friends.length === 0 ? (
          <p className="empty">Add a friend on the Friends page first.</p>
        ) : (
          <form onSubmit={handleShare}>
            <select value={outfitId} onChange={(e) => setOutfitId(e.target.value)} required>
              <option value="">Choose an outfit</option>
              {outfits.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
            <p className="muted spaced">Share with:</p>
            {friends.map((f) => (
              <label className="check" key={f.uid}>
                <input
                  type="checkbox"
                  checked={selected.includes(f.uid)}
                  onChange={() => toggleFriend(f.uid)}
                />
                {f.name}
              </label>
            ))}
            <div className="spaced">
              <button type="submit" disabled={saving}>
                {saving ? "Sharing..." : "Share"}
              </button>
            </div>
          </form>
        )}
      </div>

      {error && <p className="error">{error}</p>}
      {info && <p className="notice">{info}</p>}

      <h2>Feed</h2>
      {shares.length === 0 ? (
        <p className="empty">Nothing shared yet.</p>
      ) : (
        <div className="grid">
          {shares.map((s) => (
            <SharedCard key={s.id} share={s} user={user} onError={setError} />
          ))}
        </div>
      )}
    </div>
  );
}

export default Shared;