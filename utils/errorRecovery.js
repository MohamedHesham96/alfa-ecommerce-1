const RELOAD_GUARD_KEY = "alfa:stale-build-reload-at";
const RELOAD_GUARD_WINDOW_MS = 30_000;

// Errors that usually mean the browser is holding an old page shell while the
// server is already serving a newer build. A single hard reload picks up the
// new HTML together with its matching JS chunks.
const RECOVERABLE_ERROR_PATTERNS = [
  /ChunkLoadError/i,
  /Loading chunk [\w./-]+ failed/i,
  /Loading CSS chunk/i,
  /Failed to fetch dynamically imported module/i,
  /Importing a module script failed/i,
  /Failed to load chunk/i,
  /error loading dynamically imported module/i,
  /Failed to fetch RSC payload/i,
  /Failed to find Server Action/i,
];

/**
 * Returns true when an error points at a stale deployment or a failed chunk
 * request that a reload can resolve.
 */
export function isRecoverableLoadError(error) {
  if (!error) return false;

  const name = typeof error === "object" && error.name ? String(error.name) : "";
  const message =
    typeof error === "string"
      ? error
      : typeof error?.message === "string"
        ? error.message
        : "";

  return RECOVERABLE_ERROR_PATTERNS.some(
    (pattern) => pattern.test(message) || pattern.test(name),
  );
}

/**
 * Reloads the document at most once per guard window per tab. The guard lives
 * in sessionStorage so a broken deployment cannot trap the browser in a reload
 * loop; when storage is unavailable the caller keeps the manual reload button.
 */
export function reloadForStaleBuild() {
  if (typeof window === "undefined") return false;

  try {
    const now = Date.now();
    const lastReload = Number(
      window.sessionStorage.getItem(RELOAD_GUARD_KEY) || 0,
    );

    if (Number.isFinite(lastReload) && now - lastReload < RELOAD_GUARD_WINDOW_MS) {
      return false;
    }

    window.sessionStorage.setItem(RELOAD_GUARD_KEY, String(now));
  } catch {
    return false;
  }

  window.location.reload();
  return true;
}
