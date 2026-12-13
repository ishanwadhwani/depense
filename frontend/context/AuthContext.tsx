"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import { User, AuthContextType } from "@/utils/types";
import { API_URL, UNAUTHORIZED_EVENT } from "@/utils/api";

/**
 * Session = httpOnly cookie set by the backend. This context never sees or
 * stores the token; it only asks the backend "who am I?" (/auth/me).
 */
const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function fetchMe(): Promise<User> {
  try {
    const res = await fetch(`${API_URL}/auth/me`, { credentials: "same-origin" });
    if (!res.ok) return null;
    const payload = await res.json();
    return payload.user ?? null;
  } catch (err) {
    console.warn("fetchMe error:", err);
    return null;
  }
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [isReady, setIsReady] = useState(false);
  const [user, setUser] = useState<User>(null);

  useEffect(() => {
    // Remove tokens left in localStorage by older versions of the app.
    try {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
    } catch {}

    (async () => {
      setUser(await fetchMe());
      setIsReady(true);
    })();

    // Any API call that comes back 401 means the session ended (password
    // changed elsewhere, cookie expired). Drop the user so pages redirect.
    const onUnauthorized = () => setUser(null);
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, []);

  const login = useCallback(async (userObj?: User) => {
    setUser(userObj ?? (await fetchMe()));
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch(`${API_URL}/auth/logout`, { method: "POST", credentials: "same-origin" });
    } catch (err) {
      console.warn("logout error:", err);
    }
    setUser(null);
  }, []);

  const refreshUser = useCallback(async (): Promise<User | null> => {
    const me = await fetchMe();
    setUser(me);
    return me;
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoggedIn: !!user, isReady, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
};
