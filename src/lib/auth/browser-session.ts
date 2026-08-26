import type { Session } from "@supabase/supabase-js";

const browserSessionKey = "ascendancy.browser-session";

export type RememberedBrowserSession = Pick<Session, "access_token" | "refresh_token">;

function getStorage() {
  if (typeof window === "undefined") return null;
  return window.localStorage;
}

function isSession(value: unknown): value is RememberedBrowserSession {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<Session>;
  return (
    typeof candidate.access_token === "string" &&
    typeof candidate.refresh_token === "string"
  );
}

/**
 * Retains the authenticated Supabase session for browser clients. This is a
 * recovery path for browsers where the non-HTTP-only SSR cookie is unavailable
 * to client JavaScript after a full navigation.
 */
export function rememberBrowserSession(session: Session | null) {
  const storage = getStorage();
  if (!storage) return;

  try {
    if (!session) {
      storage.removeItem(browserSessionKey);
      return;
    }
    storage.setItem(browserSessionKey, JSON.stringify(session));
  } catch {
    // Storage can be disabled by browser privacy settings. Cookie auth remains
    // available as the primary path in that case.
  }
}

export function getRememberedBrowserSession(): RememberedBrowserSession | null {
  const storage = getStorage();
  if (!storage) return null;

  try {
    const raw = storage.getItem(browserSessionKey);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isSession(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function clearRememberedBrowserSession() {
  rememberBrowserSession(null);
}
