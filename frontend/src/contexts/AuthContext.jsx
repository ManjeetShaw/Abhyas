import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { setSessionExpiredHandler } from "../services/api";
import { useNotify } from "./NotificationContext";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const notify = useNotify();
  const userRef = useRef(null);
  userRef.current = user;

  const fetchMe = async () => {
    try {
      const { data } = await api.get("/auth/me");
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMe();
  }, []);

  // Reliability: better session management — if any authenticated request
  // comes back 401 (expired/invalid token) while we thought we had a valid
  // session, clear local state and send the user to login with a clear
  // reason, instead of leaving the UI silently broken behind failed calls.
  useEffect(() => {
    setSessionExpiredHandler(() => {
      if (!userRef.current) return; // never had a session — nothing to expire
      setUser(null);
      notify("Your session expired — please sign in again", { type: "warning", duration: 6000 });
      navigate("/login");
    });
    return () => setSessionExpiredHandler(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signup = async (payload) => {
    const { data } = await api.post("/auth/signup", payload);
    setUser(data.user);
    return data.user;
  };

  const login = async (payload) => {
    const { data } = await api.post("/auth/login", payload);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    await api.post("/auth/logout");
    setUser(null);
  };

  const updateProfile = async (payload) => {
    const { data } = await api.patch("/auth/profile", payload);
    setUser(data.user);
    return data.user;
  };

  const changePassword = async (payload) => {
    const { data } = await api.post("/auth/change-password", payload);
    return data;
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, signup, login, logout, updateProfile, changePassword, refreshUser: fetchMe }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
