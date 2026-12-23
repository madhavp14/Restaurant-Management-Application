"use client";

import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { ApiClientError, requestJson, setAuthToken } from "@/lib/api";

export type UserRole = "diner" | "waiter" | "kitchen" | "manager";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  role?: UserRole;
}

export interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  login: (credentials: LoginCredentials) => Promise<AuthUser>;
  register: (payload: RegisterPayload) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<AuthUser | null>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

function normalizeAuthUser(raw: unknown): AuthUser | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const root = raw as Record<string, unknown>;
  const record = (
    root.user && typeof root.user === "object" ? root.user : root
  ) as Record<string, unknown>;
  const id = String(record._id ?? record.id ?? "");
  const email = typeof record.email === "string" ? record.email : "";
  if (!id && !email) {
    return null;
  }
  const roleRaw = typeof record.role === "string" ? record.role.toLowerCase() : "waiter";
  const role: UserRole =
    roleRaw === "diner" ||
    roleRaw === "waiter" ||
    roleRaw === "kitchen" ||
    roleRaw === "manager"
      ? roleRaw
      : "waiter";

  return {
    id,
    name: typeof record.name === "string" && record.name.trim() ? record.name : email,
    email,
    role,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const data = await requestJson<unknown>("/api/auth/me");
      const normalized = normalizeAuthUser(data);
      setUser(normalized);
      return normalized;
    } catch (err) {
      // Unauthenticated 401/403 or offline auth check leaves user signed out without blocking public routes.
      if (err instanceof ApiClientError && (err.status === 401 || err.status === 403)) {
        setAuthToken(null);
        setUser(null);
        return null;
      }
      setUser(null);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    requestJson<unknown>("/api/auth/me")
      .then((data) => {
        if (active) {
          setUser(normalizeAuthUser(data));
        }
      })
      .catch(() => {
        if (active) {
          setUser(null);
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (credentials: LoginCredentials): Promise<AuthUser> => {
    const data = await requestJson<unknown>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(credentials),
    });
    if (data && typeof data === "object" && typeof (data as Record<string, unknown>).token === "string") {
      setAuthToken((data as Record<string, unknown>).token as string);
    }
    const normalized = normalizeAuthUser(data);
    if (!normalized) {
      throw new Error("Invalid user response from login endpoint.");
    }
    setUser(normalized);
    return normalized;
  }, []);

  const register = useCallback(async (payload: RegisterPayload): Promise<AuthUser> => {
    const data = await requestJson<unknown>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    if (data && typeof data === "object" && typeof (data as Record<string, unknown>).token === "string") {
      setAuthToken((data as Record<string, unknown>).token as string);
    }
    const normalized = normalizeAuthUser(data);
    if (!normalized) {
      throw new Error("Invalid user response from registration endpoint.");
    }
    setUser(normalized);
    return normalized;
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    try {
      await requestJson<unknown>("/api/auth/logout", { method: "POST" });
    } finally {
      setAuthToken(null);
      setUser(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      login,
      register,
      logout,
      refreshUser,
    }),
    [user, isLoading, login, register, logout, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
