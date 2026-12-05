import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { signOut, sendEmailVerification } from "firebase/auth";
import { auth, db } from "../firebase";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { useAuth } from "../AuthContext";

function Layout() {
  const { user } = useAuth();
  const [verified, setVerified] = useState(user.emailVerified);
  const [info, setInfo] = useState("");
  const [pendingRequests, setPendingRequests] = useState(0);

  const location = useLocation();
  const [sharedFromOthers, setSharedFromOthers] = useState([]);
  const [lastSeen, setLastSeen] = useState(() => {
    try {
      const stored = localStorage.getItem("sharedSeen_" + user.uid);
      if (stored) return Number(stored);
      localStorage.setItem("sharedSeen_" + user.uid, String(Date.now()));
    } catch {
      // storage not available: nothing to remember
    }
    return Date.now();
  });

  // Outfits that friends shared with me (live)
  useEffect(() => {
    const q = query(
      collection(db, "sharedOutfits"),
      where("visibleTo", "array-contains", user.uid)
    );
    return onSnapshot(
      q,
      (snap) =>
        setSharedFromOthers(
          snap.docs.map((d) => d.data()).filter((s) => s.ownerId !== user.uid)
        ),
      () => {}
    );
  }, [user.uid]);

  // While I'm on the Shared page, everything counts as seen
  useEffect(() => {
    if (location.pathname !== "/shared") return;
    const now = Date.now();
    setLastSeen(now);
    try {
      localStorage.setItem("sharedSeen_" + user.uid, String(now));
    } catch {
      // ignore
    }
  }, [location.pathname, sharedFromOthers, user.uid]);

  const newShared = sharedFromOthers.filter(
    (s) => (s.createdAt?.seconds || 0) * 1000 > lastSeen
  ).length;

  // Count friend requests waiting for me (live)
  useEffect(() => {
    const q = query(collection(db, "friendRequests"), where("toUid", "==", user.uid));
    return onSnapshot(
      q,
      (snap) =>
        setPendingRequests(snap.docs.filter((d) => d.data().status === "pending").length),
      () => {}
    );
  }, [user.uid]);

  // While the address is not verified, ask Firebase again every few seconds
  // and whenever the person comes back to this tab.
  useEffect(() => {
    if (verified) return;

    async function check() {
      if (document.visibilityState !== "visible") return;
      try {
        await user.reload();
        if (user.emailVerified) setVerified(true);
      } catch {
        // network problem: try again at the next check
      }
    }

    const timer = setInterval(check, 5000);
    window.addEventListener("focus", check);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, [verified, user]);

  async function resend() {
    try {
      await sendEmailVerification(user);
      setInfo("Verification email sent again.");
    } catch  {
      setInfo("Please wait a few minutes before asking again.");
    }
  }

  return (
    <div>
      <header className="topbar">
        <Link to="/" className="logo">Mix &amp; Fit</Link>
        <nav className="nav">
          <NavLink to="/" end>Home</NavLink>
          <NavLink to="/closet">My closet</NavLink>
          <NavLink to="/outfits"> My outfits</NavLink>
          <NavLink to="/calendar">Calendar</NavLink>
            <NavLink to="/friends">
              Friends
              {pendingRequests > 0 && <span className="nav-badge">{pendingRequests}</span>}
          </NavLink>
          <NavLink to="/shared">
            Shared
            {newShared > 0 && <span className="nav-badge">{newShared}</span>}
          </NavLink>
        </nav>
        <div className="topbar-right">
            <Link to="/profile" className="profile-link">
              {user.displayName || user.email}
            </Link>
          <button className="btn-ghost btn-small" onClick={() => signOut(auth)}>
            Log out
          </button>
        </div>
      </header>

      {!verified && (
        <div className="banner">
          <span>
            Please verify your email address using the link we sent you. This
            message disappears by itself once you have.
          </span>
          <button className="btn-ghost btn-small" onClick={resend}>Resend email</button>
          {info && <span className="muted">{info}</span>}
        </div>
      )}

      <main className="container">
        <Outlet />
      </main>
    </div>
  );
}

export default Layout;