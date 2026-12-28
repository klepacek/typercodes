(() => {
  const storageKey = "typercodes:chunk-reload-at";
  const retryWindowMs = 30_000;

  window.addEventListener("vite:preloadError", (event) => {
    try {
      const previousAttempt = window.sessionStorage.getItem(storageKey);
      const now = Date.now();

      if (
        previousAttempt !== null &&
        now - Number(previousAttempt) < retryWindowMs
      ) {
        return;
      }

      window.sessionStorage.setItem(storageKey, String(now));
    } catch {
      // If session storage is unavailable, do not risk a reload loop.
      return;
    }

    event.preventDefault();
    window.location.reload();
  });
})();
