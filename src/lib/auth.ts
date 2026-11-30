/**
 * Client-side session storage for the minimal Fase 5B authentication.
 *
 * The backend issues a short-lived HS256 JWT; the browser keeps the token (and
 * the display data returned by `login`) in localStorage so a reload does not
 * force a new login. The token is attached to every GraphQL request and to the
 * WebSocket connection by the Apollo links.
 *
 * The session is exposed to React through `useSyncExternalStore` (see
 * `auth-context.tsx`): the server snapshot is always `null`, so there is no
 * hydration mismatch, and `saveSession`/`clearSession` notify subscribers.
 */

export interface SessionUser {
  username: string;
  displayName: string;
  roles: string[];
}

export interface Session {
  token: string;
  user: SessionUser;
}

const TOKEN_KEY = 'beacon.token';
const USER_KEY = 'beacon.user';

type Listener = () => void;

const listeners = new Set<Listener>();
/** Cached snapshot so `getSnapshot` is referentially stable between reads. */
let current: Session | null = null;
let loaded = false;

function storage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readSession(): Session | null {
  const store = storage();
  if (!store) return null;
  const token = store.getItem(TOKEN_KEY);
  const rawUser = store.getItem(USER_KEY);
  if (!token || !rawUser) return null;
  try {
    const user = JSON.parse(rawUser) as SessionUser;
    if (!user || typeof user.username !== 'string' || !Array.isArray(user.roles)) {
      return null;
    }
    return { token, user };
  } catch {
    return null;
  }
}

function emit(): void {
  for (const listener of listeners) listener();
}

/** Snapshot for `useSyncExternalStore`; stable until the session changes. */
export function getSessionSnapshot(): Session | null {
  if (!loaded) {
    current = readSession();
    loaded = true;
  }
  return current;
}

/** Server/hydration snapshot: there is no localStorage during SSR. */
export function getServerSessionSnapshot(): Session | null {
  return null;
}

/** Subscribes to session changes, including cross-tab `storage` events. */
export function subscribeSession(listener: Listener): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== TOKEN_KEY && event.key !== USER_KEY) {
      return;
    }
    current = readSession();
    loaded = true;
    emit();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }
  return () => {
    listeners.delete(listener);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
  };
}

export function getToken(): string | null {
  return storage()?.getItem(TOKEN_KEY) ?? null;
}

export function loadSession(): Session | null {
  return getSessionSnapshot();
}

export function saveSession(session: Session): void {
  const store = storage();
  if (store) {
    store.setItem(TOKEN_KEY, session.token);
    store.setItem(USER_KEY, JSON.stringify(session.user));
  }
  current = session;
  loaded = true;
  emit();
}

export function clearSession(): void {
  const store = storage();
  if (store) {
    store.removeItem(TOKEN_KEY);
    store.removeItem(USER_KEY);
  }
  current = null;
  loaded = true;
  emit();
}

/** True when the user holds the given role (roles are matched literally). */
export function hasRole(roles: string[] | undefined, role: string): boolean {
  return !!roles && roles.includes(role);
}
