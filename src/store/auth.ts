import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Me } from "@/lib/types";

interface AuthState {
  access: string | null;
  refresh: string | null;
  user: Me | null;
  setSession: (session: { access: string; refresh: string; user: Me }) => void;
  setTokens: (tokens: { access: string; refresh: string }) => void;
  setUser: (user: Me) => void;
  clear: () => void;
}

export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      access: null,
      refresh: null,
      user: null,
      setSession: ({ access, refresh, user }) => set({ access, refresh, user }),
      setTokens: ({ access, refresh }) => set({ access, refresh }),
      setUser: (user) => set({ user }),
      clear: () => set({ access: null, refresh: null, user: null }),
    }),
    { name: "tutorconnect-auth", version: 2 },
  ),
);

/** The signed-in user. Only call inside routes guarded by <RequireAuth>. */
export function useMe() {
  const user = useAuth((s) => s.user);
  if (!user) throw new Error("useMe() used outside an authenticated route");
  return user;
}
