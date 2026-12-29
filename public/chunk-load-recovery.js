(() => {
  const storageKey = "typercodes:chunk-reload-at";
  const retryWindowMs = 30_000;
  const CHUNK_ERR_RE =
    /Importing a module script failed|Failed to fetch dynamically imported module|error loading dynamically imported module|Loading chunk|ChunkLoadError|Unable to preload CSS/i;

  function extractMessage(err) {
    if (!err) return "";
    if (typeof err === "string") return err;
    if (typeof err.message === "string") return err.message;
    if (typeof err.name === "string") return err.name;
    return "";
  }

  function isChunkLoadError(err) {
    if (!err) return false;
    if (err && typeof err === "object" && err.name === "ChunkLoadError") {
      return true;
    }
    const msg = extractMessage(err);
    return msg ? CHUNK_ERR_RE.test(msg) : false;
  }

  function attemptReload() {
    try {
      const previousAttempt = window.sessionStorage.getItem(storageKey);
      const now = Date.now();

      if (
        previousAttempt !== null &&
        now - Number(previousAttempt) < retryWindowMs
      ) {
        return false;
      }

      window.sessionStorage.setItem(storageKey, String(now));
    } catch {
      // If session storage is unavailable, do not risk a reload loop.
      return false;
    }

    window.location.reload();
    return true;
  }

  function recoverChunkError(err) {
    if (!isChunkLoadError(err)) return false;
    return attemptReload();
  }

  window.__tcIsChunkLoadError = isChunkLoadError;
  window.__tcRecoverChunkError = recoverChunkError;

  window.addEventListener("vite:preloadError", (event) => {
    if (attemptReload() && event && typeof event.preventDefault === "function") {
      event.preventDefault();
    }
  });

  window.addEventListener("unhandledrejection", (event) => {
    const reason = event ? event.reason : null;
    if (isChunkLoadError(reason)) {
      if (attemptReload() && event && typeof event.preventDefault === "function") {
        event.preventDefault();
      }
    }
  });

  window.addEventListener(
    "error",
    (event) => {
      if (!event) return;
      const target = event.target;
      const isStaticTagError = Boolean(
        target &&
          (target.tagName === "SCRIPT" || target.tagName === "LINK") &&
          ((typeof target.src === "string" && target.src.includes("/_next/static/")) ||
            (typeof target.href === "string" && target.href.includes("/_next/static/")))
      );
      if (isStaticTagError || isChunkLoadError(event.error || event.message)) {
        attemptReload();
      }
    },
    true
  );
})();
