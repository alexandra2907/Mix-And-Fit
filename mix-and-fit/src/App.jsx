import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./AuthContext";
import { PreferencesProvider } from "./PreferencesContext";
import ForgotPassword from "./pages/ForgotPassword";
import Layout from "./components/Layout";
import ReminderRunner from "./components/ReminderRunner";
import Register from "./pages/Register";
import Login from "./pages/Login";
import Home from "./pages/Home";
import Closet from "./pages/Closet";
import Outfits from "./pages/Outfits";
import Calendar from "./pages/Calendar";
import Friends from "./pages/Friends";
import Shared from "./pages/Shared";
import Profile from "./pages/Profile";

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <p>Loading...</p>;
  if (!user) return <Navigate to="/login" />;
  return children;
}

function App() {
  return (
    <AuthProvider>
      <PreferencesProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/register" element={<Register />} />
            <Route path="/login" element={<Login />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route
              element={
                <ProtectedRoute>
                  <ReminderRunner />
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route path="/" element={<Home />} />
              <Route path="/closet" element={<Closet />} />
              <Route path="/outfits" element={<Outfits />} />
              <Route path="/calendar" element={<Calendar />} />
              <Route path="/friends" element={<Friends />} />
              <Route path="/shared" element={<Shared />} />
              <Route path="/profile" element={<Profile />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </PreferencesProvider>
    </AuthProvider>
  );
}

export default App;