import { createContext, useCallback, useContext, useMemo, useState } from "react";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // Phase 1 security requirement: keep the application bearer token strictly in memory.
  // Refreshing the browser intentionally clears auth state and requires signing in again.
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [notice, setNotice] = useState("");

  const setSession = useCallback((nextToken, nextUser) => {
    setToken(nextToken);
    setUser(nextUser);
    setNotice("");
  }, []);

  const clearSession = useCallback((reason = "") => {
    setToken(null);
    setUser(null);
    setNotice(reason);
  }, []);

  const value = useMemo(
    () => ({
      token,
      user,
      notice,
      isAuthenticated: Boolean(token && user),
      setSession,
      clearSession,
      clearNotice: () => setNotice(""),
    }),
    [token, user, notice, setSession, clearSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }
  return ctx;
}
