'use client';

import { useQuery } from '@apollo/client';
import { usePathname, useRouter } from 'next/navigation';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import {
  ALL_ROLES,
  AUTH_STATUS,
  type AuthStatus,
  type AuthUser,
  type LoginResult,
  type UserRole,
} from '@/graphql/operations';
import {
  clearSession,
  getServerSessionSnapshot,
  getSessionSnapshot,
  hasRole as rolesInclude,
  saveSession,
  subscribeSession,
  type Session,
} from '@/lib/auth';

interface AuthContextValue {
  /** `null` while the server has not answered `authStatus` yet. */
  enabled: boolean | null;
  session: Session | null;
  user: AuthUser | null;
  roles: string[];
  hasRole: (role: UserRole) => boolean;
  login: (result: LoginResult) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe usarse dentro de AuthProvider');
  }
  return context;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { data } = useQuery<{ authStatus: AuthStatus }>(AUTH_STATUS, {
    errorPolicy: 'ignore',
    fetchPolicy: 'cache-first',
  });

  // LocalStorage-backed, hydration-safe: the server snapshot is null and React
  // re-renders with the stored session right after hydrating.
  const session = useSyncExternalStore(
    subscribeSession,
    getSessionSnapshot,
    getServerSessionSnapshot,
  );

  const enabled = data ? data.authStatus.enabled : null;
  const configuredRoles = data?.authStatus.roles;

  // When authentication is disabled the synthetic demo user holds every role.
  const roles = useMemo(() => {
    if (enabled === false) return configuredRoles ?? ALL_ROLES;
    return session?.user.roles ?? [];
  }, [enabled, configuredRoles, session]);

  const hasRole = useCallback(
    (role: UserRole) => (enabled === false ? true : rolesInclude(roles, role)),
    [enabled, roles],
  );

  const login = useCallback((result: LoginResult) => {
    saveSession({ token: result.token, user: result.user });
  }, []);

  const logout = useCallback(() => {
    clearSession();
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      enabled,
      session,
      user: session?.user ?? null,
      roles,
      hasRole,
      login,
      logout,
    }),
    [enabled, session, roles, hasRole, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/**
 * Redirects to the login screen when authentication is enabled and there is no
 * session. Public pages (the login screen) are always rendered.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const { enabled, session } = useAuth();
  const pathname = usePathname() ?? '/';
  const router = useRouter();
  const isLoginPage = pathname === '/login';
  const mustLogin = enabled === true && !session && !isLoginPage;

  useEffect(() => {
    if (mustLogin) {
      router.replace('/login');
    }
  }, [mustLogin, router]);

  if (mustLogin) {
    return <p className="muted">Redirigiendo al inicio de sesión…</p>;
  }

  return <>{children}</>;
}
