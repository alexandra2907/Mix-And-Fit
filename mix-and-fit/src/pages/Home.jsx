import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../AuthContext";
import { thumbnail } from "../cloudinary";

// Today as 'YYYY-MM-DD' in the user's own time zone
function todayText() {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return d.getFullYear() + "-" + month + "-" + day;
}

function Home() {
  const { user } = useAuth();
  const [planned, setPlanned] = useState([]);
  const [outfits, setOutfits] = useState([]);
  const [clothes, setClothes] = useState([]);

  useEffect(() => {
    const q = query(collection(db, "plannedOutfits"), where("ownerId", "==", user.uid));
    return onSnapshot(
      q,
      (snap) => setPlanned(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      () => {}
    );
  }, [user.uid]);

  useEffect(() => {
    const q = query(collection(db, "outfits"), where("ownerId", "==", user.uid));
    return onSnapshot(
      q,
      (snap) => setOutfits(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      () => {}
    );
  }, [user.uid]);

  useEffect(() => {
    const q = query(collection(db, "clothes"), where("ownerId", "==", user.uid));
    return onSnapshot(
      q,
      (snap) => setClothes(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      () => {}
    );
  }, [user.uid]);

  const outfitsById = {};
  outfits.forEach((o) => {
    outfitsById[o.id] = o;
  });
  const clothesById = {};
  clothes.forEach((c) => {
    clothesById[c.id] = c;
  });

  const todays = planned.filter((p) => p.date === todayText());

  return (
    <div>
      <div className="card hero">
        <h1>Welcome, {user.displayName || user.email}!</h1>
        <p className="muted">Build your digital closet and mix outfits you love.</p>
        <Link to="/closet" className="btn">Open my closet</Link>
      </div>

      <div className="card">
        <h3>Today you wear</h3>
        {todays.length === 0 ? (
          <p className="muted">
            Nothing planned for today. <Link to="/calendar">Open the calendar</Link>
          </p>
        ) : (
          todays.map((entry) => {
            const outfit = outfitsById[entry.outfitId];
            return (
              <div className="spaced" key={entry.id}>
                <strong>{outfit ? outfit.name : "Outfit removed"}</strong>
                {entry.note && <p className="muted">{entry.note}</p>}
                {outfit &&
                  (outfit.itemIds || []).map((id) => {
                    const item = clothesById[id];
                    if (!item) return null;
                    return (
                      <div
                        key={id}
                        style={{ display: "flex", alignItems: "center", gap: "8px" }}
                      >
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
                    );
                  })}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export default Home;