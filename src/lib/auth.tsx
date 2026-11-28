import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { Session } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { sb } from "./supabase";
type AuthState = {
  session: Session | null;
  loading: boolean;
  recovery: boolean;
  finishRecovery: () => void;
};
const AuthContext = createContext<AuthState | null>(null);
export function AuthProvider({ children }: { children: ReactNode }) {
  const cache = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [recovery, setRecovery] = useState(/type=recovery/.test(location.hash));
  useEffect(() => {
    const {
      data: { subscription },
    } = sb.auth.onAuthStateChange((event, next) => {
      setSession(next);
      setLoading(false);
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
      if (event === "SIGNED_OUT") {
        cache.clear();
        setRecovery(false);
      }
    });
    return () => subscription.unsubscribe();
  }, [cache]);
  return (
    <AuthContext.Provider
      value={{
        session,
        loading,
        recovery,
        finishRecovery: () => {
          setRecovery(false);
          history.replaceState(null, "", location.pathname + location.search);
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("Auth provider missing");
  return ctx;
}
