import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { api, type UserResult } from "@/lib/api";
import { queryClient } from "@/lib/query-client";

interface AuthContextValue {
  logout: () => Promise<void>;
  setUser: (user: UserResult | null) => void;
  user: UserResult | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserResult | null>(null);

  useEffect(() => {
    api
      .getCurrentUser()
      .then((res) => setUser(res.user))
      .catch(() => setUser(null));
  }, []);

  const logout = useCallback(async () => {
    await api.logout().catch(() => {
      // Local logout should still clear client state if the server session is already gone.
    });
    setUser(null);
    queryClient.clear();
  }, []);

  return (
    <AuthContext.Provider value={{ user, setUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
