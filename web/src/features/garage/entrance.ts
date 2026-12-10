/** DESIGN.md: the garage entrance plays once per browser session. */
const SESSION_KEY = "vmt.garage-entrance";

/**
 * Consumes the session's one garage entrance. The first caller in a session
 * gets `true`; every later one (a client-side visit back to the garage, or a
 * reload in the same tab) gets `false` and the finished garage instead.
 *
 * A browser that blocks session storage gets no storage at all, so the
 * entrance is skipped rather than replayed on every navigation.
 */
export function takeGarageEntrance(): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  try {
    if (window.sessionStorage.getItem(SESSION_KEY) !== null) {
      return false;
    }

    window.sessionStorage.setItem(SESSION_KEY, "1");

    return true;
  } catch {
    return false;
  }
}
